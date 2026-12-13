const mongoose = require('mongoose');
const { generateCode } = require('../utils/codeGenerator');

const SCHEDULE_TARGET_SCOPES = ['site', 'panel'];
const GENERATION_MODES = ['site_task', 'per_panel_tasks', 'panel_task'];
const SCHEDULE_TASK_TYPES = ['preventive', 'cleaning', 'inspection'];
const SCHEDULE_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const maintenanceScheduleSchema = new mongoose.Schema(
  {
    scheduleCode: {
      type: String,
      unique: true,
      default: () => generateCode('MS'),
    },
    title: {
      type: String,
      required: [true, 'Schedule title is required'],
      trim: true,
      maxlength: 140,
    },
    targetScope: {
      type: String,
      enum: SCHEDULE_TARGET_SCOPES,
      required: [true, 'Target scope is required'],
    },
    generationMode: {
      type: String,
      enum: GENERATION_MODES,
      required: [true, 'Generation mode is required'],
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
    taskType: {
      type: String,
      enum: SCHEDULE_TASK_TYPES,
      required: true,
      default: 'preventive',
    },
    priority: {
      type: String,
      enum: SCHEDULE_PRIORITIES,
      required: true,
      default: 'medium',
    },
    frequencyDays: {
      type: Number,
      required: true,
      min: [7, 'Frequency must be at least 7 days'],
      max: [730, 'Frequency cannot exceed 730 days'],
    },
    defaultAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    nextRunDate: {
      type: Date,
      required: [true, 'Next run date is required'],
    },
    lastRunDate: {
      type: Date,
      default: null,
    },
    instructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

maintenanceScheduleSchema.pre('validate', function validateTargetScope(next) {
  if (this.targetScope === 'site') {
    if (this.panelId !== null && this.panelId !== undefined) {
      return next(new Error('Site-level schedules must not specify panelId.'));
    }
    if (!['site_task', 'per_panel_tasks'].includes(this.generationMode)) {
      return next(new Error('Site-level schedules must use generationMode "site_task" or "per_panel_tasks".'));
    }
  } else if (this.targetScope === 'panel') {
    if (!this.panelId) {
      return next(new Error('Panel-level schedules require a panelId.'));
    }
    if (this.generationMode !== 'panel_task') {
      return next(new Error('Panel-level schedules must use generationMode "panel_task".'));
    }
  }
  return next();
});

maintenanceScheduleSchema.index({ isActive: 1, nextRunDate: 1 });
maintenanceScheduleSchema.index({ siteId: 1 });
maintenanceScheduleSchema.index({ panelId: 1 });

module.exports = mongoose.model('MaintenanceSchedule', maintenanceScheduleSchema);
module.exports.SCHEDULE_TARGET_SCOPES = SCHEDULE_TARGET_SCOPES;
module.exports.GENERATION_MODES = GENERATION_MODES;
module.exports.SCHEDULE_TASK_TYPES = SCHEDULE_TASK_TYPES;
module.exports.SCHEDULE_PRIORITIES = SCHEDULE_PRIORITIES;
