const { z } = require('zod');

const createUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    phone: z.string().trim().max(30).optional().default(''),
    specialization: z.string().trim().max(120).optional().default('General Solar Maintenance'),
    assignedSiteIds: z.array(z.string().trim().min(1)).optional().default([]),
  })
  .strict();

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(30).optional(),
    specialization: z.string().trim().max(120).optional(),
    assignedSiteIds: z.array(z.string().trim().min(1)).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

module.exports = {
  createUserSchema,
  updateUserSchema,
};
