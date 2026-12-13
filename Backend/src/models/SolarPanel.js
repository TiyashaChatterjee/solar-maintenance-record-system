const mongoose = require('mongoose');

const PANEL_STATUSES = [
  'active',
  'needs_maintenance',
  'under_maintenance',
  'faulty',
  'decommissioned',
];

const solarPanelSchema = new mongoose.Schema(
  {
    serialNumber: {
      type: String,
      required: [true, 'Serial number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    panelCode: {
      type: String,
      required: [true, 'Panel code is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    siteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Site',
      required: [true, 'Site reference is required'],
    },
    zoneLabel: {
      type: String,
      trim: true,
      default: 'Zone A',
    },
    manufacturer: {
      type: String,
      trim: true,
      required: [true, 'Manufacturer is required'],
    },
    model: {
      type: String,
      trim: true,
      required: [true, 'Panel model is required'],
    },
    ratedWattage: {
      type: Number,
      required: [true, 'Rated wattage is required'],
      min: [1, 'Rated wattage must be greater than 0'],
    },
    installedAt: {
      type: Date,
      required: [true, 'Installation date is required'],
    },
    warrantyUntil: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: PANEL_STATUSES,
      default: 'active',
    },
    lastMaintenanceAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

solarPanelSchema.index({ siteId: 1, status: 1 });

module.exports = mongoose.model('SolarPanel', solarPanelSchema);
module.exports.PANEL_STATUSES = PANEL_STATUSES;
