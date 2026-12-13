const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_for_jest_suite';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_for_jest_suite';
process.env.BOOTSTRAP_SECRET = 'test_bootstrap_secret_integration';
process.env.CLIENT_URL = 'http://localhost:5173';

const app = require('../../src/app');
const { seedDatabase } = require('../../src/seeds/seedData');
const SolarPanel = require('../../src/models/SolarPanel');
const MaintenanceTask = require('../../src/models/MaintenanceTask');
const MaintenanceRecord = require('../../src/models/MaintenanceRecord');
const Site = require('../../src/models/Site');
const User = require('../../src/models/User');

let mongod;
let adminToken;
let rohanToken;
let priyaToken;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  await mongoose.connect(mongod.getUri());
  await seedDatabase({ silent: true, onlyIfEmpty: false });

  const [adminRes, rohanRes, priyaRes] = await Promise.all([
    request(app).post('/api/v1/auth/login').send({
      email: 'admin@solarops.edu',
      password: 'Admin@123',
    }),
    request(app).post('/api/v1/auth/login').send({
      email: 'rohan.tech@solarops.edu',
      password: 'Tech@123',
    }),
    request(app).post('/api/v1/auth/login').send({
      email: 'priya.tech@solarops.edu',
      password: 'Tech@123',
    }),
  ]);

  adminToken = adminRes.body.data.accessToken;
  rohanToken = rohanRes.body.data.accessToken;
  priyaToken = priyaRes.body.data.accessToken;
}, 60000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('Solar Maintenance Full-Backend Integration Tests', () => {
  test('Auth & Bootstrap: blocks unauthenticated access, bad passwords, and post-seed bootstrap', async () => {
    const unauth = await request(app).get('/api/v1/panels');
    expect(unauth.status).toBe(401);

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@solarops.edu',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const bootAfterSeed = await request(app).post('/api/v1/auth/bootstrap-admin').send({
      name: 'Late Admin',
      email: 'late@solarops.edu',
      password: 'Password123',
      bootstrapSecret: 'test_bootstrap_secret_integration',
    });
    expect(bootAfterSeed.status).toBe(403);
  });

  test('RBAC & Privilege Escalation: blocks technicians and forbids admin creation via /users', async () => {
    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${rohanToken}`);
    expect(usersRes.status).toBe(403);

    const escalate = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Fake Admin',
        email: 'fakeadmin@solarops.edu',
        password: 'Password123',
        role: 'admin',
      });
    expect(escalate.status).toBe(400);
  });

  test('Dashboard KPIs & Idempotent Due Schedule Generation', async () => {
    const adminDash = await request(app)
      .get('/api/v1/dashboard/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.kpis.totalPanels).toBe(5);
    expect(adminDash.body.data.kpis.pendingVerificationCount).toBe(1);
    expect(adminDash.body.data.kpis.dueSchedulesCount).toBe(1);

    const gen1 = await request(app)
      .post('/api/v1/schedules/generate-due')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(gen1.status).toBe(200);
    expect(gen1.body.data.totalCreated).toBe(1);

    const gen2 = await request(app)
      .post('/api/v1/schedules/generate-due')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(gen2.status).toBe(200);
    expect(gen2.body.data.dueScheduleCount).toBe(0);
  });

  test('Ad-hoc inspection authorization: Priya allowed on North site, blocked on South site', async () => {
    const siteNorth = await Site.findOne({ name: 'Engineering Block Rooftop' });
    const siteSouth = await Site.findOne({ name: 'Solar Research Ground Array' });

    const forbiddenAdhoc = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${priyaToken}`)
      .send({
        targetScope: 'site',
        siteId: siteSouth._id.toString(),
        maintenanceType: 'inspection',
        conditionFound: 'good',
        durationMinutes: 15,
        notes: 'Unauthorized site ad-hoc attempt',
      });
    expect(forbiddenAdhoc.status).toBe(403);

    const allowedAdhoc = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${priyaToken}`)
      .send({
        targetScope: 'site',
        siteId: siteNorth._id.toString(),
        maintenanceType: 'inspection',
        readings: {
          voltageBefore: 390,
          voltageAfter: 395,
          currentBefore: 16.0,
          currentAfter: 16.5,
          powerBefore: 6240,
          powerAfter: 6517.5,
        },
        conditionFound: 'good',
        durationMinutes: 20,
        notes: 'North rooftop perimeter check passed.',
      });
    expect(allowedAdhoc.status).toBe(201);
    expect(allowedAdhoc.body.data.verificationStatus).toBe('pending_verification');
    expect(allowedAdhoc.body.data.performedBy.email).toBe('priya.tech@solarops.edu');
    expect(allowedAdhoc.body.data.submittedBy.email).toBe('priya.tech@solarops.edu');
    expect(allowedAdhoc.body.data.readings.powerBefore).toBe(6240);
  });

  test('Verification Workflow: Tech submission enters awaiting_verification, reject -> needs_follow_up, approve -> completed & updates panel', async () => {
    const rohanTask = await MaintenanceTask.findOne({ taskCode: 'MT-2026-1003' });
    const panelBefore = await SolarPanel.findById(rohanTask.panelId);
    const prevMaintDate = panelBefore.lastMaintenanceAt?.toISOString();

    // 1. Tech submits record with all 6 readings
    const submitRes = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({
        taskId: rohanTask._id.toString(),
        targetScope: 'panel',
        siteId: rohanTask.siteId.toString(),
        panelId: rohanTask.panelId.toString(),
        maintenanceType: 'inspection',
        checklist: {
          surfaceCleaned: true,
          wiringInspected: true,
          mountingSecure: true,
          inverterChecked: true,
          shadingClear: true,
        },
        readings: {
          voltageBefore: 41.5,
          voltageAfter: 46.8,
          currentBefore: 8.9,
          currentAfter: 9.8,
          powerBefore: 369.35,
          powerAfter: 458.64,
        },
        conditionFound: 'good',
        resultingPanelStatus: 'active',
        durationMinutes: 35,
        notes: 'First inspection submission.',
      });
    expect(submitRes.status).toBe(201);
    const firstRecordId = submitRes.body.data._id;
    expect(submitRes.body.data.verificationStatus).toBe('pending_verification');

    // Task must be awaiting_verification, NOT completed, and panel must NOT be updated yet
    const taskAfterSubmit = await MaintenanceTask.findById(rohanTask._id);
    expect(taskAfterSubmit.status).toBe('awaiting_verification');
    const panelAfterSubmit = await SolarPanel.findById(rohanTask.panelId);
    expect(panelAfterSubmit.lastMaintenanceAt?.toISOString()).toBe(prevMaintDate);

    // Duplicate submission blocked
    const dupRes = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({
        taskId: rohanTask._id.toString(),
        targetScope: 'panel',
        siteId: rohanTask.siteId.toString(),
        panelId: rohanTask.panelId.toString(),
        conditionFound: 'good',
        resultingPanelStatus: 'active',
        durationMinutes: 10,
        notes: 'Duplicate attempt',
      });
    expect(dupRes.status).toBe(400);

    // 2. Technician cannot verify records
    const techVerify = await request(app)
      .patch(`/api/v1/records/${firstRecordId}/verify`)
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({ decision: 'verified' });
    expect(techVerify.status).toBe(403);

    // 3. Admin rejects without notes fails (400), with notes moves task to needs_follow_up
    const badReject = await request(app)
      .patch(`/api/v1/records/${firstRecordId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'rejected', verificationNotes: '' });
    expect(badReject.status).toBe(400);

    const rejectRes = await request(app)
      .patch(`/api/v1/records/${firstRecordId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'rejected', verificationNotes: 'Please re-verify MC4 torque.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.verificationStatus).toBe('rejected');

    const taskAfterReject = await MaintenanceTask.findById(rohanTask._id);
    expect(taskAfterReject.status).toBe('needs_follow_up');

    // 4. Tech submits rework record -> awaiting_verification -> Admin approves -> completed & panel active
    const reworkRes = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({
        taskId: rohanTask._id.toString(),
        targetScope: 'panel',
        siteId: rohanTask.siteId.toString(),
        panelId: rohanTask.panelId.toString(),
        maintenanceType: 'inspection',
        readings: {
          voltageBefore: 44.0,
          voltageAfter: 47.2,
          currentBefore: 9.2,
          currentAfter: 10.0,
          powerBefore: 404.8,
          powerAfter: 472.0,
        },
        conditionFound: 'good',
        resultingPanelStatus: 'active',
        durationMinutes: 20,
        notes: 'Torque re-checked and sealed.',
      });
    expect(reworkRes.status).toBe(201);

    const approveRes = await request(app)
      .patch(`/api/v1/records/${reworkRes.body.data._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'verified', verificationNotes: 'Approved after rework.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.verificationStatus).toBe('verified');

    const finalTask = await MaintenanceTask.findById(rohanTask._id);
    expect(finalTask.status).toBe('completed');
    const finalPanel = await SolarPanel.findById(rohanTask.panelId);
    expect(finalPanel.status).toBe('active');
    expect(finalPanel.lastMaintenanceAt?.toISOString()).not.toBe(prevMaintDate);
  });

  test('Site-Level Isolation & Admin-Created Record Attribution', async () => {
    const siteTask = await MaintenanceTask.findOne({ taskCode: 'MT-2026-1004' });
    const siteRecord = await MaintenanceRecord.findOne({ taskId: siteTask._id });
    const faultyPanelBefore = await SolarPanel.findOne({ panelCode: 'SP-SL-001' });

    // Approving a site-level record with followUpRequired=true moves task to needs_follow_up and leaves panels untouched
    const verifySiteRes = await request(app)
      .patch(`/api/v1/records/${siteRecord._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'verified', verificationNotes: 'Confirmed Tracker Bay 1 needs follow-up.' });
    expect(verifySiteRes.status).toBe(200);

    const siteTaskAfter = await MaintenanceTask.findById(siteTask._id);
    expect(siteTaskAfter.status).toBe('needs_follow_up');

    const faultyPanelAfter = await SolarPanel.findOne({ panelCode: 'SP-SL-001' });
    expect(faultyPanelAfter.status).toBe('faulty');
    expect(faultyPanelAfter.lastMaintenanceAt?.toISOString()).toBe(
      faultyPanelBefore.lastMaintenanceAt?.toISOString()
    );

    // Admin creates pre-verified ad-hoc record on behalf of Rohan
    const rohan = await User.findOne({ email: 'rohan.tech@solarops.edu' });
    const adminRec = await request(app)
      .post('/api/v1/records')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        targetScope: 'panel',
        siteId: faultyPanelAfter.siteId.toString(),
        panelId: faultyPanelAfter._id.toString(),
        performedBy: rohan._id.toString(),
        maintenanceType: 'corrective',
        conditionFound: 'good',
        resultingPanelStatus: 'active',
        durationMinutes: 50,
        notes: 'Admin logged verified diode replacement performed by Rohan.',
      });
    expect(adminRec.status).toBe(201);
    expect(adminRec.body.data.verificationStatus).toBe('verified');
    expect(adminRec.body.data.performedBy.email).toBe('rohan.tech@solarops.edu');
    expect(adminRec.body.data.submittedBy.email).toBe('admin@solarops.edu');
    expect(adminRec.body.data.verifiedBy.email).toBe('admin@solarops.edu');
  });

  test('CSV export includes 6 electrical readings and verification status for Admin', async () => {
    const techExport = await request(app)
      .get('/api/v1/records/export')
      .set('Authorization', `Bearer ${priyaToken}`);
    expect(techExport.status).toBe(403);

    const adminExport = await request(app)
      .get('/api/v1/records/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminExport.status).toBe(200);
    expect(adminExport.headers['content-type']).toContain('text/csv');
    expect(adminExport.text).toContain('Current Before (A)');
    expect(adminExport.text).toContain('Power Before (W)');
    expect(adminExport.text).toContain('Verification Status');
  });

  test('Deactivated user token is rejected immediately', async () => {
    const priya = await User.findOne({ email: 'priya.tech@solarops.edu' });
    await request(app)
      .delete(`/api/v1/users/${priya._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const res = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${priyaToken}`);
    expect(res.status).toBe(401);
  });
});
