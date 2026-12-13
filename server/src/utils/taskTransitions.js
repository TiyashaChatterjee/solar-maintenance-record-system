const Site = require('../models/Site');
const SolarPanel = require('../models/SolarPanel');
const ApiError = require('./ApiError');

const OPEN_TASK_STATUSES = [
  'pending',
  'in_progress',
  'blocked',
  'awaiting_verification',
  'needs_follow_up',
];

const STATUS_TRANSITION_MATRIX = {
  pending: {
    in_progress: ['admin', 'technician'],
    blocked: ['admin', 'technician'],
  },
  in_progress: {
    pending: ['admin'],
    blocked: ['admin', 'technician'],
  },
  blocked: {
    in_progress: ['admin', 'technician'],
  },
  needs_follow_up: {
    in_progress: ['admin', 'technician'],
  },
};

/**
 * Normalizes a date input to UTC midnight (YYYY-MM-DDT00:00:00.000Z)
 * for idempotent schedule occurrence tracking.
 */
function normalizeUtcDate(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    throw new ApiError(400, 'Invalid date value provided.');
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Validates site-level vs panel-level targeting consistently for schedules, tasks, and records.
 */
async function validateTargetScope({ targetScope, siteId, panelId }) {
  if (!['site', 'panel'].includes(targetScope)) {
    throw new ApiError(400, 'targetScope must be either "site" or "panel".');
  }

  const site = await Site.findOne({ _id: siteId, isArchived: false });
  if (!site) {
    throw new ApiError(404, 'Referenced solar site not found or archived.');
  }

  if (targetScope === 'site') {
    if (panelId !== null && panelId !== undefined && panelId !== '') {
      throw new ApiError(400, 'Site-level targets must not include a panelId.');
    }
    return { targetScope: 'site', site, panel: null };
  }

  if (!panelId) {
    throw new ApiError(400, 'Panel-level targets require a panelId.');
  }

  const panel = await SolarPanel.findOne({ _id: panelId, isArchived: false });
  if (!panel) {
    throw new ApiError(404, 'Referenced solar panel not found or archived.');
  }
  if (panel.status === 'decommissioned') {
    throw new ApiError(400, 'Cannot target a decommissioned solar panel.');
  }
  if (panel.siteId.toString() !== site._id.toString()) {
    throw new ApiError(400, 'Specified panelId does not belong to the specified siteId.');
  }

  return { targetScope: 'panel', site, panel };
}

/**
 * Enforces permitted direct status transitions via PATCH /tasks/:id/status.
 * Completion and verification transitions occur exclusively through record submission/verification.
 */
function assertTaskStatusTransition({ currentStatus, nextStatus, actorRole, blockedReason }) {
  const allowedNext = STATUS_TRANSITION_MATRIX[currentStatus];
  if (!allowedNext || !allowedNext[nextStatus]) {
    throw new ApiError(
      400,
      `Invalid task status transition from "${currentStatus}" to "${nextStatus}".`
    );
  }

  const allowedActors = allowedNext[nextStatus];
  if (!allowedActors.includes(actorRole)) {
    throw new ApiError(
      403,
      `Role "${actorRole}" is not permitted to transition task from "${currentStatus}" to "${nextStatus}".`
    );
  }

  if (nextStatus === 'blocked' && (!blockedReason || !blockedReason.trim())) {
    throw new ApiError(400, 'A blockedReason is required when marking a task as blocked.');
  }
}

function assertTaskCancellation(currentStatus) {
  if (!['pending', 'in_progress', 'blocked', 'needs_follow_up'].includes(currentStatus)) {
    throw new ApiError(400, `Cannot cancel a task in "${currentStatus}" status.`);
  }
}

module.exports = {
  OPEN_TASK_STATUSES,
  STATUS_TRANSITION_MATRIX,
  normalizeUtcDate,
  validateTargetScope,
  assertTaskStatusTransition,
  assertTaskCancellation,
};
