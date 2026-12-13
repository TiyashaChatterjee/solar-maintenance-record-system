const MaintenanceSchedule = require('../models/MaintenanceSchedule');
const MaintenanceTask = require('../models/MaintenanceTask');
const SolarPanel = require('../models/SolarPanel');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { addDays, generateCode } = require('../utils/codeGenerator');
const { normalizeUtcDate, validateTargetScope } = require('../utils/taskTransitions');
const { logActivity } = require('./auditService');

async function resolveAssignee(schedule) {
  if (schedule.defaultAssigneeId) {
    const tech = await User.findOne({
      _id: schedule.defaultAssigneeId,
      role: 'technician',
      isActive: true,
    });
    if (!tech) {
      throw new ApiError(400, `Default assignee for schedule ${schedule.scheduleCode} is inactive or missing.`);
    }
    return tech._id;
  }

  // Fallback to first active technician assigned to this site, or any active technician
  const siteTech = await User.findOne({
    role: 'technician',
    isActive: true,
    assignedSiteIds: schedule.siteId,
  }).sort({ createdAt: 1 });

  if (siteTech) return siteTech._id;

  const anyTech = await User.findOne({ role: 'technician', isActive: true }).sort({ createdAt: 1 });
  if (!anyTech) {
    throw new ApiError(400, `No active technician available for schedule ${schedule.scheduleCode}.`);
  }
  return anyTech._id;
}

async function listSchedules({ targetScope, siteId, isActive }) {
  const query = {};
  if (targetScope) query.targetScope = targetScope;
  if (siteId) query.siteId = siteId;
  if (typeof isActive !== 'undefined' && isActive !== '') {
    query.isActive = isActive === 'true' || isActive === true;
  }

  return MaintenanceSchedule.find(query)
    .populate('siteId', 'name location')
    .populate('panelId', 'panelCode serialNumber zoneLabel')
    .populate('defaultAssigneeId', 'name email')
    .sort({ nextRunDate: 1 })
    .lean();
}

async function createSchedule(payload, actorId) {
  await validateTargetScope({
    targetScope: payload.targetScope,
    siteId: payload.siteId,
    panelId: payload.panelId || null,
  });

  if (payload.defaultAssigneeId) {
    const tech = await User.findOne({
      _id: payload.defaultAssigneeId,
      role: 'technician',
      isActive: true,
    });
    if (!tech) {
      throw new ApiError(404, 'Default assignee technician not found or inactive.');
    }
  }

  const schedule = await MaintenanceSchedule.create({
    ...payload,
    panelId: payload.targetScope === 'site' ? null : payload.panelId,
    defaultAssigneeId: payload.defaultAssigneeId || null,
    nextRunDate: normalizeUtcDate(payload.nextRunDate),
    createdBy: actorId,
  });

  await logActivity({
    actorId,
    action: 'SCHEDULE_CREATED',
    entityType: 'MaintenanceSchedule',
    entityId: schedule._id,
    summary: `Created schedule ${schedule.scheduleCode} (${schedule.generationMode}, every ${schedule.frequencyDays}d)`,
  });

  return MaintenanceSchedule.findById(schedule._id)
    .populate('siteId', 'name location')
    .populate('panelId', 'panelCode serialNumber')
    .populate('defaultAssigneeId', 'name email');
}

async function updateSchedule(id, payload, actorId) {
  const schedule = await MaintenanceSchedule.findById(id);
  if (!schedule) throw new ApiError(404, 'Maintenance schedule not found.');

  if (payload.defaultAssigneeId) {
    const tech = await User.findOne({
      _id: payload.defaultAssigneeId,
      role: 'technician',
      isActive: true,
    });
    if (!tech) throw new ApiError(404, 'Default assignee technician not found or inactive.');
  }

  Object.assign(schedule, payload);
  if (payload.nextRunDate) {
    schedule.nextRunDate = normalizeUtcDate(payload.nextRunDate);
  }
  await schedule.save();

  await logActivity({
    actorId,
    action: 'SCHEDULE_UPDATED',
    entityType: 'MaintenanceSchedule',
    entityId: schedule._id,
    summary: `Updated schedule ${schedule.scheduleCode} (active: ${schedule.isActive})`,
  });

  return MaintenanceSchedule.findById(schedule._id)
    .populate('siteId', 'name location')
    .populate('panelId', 'panelCode serialNumber')
    .populate('defaultAssigneeId', 'name email');
}

/**
 * Idempotently generates task(s) for a single schedule's current nextRunDate occurrence.
 * Advances nextRunDate ONLY after all target task upserts succeed.
 */
