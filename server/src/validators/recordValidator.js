const { z } = require('zod');
const { TARGET_SCOPES, TASK_TYPES } = require('../models/MaintenanceTask');
const { CONDITIONS_FOUND, RESULTING_PANEL_STATUSES } = require('../models/MaintenanceRecord');

const partReplacedSchema = z.object({
  partName: z.string().trim().min(1, 'Part name is required').max(120),
  quantity: z.coerce.number().int().min(1),
  cost: z.coerce.number().min(0),
});

const nullableReading = z.coerce.number().min(0).nullable().optional();

const createRecordSchema = z
  .object({
    taskId: z.string().trim().nullable().optional(),
    targetScope: z.enum(TARGET_SCOPES),
    siteId: z.string().trim().min(1, 'Site ID is required'),
    panelId: z.string().trim().nullable().optional(),
    performedBy: z.string().trim().nullable().optional(),
    maintenanceType: z.enum(TASK_TYPES).default('preventive'),
    checklist: z
      .object({
        surfaceCleaned: z.boolean().default(false),
        wiringInspected: z.boolean().default(false),
        mountingSecure: z.boolean().default(false),
        inverterChecked: z.boolean().default(false),
        shadingClear: z.boolean().default(false),
      })
      .default({}),
    readings: z
      .object({
        voltageBefore: nullableReading,
        voltageAfter: nullableReading,
        currentBefore: nullableReading,
        currentAfter: nullableReading,
        powerBefore: nullableReading,
        powerAfter: nullableReading,
      })
      .default({}),
    conditionFound: z.enum(CONDITIONS_FOUND),
    followUpRequired: z.boolean().optional().default(false),
    resultingPanelStatus: z.enum(RESULTING_PANEL_STATUSES).nullable().optional(),
    partsReplaced: z.array(partReplacedSchema).optional().default([]),
    durationMinutes: z.coerce.number().int().min(1, 'Duration must be at least 1 minute'),
    notes: z.string().trim().min(3, 'Maintenance notes are required').max(2000),
    attachmentUrls: z.array(z.string().trim().max(500)).optional().default([]),
    performedAt: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.targetScope === 'site' && val.panelId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['panelId'],
        message: 'Site-level maintenance records must not specify panelId.',
      });
    }
    if (val.targetScope === 'panel' && !val.panelId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['panelId'],
        message: 'Panel-level maintenance records require panelId.',
      });
    }
  });

const verifyRecordSchema = z
  .object({
    decision: z.enum(['verified', 'rejected']),
    verificationNotes: z.string().trim().max(1000).optional().default(''),
  })
  .superRefine((val, ctx) => {
    if (val.decision === 'rejected' && !val.verificationNotes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationNotes'],
        message: 'Verification notes are required when rejecting a maintenance record.',
      });
    }
  });

module.exports = {
  createRecordSchema,
  verifyRecordSchema,
};
