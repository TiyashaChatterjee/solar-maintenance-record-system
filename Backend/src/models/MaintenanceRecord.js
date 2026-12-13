const mongoose = require('mongoose');
const { TARGET_SCOPES, TASK_TYPES } = require('./MaintenanceTask');

const CONDITIONS_FOUND = ['good', 'minor_wear', 'degraded', 'damaged'];
const RESULTING_PANEL_STATUSES = ['active', 'needs_maintenance', 'faulty'];
const VERIFICATION_STATUSES = ['pending_verification', 'verified', 'rejected'];

const partReplacedSchema = new mongoose.Schema(
  {
    partName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    cost: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const maintenanceRecordSchema = new mongoose.Schema(
  {
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaintenanceTask',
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
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'performedBy user reference is required'],
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'submittedBy user reference is required'],
    },
    maintenanceType: {
      type: String,
      enum: TASK_TYPES,
      required: true,
    },
    checklist: {
      surfaceCleaned: { type: Boolean, default: false },
      wiringInspected: { type: Boolean, default: false },
      mountingSecure: { type: Boolean, default: false },
      inverterChecked: { type: Boolean, default: false },
      shadingClear: { type: Boolean, default: false },
    },
    readings: {
      voltageBefore: { type: Number, min: 0, default: null },
      voltageAfter: { type: Number, min: 0, default: null },
      currentBefore: { type: Number, min: 0, default: null },
      currentAfter: { type: Number, min: 0, default: null },
      powerBefore: { type: Number, min: 0, default: null },
      powerAfter: { type: Number, min: 0, default: null },
    },
    conditionFound: {
      type: String,
      enum: CONDITIONS_FOUND,
      required: true,
    },
    followUpRequired: {
      type: Boolean,
      default: false,
    },
    resultingPanelStatus: {
      type: String,
      enum: [...RESULTING_PANEL_STATUSES, null],
      default: null,
    },
    partsReplaced: {
      type: [partReplacedSchema],
      default: [],
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: [1, 'Duration must be at least 1 minute'],
    },
    notes: {
      type: String,
      required: [true, 'Maintenance notes are required'],
      trim: true,
      maxlength: 2000,
    },
    attachmentUrls: {
      type: [String],
      default: [],
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      required: true,
      default: 'pending_verification',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verificationNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    performedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

maintenanceRecordSchema.pre('validate', function validateRecordTarget(next) {
  if (this.targetScope === 'site') {
    if (this.panelId !== null && this.panelId !== undefined) {
      return next(new Error('Site-level maintenance records must not specify panelId.'));
    }
    this.resultingPanelStatus = null;
  } else if (this.targetScope === 'panel') {
    if (!this.panelId) {
      return next(new Error('Panel-level maintenance records require panelId.'));
    }
    if (!this.resultingPanelStatus) {
      this.resultingPanelStatus = 'active';
    }
  }
  return next();
});

// Prevent duplicate pending or verified submissions for the same task, while allowing rework after rejection
maintenanceRecordSchema.index(
  { taskId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      taskId: { $type: 'objectId' },
      verificationStatus: { $in: ['pending_verification', 'verified'] },
    },
  }
);
maintenanceRecordSchema.index({ panelId: 1, performedAt: -1 });
maintenanceRecordSchema.index({ siteId: 1, performedAt: -1 });
maintenanceRecordSchema.index({ performedBy: 1, performedAt: -1 });
maintenanceRecordSchema.index({ verificationStatus: 1, performedAt: -1 });

module.exports = mongoose.model('MaintenanceRecord', maintenanceRecordSchema);
module.exports.CONDITIONS_FOUND = CONDITIONS_FOUND;
module.exports.RESULTING_PANEL_STATUSES = RESULTING_PANEL_STATUSES;
module.exports.VERIFICATION_STATUSES = VERIFICATION_STATUSES;
