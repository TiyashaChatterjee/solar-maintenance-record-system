const { z } = require('zod');
const { PANEL_STATUSES } = require('../models/SolarPanel');

const createPanelSchema = z.object({
  serialNumber: z.string().trim().min(3, 'Serial number is required').max(60),
  panelCode: z.string().trim().min(2, 'Panel code is required').max(40),
  siteId: z.string().trim().min(1, 'Site ID is required'),
  zoneLabel: z.string().trim().max(60).optional().default('Zone A'),
  manufacturer: z.string().trim().min(2, 'Manufacturer is required').max(100),
  model: z.string().trim().min(1, 'Panel model is required').max(100),
  ratedWattage: z.coerce.number().positive('Rated wattage must be greater than 0'),
  installedAt: z.string().min(1, 'Installation date is required'),
  warrantyUntil: z.string().nullable().optional(),
  status: z.enum(PANEL_STATUSES).optional().default('active'),
  notes: z.string().trim().max(1000).optional().default(''),
});

const updatePanelSchema = createPanelSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

module.exports = {
  createPanelSchema,
  updatePanelSchema,
};