async function generateTasksForSchedule(scheduleId, actorId) {
  const schedule = await MaintenanceSchedule.findById(scheduleId);
  if (!schedule) {
    throw new ApiError(404, 'Maintenance schedule not found.');
  }
  if (!schedule.isActive) {
    throw new ApiError(400, `Schedule ${schedule.scheduleCode} is inactive.`);
  }

  const assignedTo = await resolveAssignee(schedule);
  const occurrenceDate = normalizeUtcDate(schedule.nextRunDate);
  const dueDate = addDays(occurrenceDate, 3);

  let targetTargets = [];
  if (schedule.generationMode === 'site_task') {
    targetTargets = [{ targetScope: 'site', panelId: null }];
  } else if (schedule.generationMode === 'panel_task') {
    const panel = await SolarPanel.findOne({
      _id: schedule.panelId,
      isArchived: false,
      status: { $ne: 'decommissioned' },
    }).lean();
    if (!panel) {
      throw new ApiError(400, `Target panel for schedule ${schedule.scheduleCode} is archived or decommissioned.`);
    }
    targetTargets = [{ targetScope: 'panel', panelId: panel._id }];
  } else if (schedule.generationMode === 'per_panel_tasks') {
    const panels = await SolarPanel.find({
      siteId: schedule.siteId,
      isArchived: false,
      status: { $ne: 'decommissioned' },
    })
      .select('_id')
      .lean();
    targetTargets = panels.map((p) => ({ targetScope: 'panel', panelId: p._id }));
  }

  let createdCount = 0;
  let skippedDuplicateCount = 0;
  const generatedTaskIds = [];

  for (const target of targetTargets) {
    const filter = {
      scheduleId: schedule._id,
      panelId: target.panelId,
      scheduledOccurrenceDate: occurrenceDate,
    };

    const insertDoc = {
      taskCode: generateCode('MT'),
      scheduleId: schedule._id,
      scheduledOccurrenceDate: occurrenceDate,
      targetScope: target.targetScope,
      siteId: schedule.siteId,
      panelId: target.panelId,
      assignedTo,
      createdBy: actorId,
      taskType: schedule.taskType,
      priority: schedule.priority,
      status: 'pending',
      scheduledDate: occurrenceDate,
      dueDate,
      instructions: schedule.instructions || `Scheduled: ${schedule.title}`,
    };

    const result = await MaintenanceTask.findOneAndUpdate(
      filter,
      { $setOnInsert: insertDoc },
      { upsert: true, new: true, includeResultMetadata: true }
    );

    if (result.lastErrorObject?.updatedExisting) {
      skippedDuplicateCount += 1;
    } else {
      createdCount += 1;
      generatedTaskIds.push(result.value._id);
    }
  }

  // Advance schedule dates only after every target upsert succeeded
  schedule.lastRunDate = occurrenceDate;
  schedule.nextRunDate = addDays(occurrenceDate, schedule.frequencyDays);
  await schedule.save();

  await logActivity({
    actorId,
    action: 'SCHEDULE_TASKS_GENERATED',
    entityType: 'MaintenanceSchedule',
    entityId: schedule._id,
    summary: `Schedule ${schedule.scheduleCode}: generated ${createdCount}, skipped ${skippedDuplicateCount} duplicate(s)`,
    metadata: { occurrenceDate, createdCount, skippedDuplicateCount },
  });

  return {
    scheduleId: schedule._id,
    scheduleCode: schedule.scheduleCode,
    occurrenceDate,
    createdCount,
    skippedDuplicateCount,
    generatedTaskIds,
  };
}

/**
 * Processes all active schedules whose nextRunDate <= now.
 * Individual schedule errors are captured without rolling back other schedules,
 * and failed schedules retain their un-advanced nextRunDate for safe retry.
 */
async function generateDueSchedules(actorId) {
  const now = new Date();
  const dueSchedules = await MaintenanceSchedule.find({
    isActive: true,
    nextRunDate: { $lte: now },
  }).sort({ nextRunDate: 1 });

  let totalCreated = 0;
  let totalSkippedDuplicates = 0;
  const processedSchedules = [];
  const failedSchedules = [];

  for (const sched of dueSchedules) {
    try {
      const outcome = await generateTasksForSchedule(sched._id, actorId);
      totalCreated += outcome.createdCount;
      totalSkippedDuplicates += outcome.skippedDuplicateCount;
      processedSchedules.push(outcome);
    } catch (err) {
      failedSchedules.push({
        scheduleId: sched._id,
        scheduleCode: sched.scheduleCode,
        error: err.message,
      });
    }
  }

  return {
    dueScheduleCount: dueSchedules.length,
    totalCreated,
    totalSkippedDuplicates,
    processedSchedules,
    failedSchedules,
  };
}

module.exports = {
  listSchedules,
  createSchedule,
  updateSchedule,
  generateTasksForSchedule,
  generateDueSchedules,
};
