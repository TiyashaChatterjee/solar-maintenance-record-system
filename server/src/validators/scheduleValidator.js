const { z } = require('zod');
const {
  SCHEDULE_TARGET_SCOPES,
  GENERATION_MODES,
  SCHEDULE_TASK_TYPES,
  SCHEDULE_PRIORITIES,
} = require('../models/MaintenanceSchedule');

const createScheduleSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
    targetScope: z.enum(SCHEDULE_TARGET_SCOPES),
    generationMode: z.enum(GENERATION_MODES),
    siteId: z.string().trim().min(1, 'Site ID is required'),
    panelId: z.string().trim().nullable().optional(),
    taskType: z.enum(SCHEDULE_TASK_TYPES).default('preventive'),
    priority: z.enum(SCHEDULE_PRIORITIES).default('medium'),
    frequencyDays: z.coerce.number().int().min(7).max(730),
    defaultAssigneeId: z.string().trim().nullable().optional(),
    nextRunDate: z.string().min(1, 'Next run date is required'),
    instructions: z.string().trim().max(1000).optional().default(''),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((val, ctx) => {
    if (val.targetScope === 'site') {
      if (val.panelId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['panelId'],
          message: 'Site-level schedules must not specify panelId.',
        });
      }
      if (!['site_task', 'per_panel_tasks'].includes(val.generationMode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['generationMode'],
          message: 'Site-level schedules must use generationMode "site_task" or "per_panel_tasks".',
        });
      }
    } else if (val.targetScope === 'panel') {
      if (!val.panelId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['panelId'],
          message: 'Panel-level schedules require panelId.',
        });
      }
      if (val.generationMode !== 'panel_task') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['generationMode'],
          message: 'Panel-level schedules must use generationMode "panel_task".',
        });
      }
    }
  });

const updateScheduleSchema = z.object({
  title: z.string().trim().min(3).max(140).optional(),
  priority: z.enum(SCHEDULE_PRIORITIES).optional(),
  frequencyDays: z.coerce.number().int().min(7).max(730).optional(),
  defaultAssigneeId: z.string().trim().nullable().optional(),
  nextRunDate: z.string().optional(),
  instructions: z.string().trim().max(1000).optional(),
  isActive: z.boolean().optional(),
});

module.exports = {
  createScheduleSchema,
  updateScheduleSchema,
};
