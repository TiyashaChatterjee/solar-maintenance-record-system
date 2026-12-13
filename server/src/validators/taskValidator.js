const { z } = require('zod');
const { TARGET_SCOPES, TASK_TYPES, TASK_PRIORITIES } = require('../models/MaintenanceTask');

const createTaskSchema = z
  .object({
    targetScope: z.enum(TARGET_SCOPES),
    siteId: z.string().trim().min(1, 'Site ID is required'),
    panelId: z.string().trim().nullable().optional(),
    assignedTo: z.string().trim().min(1, 'Assigned technician is required'),
    taskType: z.enum(TASK_TYPES).default('preventive'),
    priority: z.enum(TASK_PRIORITIES).default('medium'),
    scheduledDate: z.string().min(1, 'Scheduled date is required'),
    dueDate: z.string().min(1, 'Due date is required'),
    instructions: z.string().trim().max(1000).optional().default(''),
  })
  .superRefine((val, ctx) => {
    if (val.targetScope === 'site' && val.panelId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['panelId'],
        message: 'Site-level tasks must not specify panelId.',
      });
    }
    if (val.targetScope === 'panel' && !val.panelId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['panelId'],
        message: 'Panel-level tasks require panelId.',
      });
    }
  });

const createFollowUpFromRecordSchema = z.object({
  sourceRecordId: z.string().trim().min(1, 'Source record ID is required'),
  panelIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one solar panel'),
  assignedTo: z.string().trim().min(1, 'Assigned technician is required'),
  taskType: z.enum(TASK_TYPES).default('corrective'),
  priority: z.enum(TASK_PRIORITIES).default('high'),
  scheduledDate: z.string().min(1, 'Scheduled date is required'),
  dueDate: z.string().min(1, 'Due date is required'),
  instructions: z.string().trim().max(1000).optional().default(''),
});

const updateTaskSchema = z.object({
  assignedTo: z.string().trim().min(1).optional(),
  taskType: z.enum(TASK_TYPES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  scheduledDate: z.string().optional(),
  dueDate: z.string().optional(),
  instructions: z.string().trim().max(1000).optional(),
  status: z.enum(['cancelled']).optional(),
});

const updateTaskStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'blocked']),
  blockedReason: z.string().trim().max(500).optional().default(''),
});

module.exports = {
  createTaskSchema,
  createFollowUpFromRecordSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
};
