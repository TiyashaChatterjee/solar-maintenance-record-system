const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_for_milestone2';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_for_milestone2';
process.env.BOOTSTRAP_SECRET = 'test_bootstrap_secret_m2';
process.env.CLIENT_URL = 'http://localhost:5173';

const app = require('../../src/app');
const SolarPanel = require('../../src/models/SolarPanel');
const MaintenanceSchedule = require('../../src/models/MaintenanceSchedule');
const MaintenanceTask = require('../../src/models/MaintenanceTask');
const MaintenanceRecord = require('../../src/models/MaintenanceRecord');
const {
  assertTaskStatusTransition,
  normalizeUtcDate,
} = require('../../src/utils/taskTransitions');
const scheduleService = require('../../src/services/scheduleService');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  await mongoose.connect(mongod.getUri());
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Milestone 2: Idempotent Schedules & Task Transitions', () => {
  let adminToken;
  let techToken;
  let adminId;
  let techId;
  let siteId;
  let panel1Id;
  let panel2Id;

  beforeAll(async () => {
    const bootRes = await request(app).post('/api/v1/auth/bootstrap-admin').send({
      name: 'M2 Admin',
      email: 'admin.m2@solarops.edu',
      password: 'Password123',
      bootstrapSecret: 'test_bootstrap_secret_m2',
    });
    adminId = bootRes.body.data.id;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin.m2@solarops.edu',
      password: 'Password123',
    });
    adminToken = adminLogin.body.data.accessToken;

    const siteRes = await request(app)
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'M2 Solar Campus', location: 'South Wing' });
    siteId = siteRes.body.data._id;

    const techRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'M2 Tech',
        email: 'tech.m2@solarops.edu',
        password: 'Password123',
        assignedSiteIds: [siteId],
      });
    techId = techRes.body.data.id;

    const techLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'tech.m2@solarops.edu',
      password: 'Password123',
    });
    techToken = techLogin.body.data.accessToken;

    const [p1, p2] = await SolarPanel.create([
      {
        serialNumber: 'SN-M2-001',
        panelCode: 'SP-M2-001',
        siteId,
        manufacturer: 'Waaree',
        model: '540W',
        ratedWattage: 540,
        installedAt: new Date('2026-01-01'),
        status: 'active',
      },
      {
        serialNumber: 'SN-M2-002',
        panelCode: 'SP-M2-002',
        siteId,
        manufacturer: 'Waaree',
        model: '540W',
        ratedWattage: 540,
        installedAt: new Date('2026-01-01'),
        status: 'active',
      },
      {
        serialNumber: 'SN-M2-003-DECOMM',
        panelCode: 'SP-M2-003',
        siteId,
        manufacturer: 'Waaree',
        model: '540W',
        ratedWattage: 540,
        installedAt: new Date('2026-01-01'),
        status: 'decommissioned',
      },
    ]);
    panel1Id = p1._id.toString();
    panel2Id = p2._id.toString();
  });

  test('Unit: taskTransitions enforces Admin-only in_progress -> pending and blocks direct completion', () => {
    expect(() =>
      assertTaskStatusTransition({
        currentStatus: 'pending',
        nextStatus: 'in_progress',
        actorRole: 'technician',
      })
    ).not.toThrow();

    expect(() =>
      assertTaskStatusTransition({
        currentStatus: 'in_progress',
        nextStatus: 'pending',
        actorRole: 'technician',
      })
    ).toThrow(/not permitted/);

    expect(() =>
      assertTaskStatusTransition({
        currentStatus: 'in_progress',
        nextStatus: 'pending',
        actorRole: 'admin',
      })
    ).not.toThrow();

    expect(() =>
      assertTaskStatusTransition({
        currentStatus: 'pending',
        nextStatus: 'blocked',
        actorRole: 'technician',
        blockedReason: '',
      })
    ).toThrow(/blockedReason is required/);

    expect(() =>
      assertTaskStatusTransition({
        currentStatus: 'in_progress',
        nextStatus: 'completed',
        actorRole: 'admin',
      })
    ).toThrow(/Invalid task status transition/);
  });

  test('Schedule generation: site_task and per_panel_tasks are idempotent on partial/repeated runs', async () => {
    // Invalid site schedule with panelId rejected
    const invalidSched = await request(app)
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad Schedule',
        targetScope: 'site',
        generationMode: 'site_task',
        siteId,
        panelId: panel1Id,
        frequencyDays: 30,
        nextRunDate: '2026-12-01',
      });
    expect(invalidSched.status).toBe(400);

    // 1. Create a site_task schedule due in the past
    const siteSchedRes = await request(app)
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Monthly Site Perimeter Check',
        targetScope: 'site',
        generationMode: 'site_task',
        siteId,
        taskType: 'inspection',
        priority: 'medium',
        frequencyDays: 30,
        defaultAssigneeId: techId,
        nextRunDate: '2026-12-01',
      });
    expect(siteSchedRes.status).toBe(201);

    // 2. Create a per_panel_tasks schedule due in the past
    const fanoutSchedRes = await request(app)
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Quarterly Individual Panel Cleaning',
        targetScope: 'site',
        generationMode: 'per_panel_tasks',
        siteId,
        taskType: 'cleaning',
        priority: 'high',
        frequencyDays: 90,
        defaultAssigneeId: techId,
        nextRunDate: '2026-12-01',
      });
    expect(fanoutSchedRes.status).toBe(201);
    const fanoutId = fanoutSchedRes.body.data._id;

    // Simulate partial prior run: 1 task for panel1 already exists for 2026-12-01, while schedule nextRunDate has not advanced
    const occDate = normalizeUtcDate('2026-12-01');
    await MaintenanceTask.create({
      scheduleId: fanoutId,
      scheduledOccurrenceDate: occDate,
      targetScope: 'panel',
      siteId,
      panelId: panel1Id,
      assignedTo: techId,
      createdBy: adminId,
      taskType: 'cleaning',
      priority: 'high',
      scheduledDate: occDate,
      dueDate: new Date('2026-12-04T00:00:00.000Z'),
    });

    // Run generate-due
    const genRes = await request(app)
      .post('/api/v1/schedules/generate-due')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(genRes.status).toBe(200);
    // site_task creates 1 task; per_panel_tasks skips panel1 (duplicate), creates panel2, ignores decommissioned panel3
    expect(genRes.body.data.totalCreated).toBe(2);
    expect(genRes.body.data.totalSkippedDuplicates).toBe(1);

    // Re-running generate-due produces 0 because nextRunDate advanced to 2026-12-31 / 2027-03-01
    const secondGenRes = await request(app)
      .post('/api/v1/schedules/generate-due')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(secondGenRes.status).toBe(200);
    expect(secondGenRes.body.data.dueScheduleCount).toBe(0);

    // Force-resetting nextRunDate back to 2026-12-01 and running single generate still skips duplicates safely
    await MaintenanceSchedule.findByIdAndUpdate(fanoutId, { nextRunDate: occDate });
    const retrySummary = await scheduleService.generateTasksForSchedule(fanoutId, adminId);
    expect(retrySummary.createdCount).toBe(0);
    expect(retrySummary.skippedDuplicateCount).toBe(2);
  });

  test('Tasks API: site vs panel targeting, status transitions, and follow-up tasks from record', async () => {
    // Reject site task with panelId
    const badTask = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetScope: 'site',
        siteId,
        panelId: panel1Id,
        assignedTo: techId,
        scheduledDate: '2026-12-10',
        dueDate: '2026-12-14',
      });
    expect(badTask.status).toBe(400);

    // Create site-level task
    const siteTaskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetScope: 'site',
        siteId,
        assignedTo: techId,
        taskType: 'inspection',
        priority: 'medium',
        scheduledDate: '2026-12-10',
        dueDate: '2026-12-14',
        instructions: 'Inspect inverter shelter and site fencing.',
      });
    expect(siteTaskRes.status).toBe(201);
    const taskId = siteTaskRes.body.data._id;

    // Technician: pending -> in_progress -> blocked -> in_progress
    const startRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'in_progress' });
    expect(startRes.status).toBe(200);

    const blockRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'blocked', blockedReason: 'Roof access locked for exam' });
    expect(blockRes.status).toBe(200);
    expect(blockRes.body.data.blockedReason).toBe('Roof access locked for exam');

    const resumeRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'in_progress' });
    expect(resumeRes.status).toBe(200);

    // Technician cannot revert in_progress -> pending, Admin can
    const techRevert = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${techToken}`)
      .send({ status: 'pending' });
    expect(techRevert.status).toBe(403);

    const adminRevert = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'pending' });
    expect(adminRevert.status).toBe(200);

    // Site-level MaintenanceRecord -> spawn individual panel follow-up tasks via POST /tasks/from-record
    const siteRec = await MaintenanceRecord.create({
      taskId,
      targetScope: 'site',
      siteId,
      panelId: null,
      performedBy: techId,
      submittedBy: techId,
      maintenanceType: 'inspection',
      conditionFound: 'degraded',
      followUpRequired: true,
      durationMinutes: 40,
      notes: 'Observed hotspot on SP-M2-001 and loose clamp on SP-M2-002.',
    });

    const followupRes = await request(app)
      .post('/api/v1/tasks/from-record')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sourceRecordId: siteRec._id.toString(),
        panelIds: [panel1Id, panel2Id],
        assignedTo: techId,
        taskType: 'corrective',
        priority: 'critical',
        scheduledDate: '2026-12-11',
        dueDate: '2026-12-13',
        instructions: 'Repair hotspot & clamp found in site inspection.',
      });
    expect(followupRes.status).toBe(201);
    expect(followupRes.body.data).toHaveLength(2);
    expect(followupRes.body.data.every((t) => t.targetScope === 'panel')).toBe(true);
  });
});
