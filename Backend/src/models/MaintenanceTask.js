const mongoose = require('mongoose');
const { generateCode } = require('../utils/codeGenerator');

const TARGET_SCOPES = ['site', 'panel'];
const TASK_TYPES = ['preventive', 'corrective', 'cleaning', 'inspection', 'emergency'];
const TASK_PRIORITIES = ['low', 'medium', 'high', 'critical'];
const TASK_STATUSES = [
  'pending',
  'in_progress',
  'blocked',
  'awaiting_verification',
  'completed',
  'needs_follow_up',
  'cancelled',
];

const maintenanceTaskSchema = new mongoose.Schema(
  {
    taskCode: {
      type: String,
      unique: true,
      default: () => generateCode('MT'),
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaintenanceSchedule',
      default: null,
    },
    scheduledOccurrenceDate: {
      type: Date,
      default: null,
    },
    targetScope: {
      type: String,
      enum: TARGET_SCOPES,
      required: [true, 'Target scope is required'],
    },
    siteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: [true, 'Site reference is required'],
    },
    panelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SolarPanel',
      default: null,
    },
    sourceRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaintenanceRecord',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Assigned technician is required'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    taskType: {
      type: String,
      enum: TASK_TYPES,
      required: true,
      default: 'preventive',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      required: true,
      default: 'medium',
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'pending',
    },
    scheduledDate: {
      type: Date,
      required: [true, 'Scheduled date is required'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    instructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    blockedReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
  },
  { timestamps: true }
);

maintenanceTaskSchema.pre('validate', function validateTaskTarget(next) {
  if (this.targetScope === 'site' && this.panelId !== null && this.panelId !== undefined) {
    return next(new Error('Site-level tasks must not specify panelId.'));
  }
  if (this.targetScope === 'panel' && !this.panelId) {
    return next(new Error('Panel-level tasks require panelId.'));
  }
  if (this.scheduleId && !this.scheduledOccurrenceDate) {
    return next(new Error('Schedule-generated tasks require scheduledOccurrenceDate.'));
  }
  return next();
});

// Idempotency key: guarantees at most one generated task per (schedule, panel/null, occurrenceDate)
maintenanceTaskSchema.index(
  { scheduleId: 1, panelId: 1, scheduledOccurrenceDate: 1 },
  {
    unique: true,
    partialFilterExpression: { scheduleId: { $type: 'objectId' } },
  }
);
maintenanceTaskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });
maintenanceTaskSchema.index({ siteId: 1, status: 1 });
maintenanceTaskSchema.index({ panelId: 1, status: 1 });
maintenanceTaskSchema.index({ status: 1, dueDate: 1 });

module.exports = mongoose.model('MaintenanceTask', maintenanceTaskSchema);
module.exports.TARGET_SCOPES = TARGET_SCOPES;
module.exports.TASK_TYPES = TASK_TYPES;
module.exports.TASK_PRIORITIES = TASK_PRIORITIES;
module.exports.TASK_STATUSES = TASK_STATUSES;
