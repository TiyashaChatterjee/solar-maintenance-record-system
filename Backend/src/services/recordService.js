const MaintenanceRecord = require('../models/MaintenanceRecord');
const MaintenanceTask = require('../models/MaintenanceTask');
const SolarPanel = require('../models/SolarPanel');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { validateTargetScope } = require('../utils/taskTransitions');
const { logActivity } = require('./auditService');

function buildRecordFilter(
  user,
  { panelId, siteId, performedBy, conditionFound, verificationStatus, targetScope, from, to }
) {
  const query = {};
  if (panelId) query.panelId = panelId;
  if (siteId) query.siteId = siteId;
  if (targetScope) query.targetScope = targetScope;
  if (conditionFound) query.conditionFound = conditionFound;
  if (verificationStatus) query.verificationStatus = verificationStatus;

  if (user.role === 'technician' && !panelId) {
    query.$or = [{ performedBy: user._id }, { submittedBy: user._id }];
  } else if (performedBy) {
    query.performedBy = performedBy;
  }

  if (from || to) {
    query.performedAt = {};
    if (from) query.performedAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      query.performedAt.$lte = end;
    }
  }
  return query;
}

const POPULATE_RECORD = [
  { path: 'siteId', select: 'name location' },
  { path: 'panelId', select: 'panelCode serialNumber zoneLabel' },
  { path: 'performedBy', select: 'name email specialization' },
  { path: 'submittedBy', select: 'name email role' },
  { path: 'verifiedBy', select: 'name email' },
  { path: 'taskId', select: 'taskCode taskType priority status' },
];

