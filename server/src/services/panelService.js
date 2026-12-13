const SolarPanel = require('../models/SolarPanel');
const Site = require('../models/Site');
const MaintenanceTask = require('../models/MaintenanceTask');
const MaintenanceRecord = require('../models/MaintenanceRecord');
const MaintenanceSchedule = require('../models/MaintenanceSchedule');
const ApiError = require('../utils/ApiError');
const { OPEN_TASK_STATUSES } = require('../utils/taskTransitions');
const { logActivity } = require('./auditService');

async function listPanels({ siteId, status, search, page = 1, limit = 12 }) {
  const query = { isArchived: false };
  if (siteId) query.siteId = siteId;
  if (status) query.status = status;

  if (search) {
    query.$or = [
      { serialNumber: { $regex: search, $options: 'i' } },
      { panelCode: { $regex: search, $options: 'i' } },
      { manufacturer: { $regex: search, $options: 'i' } },
      { model: { $regex: search, $options: 'i' } },
      { zoneLabel: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    SolarPanel.find(query)
      .populate('siteId', 'name location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    SolarPanel.countDocuments(query),
  ]);

  return {
    items,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
}

async function createPanel(payload, actorId) {
  const site = await Site.findOne({ _id: payload.siteId, isArchived: false });
  if (!site) {
    throw new ApiError(404, 'Referenced solar site not found or archived.');
  }

  const panel = await SolarPanel.create({
    ...payload,
    serialNumber: payload.serialNumber.toUpperCase(),
    panelCode: payload.panelCode.toUpperCase(),
    installedAt: new Date(payload.installedAt),
    warrantyUntil: payload.warrantyUntil ? new Date(payload.warrantyUntil) : null,
  });

  await logActivity({
    actorId,
    action: 'PANEL_CREATED',
    entityType: 'SolarPanel',
    entityId: panel._id,
    summary: `Registered solar panel ${panel.panelCode} (${panel.serialNumber}) at ${site.name}`,
  });

  return panel.populate('siteId', 'name location');
}

async function getPanelById(id) {
  const panel = await SolarPanel.findById(id).populate('siteId', 'name location').lean();
  if (!panel || panel.isArchived) {
    throw new ApiError(404, 'Solar panel not found.');
  }

  const [tasks, records, schedules] = await Promise.all([
    MaintenanceTask.find({ panelId: id })
      .populate('assignedTo', 'name email specialization')
      .sort({ dueDate: 1 })
      .lean(),
    MaintenanceRecord.find({ panelId: id })
      .populate('performedBy', 'name email')
      .populate('submittedBy', 'name email')
      .populate('verifiedBy', 'name email')
      .populate('taskId', 'taskCode taskType')
      .sort({ performedAt: -1 })
      .lean(),
    MaintenanceSchedule.find({
      isActive: true,
      $or: [{ panelId: id }, { siteId: panel.siteId?._id || panel.siteId, targetScope: 'site' }],
    })
      .sort({ nextRunDate: 1 })
      .lean(),
  ]);

  return {
    ...panel,
    tasks,
    records,
    schedules,
  };
}

async function updatePanel(id, payload, actorId) {
  const panel = await SolarPanel.findById(id);
  if (!panel || panel.isArchived) {
    throw new ApiError(404, 'Solar panel not found.');
  }

  if (payload.siteId) {
    const site = await Site.findOne({ _id: payload.siteId, isArchived: false });
    if (!site) throw new ApiError(404, 'Target site not found.');
  }

  const prevStatus = panel.status;
  Object.assign(panel, payload);
  if (payload.serialNumber) panel.serialNumber = payload.serialNumber.toUpperCase();
  if (payload.panelCode) panel.panelCode = payload.panelCode.toUpperCase();
  if (payload.installedAt) panel.installedAt = new Date(payload.installedAt);
  if (payload.warrantyUntil !== undefined) {
    panel.warrantyUntil = payload.warrantyUntil ? new Date(payload.warrantyUntil) : null;
  }

  await panel.save();

  await logActivity({
    actorId,
    action: prevStatus !== panel.status ? 'PANEL_STATUS_CHANGED' : 'PANEL_UPDATED',
    entityType: 'SolarPanel',
    entityId: panel._id,
    summary: `Updated panel ${panel.panelCode} (status: ${panel.status})`,
  });

  return panel.populate('siteId', 'name location');
}

async function archivePanel(id, actorId) {
  const panel = await SolarPanel.findById(id);
  if (!panel || panel.isArchived) {
    throw new ApiError(404, 'Solar panel not found.');
  }

  const openTasks = await MaintenanceTask.countDocuments({
    panelId: id,
    status: { $in: OPEN_TASK_STATUSES },
  });
  if (openTasks > 0) {
    throw new ApiError(
      400,
      `Cannot archive panel with ${openTasks} open maintenance task(s). Cancel or complete them first.`
    );
  }

  panel.isArchived = true;
  panel.status = 'decommissioned';
  await panel.save();

  await logActivity({
    actorId,
    action: 'PANEL_ARCHIVED',
    entityType: 'SolarPanel',
    entityId: panel._id,
    summary: `Decommissioned and archived panel ${panel.panelCode}`,
  });

  return panel;
}

module.exports = {
  listPanels,
  createPanel,
  getPanelById,
  updatePanel,
  archivePanel,
};
