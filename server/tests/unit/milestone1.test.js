const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_for_milestone1';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_for_milestone1';
process.env.BOOTSTRAP_SECRET = 'test_bootstrap_secret_123';
process.env.CLIENT_URL = 'http://localhost:5173';

const app = require('../../src/app');
const User = require('../../src/models/User');
const Site = require('../../src/models/Site');
const SolarPanel = require('../../src/models/SolarPanel');
const MaintenanceSchedule = require('../../src/models/MaintenanceSchedule');
const MaintenanceTask = require('../../src/models/MaintenanceTask');
const MaintenanceRecord = require('../../src/models/MaintenanceRecord');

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

describe('Milestone 1: Schemas, Bootstrap Auth, CSRF & User RBAC', () => {
  let adminToken;
  let siteId;
  let panelId;
  let techId;

  test('Bootstrap Admin: rejects wrong secret, creates first Admin once, blocks second bootstrap', async () => {
    const badSecret = await request(app).post('/api/v1/auth/bootstrap-admin').send({
      name: 'First Admin',
      email: 'admin@solarops.edu',
      password: 'Password123',
      bootstrapSecret: 'wrong_secret',
    });
    expect(badSecret.status).toBe(403);

    const first = await request(app).post('/api/v1/auth/bootstrap-admin').send({
      name: 'First Admin',
      email: 'admin@solarops.edu',
      password: 'Password123',
      bootstrapSecret: 'test_bootstrap_secret_123',
    });
    expect(first.status).toBe(201);
    expect(first.body.data.role).toBe('admin');

    const second = await request(app).post('/api/v1/auth/bootstrap-admin').send({
      name: 'Rogue Admin',
      email: 'rogue@solarops.edu',
      password: 'Password123',
      bootstrapSecret: 'test_bootstrap_secret_123',
    });
    expect(second.status).toBe(403);
  });

  test('Auth Security: login issues HttpOnly cookie, CSRF blocks missing header/bad origin, refresh rotates & logout revokes', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@solarops.edu',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.data.accessToken;
    const cookies = loginRes.headers['set-cookie'];
    expect(cookies.some((c) => c.includes('solar_refresh_token') && c.includes('HttpOnly'))).toBe(true);

    // Missing X-Requested-With blocked
    const noCsrf = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(noCsrf.status).toBe(403);

    // Mismatched Origin blocked
    const badOrigin = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'https://evil.example.com');
    expect(badOrigin.status).toBe(403);

    // Valid refresh rotates token
    const validRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'http://localhost:5173');
    expect(validRefresh.status).toBe(200);
    const rotatedCookies = validRefresh.headers['set-cookie'];

    // Logout clears refreshTokenHash
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${validRefresh.body.data.accessToken}`)
      .set('Cookie', rotatedCookies)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(logoutRes.status).toBe(200);

    // Refresh after logout fails
    const afterLogout = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookies)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(afterLogout.status).toBe(401);
  });

  test('Technician-only /users rejects role injection and validates assignedSiteIds', async () => {
    const siteRes = await request(app)
      .post('/api/v1/sites')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'North Roof', location: 'Block A' });
    expect(siteRes.status).toBe(201);
    siteId = siteRes.body.data._id;

    // Attempt to inject role: 'admin' on create
    const escalateCreate = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Sneaky Tech',
        email: 'sneaky@solarops.edu',
        password: 'Password123',
        role: 'admin',
      });
    expect(escalateCreate.status).toBe(400);

    // Valid technician with assignedSiteIds
    const techCreate = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Field Tech',
        email: 'tech@solarops.edu',
        password: 'Password123',
        assignedSiteIds: [siteId],
      });
    expect(techCreate.status).toBe(201);
    expect(techCreate.body.data.role).toBe('technician');
    expect(techCreate.body.data.assignedSiteIds).toHaveLength(1);
    techId = techCreate.body.data.id;

    // Attempt to escalate role via PATCH
    const escalateUpdate = await request(app)
      .patch(`/api/v1/users/${techId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'admin' });
    expect(escalateUpdate.status).toBe(400);
  });

  test('7-Collection Schema Validation: MaintenanceSchedule, MaintenanceTask & MaintenanceRecord', async () => {
    const admin = await User.findOne({ role: 'admin' });
    const panel = await SolarPanel.create({
      serialNumber: 'SN-M1-001',
      panelCode: 'SP-M1-001',
      siteId,
      manufacturer: 'Waaree',
      model: '540W',
      ratedWattage: 540,
      installedAt: new Date(),
    });
    panelId = panel._id;

    // Site schedule must reject panelId
    await expect(
      MaintenanceSchedule.create({
        title: 'Invalid Site Schedule',
        targetScope: 'site',
        generationMode: 'site_task',
        siteId,
        panelId,
        frequencyDays: 30,
        nextRunDate: new Date(),
        createdBy: admin._id,
      })
    ).rejects.toThrow(/Site-level schedules must not specify panelId/);

    // Valid per_panel_tasks site schedule
    const schedule = await MaintenanceSchedule.create({
      title: 'Quarterly Panel Wash',
      targetScope: 'site',
      generationMode: 'per_panel_tasks',
      siteId,
      frequencyDays: 90,
      nextRunDate: new Date(),
      createdBy: admin._id,
    });
    expect(schedule.scheduleCode).toMatch(/^MS-/);

    // MaintenanceTask unique idempotency index on (scheduleId, panelId, scheduledOccurrenceDate)
    const occDate = new Date('2026-12-10T00:00:00.000Z');
    await MaintenanceTask.create({
      scheduleId: schedule._id,
      scheduledOccurrenceDate: occDate,
      targetScope: 'panel',
      siteId,
      panelId,
      assignedTo: techId,
      createdBy: admin._id,
      scheduledDate: occDate,
      dueDate: new Date('2026-12-15T00:00:00.000Z'),
    });
    await expect(
      MaintenanceTask.create({
        scheduleId: schedule._id,
        scheduledOccurrenceDate: occDate,
        targetScope: 'panel',
        siteId,
        panelId,
        assignedTo: techId,
        createdBy: admin._id,
        scheduledDate: occDate,
        dueDate: new Date('2026-12-15T00:00:00.000Z'),
      })
    ).rejects.toThrow(/E11000/);

    // MaintenanceRecord with 6 readings, performedBy/submittedBy, and site-scope nulling resultingPanelStatus
    const siteRecord = await MaintenanceRecord.create({
      targetScope: 'site',
      siteId,
      panelId: null,
      performedBy: techId,
      submittedBy: techId,
      maintenanceType: 'inspection',
      readings: {
        voltageBefore: 40.1,
        voltageAfter: 44.5,
        currentBefore: 8.5,
        currentAfter: 9.2,
        powerBefore: 340.85,
        powerAfter: 409.4,
      },
      conditionFound: 'good',
      durationMinutes: 25,
      notes: 'Site-wide inspection verified all 6 readings.',
    });
    expect(siteRecord.resultingPanelStatus).toBeNull();
    expect(siteRecord.readings.currentBefore).toBe(8.5);
    expect(siteRecord.readings.powerBefore).toBe(340.85);
    expect(siteRecord.verificationStatus).toBe('pending_verification');
  });
});
