const MaintenanceTask = require('../models/MaintenanceTask');
const SolarPanel = require('../models/SolarPanel');
const User = require('../models/User');
const MaintenanceRecord = require('../models/MaintenanceRecord');
const ApiError = require('../utils/ApiError');
const {
  OPEN_TASK_STATUSES,
  validateTargetScope,
  assertTaskStatusTransition,
  assertTaskCancellation,
} = require('../utils/taskTransitions');
const { logActivity } = require('./auditService');

async function listTasks(
  user,
  { status, priority, targetScope, siteId, assignedTo, panelId, overdue, page = 1, limit = 15 }
) {
  const query = {};
  if (user.role === 'technician') {
    query.assignedTo = user._id;
  } else if (assignedTo) {
    query.assignedTo = assignedTo;
  }

  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (targetScope) query.targetScope = targetScope;
  if (siteId) query.siteId = siteId;
  if (panelId) query.panelId = panelId;

  const now = new Date();
  if (overdue === 'true' || overdue === true) {
    query.status = { $in: OPEN_TASK_STATUSES };
    query.dueDate = { $lt: now };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    MaintenanceTask.find(query)
      .populate('siteId', 'name location')
      .populate('panelId', 'panelCode serialNumber zoneLabel status')
      .populate('scheduleId', 'scheduleCode title')
      .populate('assignedTo', 'name email specialization')
      .populate('createdBy', 'name email')
      .sort({ dueDate: 1, priority: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    MaintenanceTask.countDocuments(query),
  ]);

  const enriched = items.map((task) => ({
    ...task,
    isOverdue: OPEN_TASK_STATUSES.includes(task.status) && new Date(task.dueDate) < now,
  }));

  return {
    items: enriched,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
}

async function createTask(payload, actorId) {
  const [{ site, panel }, technician] = await Promise.all([
    validateTargetScope({
      targetScope: payload.targetScope,
      siteId: payload.siteId,
      panelId: payload.panelId || null,
    }),
    User.findOne({ _id: payload.assignedTo, role: 'technician', isActive: true }),
  ]);

  if (!technician) {
    throw new ApiError(404, 'Assigned technician not found or inactive.');
  }

  const scheduledDate = new Date(payload.scheduledDate);
  const dueDate = new Date(payload.dueDate);
  if (dueDate < scheduledDate) {
    throw new ApiError(400, 'Due date cannot be earlier than scheduled date.');
  }

  const task = await MaintenanceTask.create({
    targetScope: payload.targetScope,
    siteId: site._id,
    panelId: panel ? panel._id : null,
    assignedTo: technician._id,
    createdBy: actorId,
    taskType: payload.taskType,
    priority: payload.priority,
    scheduledDate,
    dueDate,
    instructions: payload.instructions || '',
  });

  if (
    panel &&
    panel.status === 'active' &&
    (payload.priority === 'critical' || payload.taskType === 'corrective')
  ) {
    panel.status = 'needs_maintenance';
    await panel.save();
  }

  const targetSummary = panel ? `panel ${panel.panelCode}` : `site "${site.name}"`;
  await logActivity({
    actorId,
    action: 'TASK_ASSIGNED',
    entityType: 'MaintenanceTask',
    entityId: task._id,
    summary: `Assigned ${task.taskCode} (${task.targetScope}/${task.taskType}) for ${targetSummary} to ${technician.name}`,
  });

  return MaintenanceTask.findById(task._id)
    .populate('siteId', 'name location')
    .populate('panelId', 'panelCode serialNumber zoneLabel status')
    .populate('assignedTo', 'name email specialization')
    .populate('createdBy', 'name email');
}

/**
 * Generates individual panel-level follow-up tasks from an existing MaintenanceRecord
 * (typically a site-level inspection that identified faulty/degraded panels).
 */
async function createFollowUpTasksFromRecord(payload, actorId) {
  const [sourceRecord, technician] = await Promise.all([
    MaintenanceRecord.findById(payload.sourceRecordId),
    User.findOne({ _id: payload.assignedTo, role: 'technician', isActive: true }),
  ]);

  if (!sourceRecord) {
    throw new ApiError(404, 'Source maintenance record not found.');
  }
  if (!technician) {
    throw new ApiError(404, 'Assigned technician not found or inactive.');
  }

  const scheduledDate = new Date(payload.scheduledDate);
  const dueDate = new Date(payload.dueDate);
  if (dueDate < scheduledDate) {
    throw new ApiError(400, 'Due date cannot be earlier than scheduled date.');
  }

  const uniquePanelIds = [...new Set(payload.panelIds.map((id) => id.toString()))];
  const panels = await SolarPanel.find({
    _id: { $in: uniquePanelIds },
    siteId: sourceRecord.siteId,
    isArchived: false,
    status: { $ne: 'decommissioned' },
  });

  if (panels.length !== uniquePanelIds.length) {
    throw new ApiError(
      400,
      'One or more panelIds do not exist, are archived/decommissioned, or belong to a different site.'
    );
  }

  const createdTasks = [];
  for (const panel of panels) {
    const task = await MaintenanceTask.create({
      targetScope: 'panel',
      siteId: sourceRecord.siteId,
      panelId: panel._id,
      sourceRecordId: sourceRecord._id,
      assignedTo: technician._id,
      createdBy: actorId,
      taskType: payload.taskType,
      priority: payload.priority,
      scheduledDate,
      dueDate,
      instructions:
        payload.instructions ||
        `Follow-up task spawned from inspection record ${sourceRecord._id}`,
    });

    if (panel.status === 'active') {
      panel.status = 'needs_maintenance';
      await panel.save();
    }
    createdTasks.push(task);
  }

  await logActivity({
    actorId,
    action: 'FOLLOWUP_TASKS_CREATED',
    entityType: 'MaintenanceRecord',
    entityId: sourceRecord._id,
    summary: `Generated ${createdTasks.length} panel follow-up task(s) from record ${sourceRecord._id}`,
  });

  return MaintenanceTask.find({ _id: { $in: createdTasks.map((t) => t._id) } })
    .populate('siteId', 'name location')
    .populate('panelId', 'panelCode serialNumber zoneLabel status')
    .populate('assignedTo', 'name email specialization');
}

async function getTaskById(id, user) {
  const task = await MaintenanceTask.findById(id)
    .populate('siteId', 'name location')
    .populate('panelId', 'panelCode serialNumber zoneLabel status manufacturer model')
    .populate('scheduleId', 'scheduleCode title frequencyDays')
    .populate('assignedTo', 'name email phone specialization')
    .populate('createdBy', 'name email')
    .lean();

  if (!task) {
    throw new ApiError(404, 'Maintenance task not found.');
  }

  if (user.role === 'technician' && task.assignedTo._id.toString() !== user._id.toString()) {
    throw new ApiError(403, 'Forbidden: you can only view tasks assigned to you.');
  }

  const records = await MaintenanceRecord.find({ taskId: id })
    .populate('performedBy', 'name email')
    .populate('submittedBy', 'name email')
    .populate('verifiedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  return {
    ...task,
    isOverdue: OPEN_TASK_STATUSES.includes(task.status) && new Date(task.dueDate) < new Date(),
    records,
    record: records[0] || null,
  };
}

async function updateTask(id, payload, actorId) {
  const task = await MaintenanceTask.findById(id);
  if (!task) throw new ApiError(404, 'Maintenance task not found.');

  if (payload.status === 'cancelled') {
    assertTaskCancellation(task.status);
  } else if (['completed', 'cancelled'].includes(task.status)) {
    throw new ApiError(400, `${task.status} tasks cannot be modified.`);
  }

  if (payload.assignedTo) {
    const tech = await User.findOne({
      _id: payload.assignedTo,
      role: 'technician',
      isActive: true,
    });
    if (!tech) throw new ApiError(404, 'Target technician not found or inactive.');
  }

  Object.assign(task, payload);
  if (payload.scheduledDate) task.scheduledDate = new Date(payload.scheduledDate);
  if (payload.dueDate) task.dueDate = new Date(payload.dueDate);
  if (task.dueDate < task.scheduledDate) {
    throw new ApiError(400, 'Due date cannot be earlier than scheduled date.');
  }

  await task.save();

  await logActivity({
    actorId,
    action: 'TASK_UPDATED',
    entityType: 'MaintenanceTask',
    entityId: task._id,
    summary: `Updated task ${task.taskCode} (status: ${task.status})`,
  });

  return task;
}

async function transitionTaskStatus(id, { status: nextStatus, blockedReason }, user) {
  const task = await MaintenanceTask.findById(id);
  if (!task) throw new ApiError(404, 'Maintenance task not found.');

  if (user.role === 'technician' && task.assignedTo.toString() !== user._id.toString()) {
    throw new ApiError(403, 'Forbidden: you can only update tasks assigned to you.');
  }

  assertTaskStatusTransition({
    currentStatus: task.status,
    nextStatus,
    actorRole: user.role,
    blockedReason,
  });

  const previousStatus = task.status;
  task.status = nextStatus;

  if (nextStatus === 'pending') {
    task.startedAt = null;
    task.blockedReason = '';
  } else if (nextStatus === 'in_progress') {
    if (!task.startedAt) task.startedAt = new Date();
    task.blockedReason = '';
    if (task.targetScope === 'panel' && task.panelId) {
      await SolarPanel.findByIdAndUpdate(task.panelId, { status: 'under_maintenance' });
    }
  } else if (nextStatus === 'blocked') {
    task.blockedReason = blockedReason.trim();
  }

  await task.save();

  await logActivity({
    actorId: user._id,
    action: 'TASK_STATUS_CHANGED',
    entityType: 'MaintenanceTask',
    entityId: task._id,
    summary: `Task ${task.taskCode} moved from ${previousStatus} to ${nextStatus}`,
  });

  return task;
}

module.exports = {
  listTasks,
  createTask,
  createFollowUpTasksFromRecord,
  getTaskById,
  updateTask,
  transitionTaskStatus,
};