async function listRecords(user, filters) {
  const query = buildRecordFilter(user, filters);
  const pageNum = Math.max(1, Number(filters.page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(filters.limit) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    MaintenanceRecord.find(query)
      .populate(POPULATE_RECORD)
      .sort({ performedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    MaintenanceRecord.countDocuments(query),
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

async function listAllForExport(user, filters) {
  const query = buildRecordFilter(user, filters);
  return MaintenanceRecord.find(query)
    .populate(POPULATE_RECORD)
    .sort({ performedAt: -1, createdAt: -1 })
    .limit(2000)
    .lean();
}

async function getRecordById(id) {
  const record = await MaintenanceRecord.findById(id).populate(POPULATE_RECORD).lean();
  if (!record) {
    throw new ApiError(404, 'Maintenance record not found.');
  }
  return record;
}

async function createRecord(payload, user) {
  const { site, panel } = await validateTargetScope({
    targetScope: payload.targetScope,
    siteId: payload.siteId,
    panelId: payload.panelId || null,
  });

  let linkedTask = null;
  if (payload.taskId) {
    linkedTask = await MaintenanceTask.findById(payload.taskId);
    if (!linkedTask) {
      throw new ApiError(404, 'Linked maintenance task not found.');
    }
    if (linkedTask.targetScope !== payload.targetScope) {
      throw new ApiError(400, 'Record targetScope does not match the linked task.');
    }
    if (linkedTask.siteId.toString() !== site._id.toString()) {
      throw new ApiError(400, 'Record siteId does not match the linked task.');
    }
    if (
      payload.targetScope === 'panel' &&
      (!linkedTask.panelId || linkedTask.panelId.toString() !== panel._id.toString())
    ) {
      throw new ApiError(400, 'Record panelId does not match the linked task.');
    }
    if (user.role === 'technician' && linkedTask.assignedTo.toString() !== user._id.toString()) {
      throw new ApiError(403, 'Forbidden: you can only submit records for tasks assigned to you.');
    }
    if (!['pending', 'in_progress', 'needs_follow_up'].includes(linkedTask.status)) {
      throw new ApiError(
        400,
        `Cannot submit a maintenance record for a task in "${linkedTask.status}" status.`
      );
    }

    const activeSubmission = await MaintenanceRecord.findOne({
      taskId: linkedTask._id,
      verificationStatus: { $in: ['pending_verification', 'verified'] },
    }).lean();
    if (activeSubmission) {
      throw new ApiError(409, 'This task already has a pending or verified maintenance record.');
    }
  } else if (user.role === 'technician') {
    // Ad-hoc inspection authorization: Technician must be assigned to the target site
    const assignedSites = (user.assignedSiteIds || []).map((id) => id.toString());
    if (!assignedSites.includes(site._id.toString())) {
      throw new ApiError(
        403,
        'Forbidden: you are not assigned to this solar site for ad-hoc inspections.'
      );
    }
  }

  // Attribution & verification rules
  let performedById = user._id;
  if (user.role === 'admin' && payload.performedBy) {
    const performer = await User.findOne({ _id: payload.performedBy, isActive: true });
    if (!performer) {
      throw new ApiError(404, 'Specified performedBy user not found or inactive.');
    }
    performedById = performer._id;
  }

  const isAdmin = user.role === 'admin';
  const performedAt = payload.performedAt ? new Date(payload.performedAt) : new Date();
  const resultingPanelStatus =
    payload.targetScope === 'panel' ? payload.resultingPanelStatus || 'active' : null;
  const needsFollowUp =
    Boolean(payload.followUpRequired) ||
    (payload.targetScope === 'panel' && resultingPanelStatus !== 'active');

  // Atomic conditional task status transition before record creation
  if (linkedTask) {
    const targetTaskStatus = isAdmin
      ? needsFollowUp
        ? 'needs_follow_up'
        : 'completed'
      : 'awaiting_verification';

    const updatedTask = await MaintenanceTask.findOneAndUpdate(
      {
        _id: linkedTask._id,
        status: { $in: ['pending', 'in_progress', 'needs_follow_up'] },
      },
      {
        $set: {
          status: targetTaskStatus,
          startedAt: linkedTask.startedAt || performedAt,
          completedAt: isAdmin && !needsFollowUp ? performedAt : null,
          blockedReason: '',
        },
      },
      { new: true }
    );
    if (!updatedTask) {
      throw new ApiError(409, 'Maintenance task status changed concurrently; please refresh.');
    }
  }

  const record = await MaintenanceRecord.create({
    taskId: linkedTask ? linkedTask._id : null,
    targetScope: payload.targetScope,
    siteId: site._id,
    panelId: panel ? panel._id : null,
    performedBy: performedById,
    submittedBy: user._id,
    maintenanceType: linkedTask ? linkedTask.taskType : payload.maintenanceType,
    checklist: payload.checklist,
    readings: payload.readings,
    conditionFound: payload.conditionFound,
    followUpRequired: Boolean(payload.followUpRequired),
    resultingPanelStatus,
    partsReplaced: payload.partsReplaced || [],
    durationMinutes: payload.durationMinutes,
    notes: payload.notes,
    attachmentUrls: payload.attachmentUrls || [],
    verificationStatus: isAdmin ? 'verified' : 'pending_verification',
    verifiedBy: isAdmin ? user._id : null,
    verifiedAt: isAdmin ? new Date() : null,
    verificationNotes: isAdmin ? 'Admin-submitted pre-verified record.' : '',
    performedAt,
  });

  // Only Admin pre-verified panel-level records immediately update SolarPanel;
  // Technician submissions wait for Admin approval, and site-level records never alter individual panels.
  if (isAdmin && payload.targetScope === 'panel' && panel) {
    await SolarPanel.findByIdAndUpdate(panel._id, {
      $set: {
        status: resultingPanelStatus,
        lastMaintenanceAt: performedAt,
      },
    });
  }

  const targetSummary = panel ? `panel ${panel.panelCode}` : `site "${site.name}"`;
  await logActivity({
    actorId: user._id,
    action: linkedTask ? 'RECORD_CREATED' : 'ADHOC_RECORD_CREATED',
    entityType: 'MaintenanceRecord',
    entityId: record._id,
    summary: `Submitted ${record.maintenanceType} record for ${targetSummary} (${record.verificationStatus})`,
  });

  return getRecordById(record._id);
}

async function verifyRecord(recordId, { decision, verificationNotes }, adminUser) {
  const record = await MaintenanceRecord.findById(recordId);
  if (!record) {
    throw new ApiError(404, 'Maintenance record not found.');
  }
  if (record.verificationStatus !== 'pending_verification') {
    throw new ApiError(
      409,
      `Record has already been finalized as "${record.verificationStatus}".`
    );
  }

  const reviewedAt = new Date();
  record.verificationStatus = decision;
  record.verifiedBy = adminUser._id;
  record.verifiedAt = reviewedAt;
  record.verificationNotes = verificationNotes || '';
  await record.save();

  if (decision === 'verified') {
    if (record.targetScope === 'panel' && record.panelId) {
      await SolarPanel.findByIdAndUpdate(record.panelId, {
        $set: {
          status: record.resultingPanelStatus || 'active',
          lastMaintenanceAt: record.performedAt,
        },
      });
    }

    if (record.taskId) {
      const needsFollowUp =
        Boolean(record.followUpRequired) ||
        (record.targetScope === 'panel' && record.resultingPanelStatus !== 'active');

      await MaintenanceTask.findOneAndUpdate(
        { _id: record.taskId, status: 'awaiting_verification' },
        {
          $set: {
            status: needsFollowUp ? 'needs_follow_up' : 'completed',
            completedAt: needsFollowUp ? null : reviewedAt,
          },
        }
      );
    }

    await logActivity({
      actorId: adminUser._id,
      action: 'RECORD_VERIFIED',
      entityType: 'MaintenanceRecord',
      entityId: record._id,
      summary: `Verified maintenance record ${record._id}`,
    });
  } else {
    // Rejection never marks panel maintained; linked task moves to needs_follow_up for rework
    if (record.taskId) {
      await MaintenanceTask.findOneAndUpdate(
        { _id: record.taskId, status: 'awaiting_verification' },
        {
          $set: {
            status: 'needs_follow_up',
            completedAt: null,
          },
        }
      );
    }

    await logActivity({
      actorId: adminUser._id,
      action: 'RECORD_REJECTED',
      entityType: 'MaintenanceRecord',
      entityId: record._id,
      summary: `Rejected maintenance record ${record._id}: ${verificationNotes}`,
    });
  }

  return getRecordById(record._id);
}

module.exports = {
  listRecords,
  listAllForExport,
  getRecordById,
  createRecord,
  verifyRecord,
};
