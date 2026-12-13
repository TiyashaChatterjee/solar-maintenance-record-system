const { z } = require('zod');

const createSiteSchema = z.object({
  name: z.string().trim().min(2, 'Site name is required').max(120),
  location: z.string().trim().min(2, 'Site location is required').max(200),
  description: z.string().trim().max(500).optional().default(''),
});

const updateSiteSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  location: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(500).optional(),
  isArchived: z.boolean().optional(),
});

module.exports = {
  createSiteSchema,
  updateSiteSchema,
};
