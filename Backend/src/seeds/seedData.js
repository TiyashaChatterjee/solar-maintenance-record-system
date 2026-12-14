const User = require('../models/User');
const Site = require('../models/Site');
const SolarPanel = require('../models/SolarPanel');
const MaintenanceSchedule = require('../models/MaintenanceSchedule');
const MaintenanceTask = require('../models/MaintenanceTask');
const MaintenanceRecord = require('../models/MaintenanceRecord');
const AuditLog = require('../models/AuditLog');
const { connectDB, disconnectDB } = require('../config/db');
const { addDays } = require('../utils/codeGenerator');
const { normalizeUtcDate } = require('../utils/taskTransitions');

async function seedDatabase({ silent = false, onlyIfEmpty = false } = {}) {
  if (onlyIfEmpty) {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) return;
  } else {
    await Promise.all([
      AuditLog.deleteMany({}),
      MaintenanceRecord.deleteMany({}),
      MaintenanceTask.deleteMany({}),
      MaintenanceSchedule.deleteMany({}),
      SolarPanel.deleteMany({}),
      Site.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const [adminHash, techHash] = await Promise.all([
    User.hashPassword('Admin@123'),
    User.hashPassword('Tech@123'),
  ]);

  const admin = await User.create({
    name: 'Dr. Tiyasha Chatterjee',
    email: 'admin@solarops.edu',
    passwordHash: adminHash,
    role: 'admin',
    phone: '+91-9876543210',
    specialization: 'Plant Operations & Supervisor',
    assignedSiteIds: [],
  });

  const [siteNorth, siteSouth] = await Site.create([
    {
      name: 'Engineering Block Rooftop',
      location: 'Academic Campus — North Wing',
      description: '40 kW grid-tied monocrystalline rooftop installation.',
      createdBy: admin._id,
    },
    {
      name: 'Solar Research Ground Array',
      location: 'Energy Lab — South Field',
      description: 'Dual-axis tracking & fixed-tilt research testbed.',
      createdBy: admin._id,
    },
  ]);

  const [tech1, tech2] = await User.create([
    {
      name: 'Rohan Verma',
      email: 'rohan.tech@solarops.edu',
      passwordHash: techHash,
      role: 'technician',
      phone: '+91-9811122233',
      specialization: 'PV Array & Inverter Diagnostics',
      assignedSiteIds: [siteNorth._id, siteSouth._id],
    },
    {
      name: 'Priya Nair',
      email: 'priya.tech@solarops.edu',
      passwordHash: techHash,
      role: 'technician',
      phone: '+91-9822233344',
      specialization: 'Preventive Cleaning & Thermal Inspection',
      assignedSiteIds: [siteNorth._id],
    },
  ]);

  const now = new Date();
  const panels = await SolarPanel.create([
    {
      serialNumber: 'SN-2025-ENG-001',
      panelCode: 'SP-NB-001',
      siteId: siteNorth._id,
      zoneLabel: 'Row A',
      manufacturer: 'Waaree Energies',
      model: 'Bi-Facial Mono PERC 540W',
      ratedWattage: 540,
      installedAt: addDays(now, -220),
      warrantyUntil: addDays(now, 3400),
      status: 'active',
      lastMaintenanceAt: addDays(now, -40),
      notes: 'Baseline reference panel for Block A string 1.',
    },
    {
      serialNumber: 'SN-2025-ENG-002',
      panelCode: 'SP-NB-002',
      siteId: siteNorth._id,
      zoneLabel: 'Row A',
      manufacturer: 'Waaree Energies',
      model: 'Bi-Facial Mono PERC 540W',
      ratedWattage: 540,
      installedAt: addDays(now, -220),
      warrantyUntil: addDays(now, 3400),
      status: 'needs_maintenance',
      lastMaintenanceAt: addDays(now, -105),
      notes: 'Dust accumulation reported after campus construction.',
    },
    {
      serialNumber: 'SN-2025-ENG-003',
      panelCode: 'SP-NB-003',
      siteId: siteNorth._id,
      zoneLabel: 'Row B',
      manufacturer: 'Tata Power Solar',
      model: 'TP-450M',
      ratedWattage: 450,
      installedAt: addDays(now, -180),
      warrantyUntil: addDays(now, 3200),
      status: 'under_maintenance',
      lastMaintenanceAt: addDays(now, -65),
      notes: 'Scheduled MC4 connector inspection.',
    },
    {
      serialNumber: 'SN-2025-LAB-001',
      panelCode: 'SP-SL-001',
      siteId: siteSouth._id,
      zoneLabel: 'Tracker Bay 1',
      manufacturer: 'Vikram Solar',
      model: 'Eldora Prime 500W',
      ratedWattage: 500,
      installedAt: addDays(now, -150),
      warrantyUntil: addDays(now, 3500),
      status: 'faulty',
      lastMaintenanceAt: addDays(now, -75),
      notes: 'Output voltage dropped 18% during peak irradiance test.',
    },
    {
      serialNumber: 'SN-2025-LAB-002',
      panelCode: 'SP-SL-002',
      siteId: siteSouth._id,
      zoneLabel: 'Tracker Bay 2',
      manufacturer: 'Vikram Solar',
      model: 'Eldora Prime 500W',
      ratedWattage: 500,
      installedAt: addDays(now, -150),
      warrantyUntil: addDays(now, 3500),
      status: 'active',
      lastMaintenanceAt: addDays(now, -18),
      notes: 'Operating within optimal thermal range.',
    },
  ]);

  const [siteSched, panelFanoutSched] = await MaintenanceSchedule.create([
    {
      scheduleCode: 'MS-2026-0001',
      title: 'North Rooftop Perimeter & Inverter Shelter Check',
      targetScope: 'site',
      generationMode: 'site_task',
      siteId: siteNorth._id,
      panelId: null,
      taskType: 'inspection',
      priority: 'medium',
      frequencyDays: 30,
      defaultAssigneeId: tech2._id,
      nextRunDate: normalizeUtcDate(addDays(now, -1)),
      instructions: 'Inspect combiner box seals, earthing pit, and roof shading.',
      createdBy: admin._id,
    },
    {
      scheduleCode: 'MS-2026-0002',
      title: 'South Field Quarterly Panel Wash',
      targetScope: 'site',
      generationMode: 'per_panel_tasks',
      siteId: siteSouth._id,
      panelId: null,
      taskType: 'cleaning',
      priority: 'medium',
      frequencyDays: 90,
      defaultAssigneeId: tech1._id,
      nextRunDate: normalizeUtcDate(addDays(now, 10)),
      instructions: 'Deionized wash and torque check for each active panel.',
      createdBy: admin._id,
    },
  ]);

  const [tCompleted, tOverdue, tInProgress, tAwaitingVerify] = await MaintenanceTask.create([
    {
      taskCode: 'MT-2026-1001',
      targetScope: 'panel',
      siteId: siteNorth._id,
      panelId: panels[0]._id,
      assignedTo: tech1._id,
      createdBy: admin._id,
      taskType: 'preventive',
      priority: 'medium',
      status: 'completed',
      scheduledDate: addDays(now, -42),
      dueDate: addDays(now, -38),
      startedAt: addDays(now, -40),
      completedAt: addDays(now, -39),
      instructions: 'Routine quarterly preventive inspection and surface wash.',
    },
    {
      taskCode: 'MT-2026-1002',
      targetScope: 'panel',
      siteId: siteNorth._id,
      panelId: panels[1]._id,
      assignedTo: tech2._id,
      createdBy: admin._id,
      taskType: 'cleaning',
      priority: 'high',
      status: 'pending',
      scheduledDate: addDays(now, -10),
      dueDate: addDays(now, -3),
      instructions: 'Remove heavy dust layer and verify open-circuit voltage recovery.',
    },
    {
      taskCode: 'MT-2026-1003',
      targetScope: 'panel',
      siteId: siteNorth._id,
      panelId: panels[2]._id,
      assignedTo: tech1._id,
      createdBy: admin._id,
      taskType: 'inspection',
      priority: 'high',
      status: 'in_progress',
      scheduledDate: addDays(now, -2),
      dueDate: addDays(now, 1),
      startedAt: addDays(now, -1),
      instructions: 'Inspect junction box seals and tighten Row B torque bolts.',
    },
    {
      taskCode: 'MT-2026-1004',
      targetScope: 'site',
      siteId: siteSouth._id,
      panelId: null,
      assignedTo: tech1._id,
      createdBy: admin._id,
      taskType: 'inspection',
      priority: 'critical',
      status: 'awaiting_verification',
      scheduledDate: addDays(now, -2),
      dueDate: addDays(now, 2),
      startedAt: addDays(now, -1),
      instructions: 'Site-wide inverter & string diagnostic for South Field.',
    },
  ]);

  await MaintenanceRecord.create([
    {
      taskId: tCompleted._id,
      targetScope: 'panel',
      siteId: siteNorth._id,
      panelId: panels[0]._id,
      performedBy: tech1._id,
      submittedBy: tech1._id,
      maintenanceType: 'preventive',
      checklist: {
        surfaceCleaned: true,
        wiringInspected: true,
        mountingSecure: true,
        inverterChecked: true,
        shadingClear: true,
      },
      readings: {
        voltageBefore: 44.2,
        voltageAfter: 48.6,
        currentBefore: 9.8,
        currentAfter: 10.9,
        powerBefore: 433.2,
        powerAfter: 529.7,
      },
      conditionFound: 'good',
      followUpRequired: false,
      resultingPanelStatus: 'active',
      partsReplaced: [{ partName: 'MC4 Weather Seal', quantity: 2, cost: 120 }],
      durationMinutes: 45,
      notes: 'Cleaned glass surface with deionized water; inverter MPPT tracking normal.',
      verificationStatus: 'verified',
      verifiedBy: admin._id,
      verifiedAt: addDays(now, -39),
      verificationNotes: 'Verified post-service wattage recovery.',
      performedAt: addDays(now, -40),
    },
    {
      taskId: tAwaitingVerify._id,
      targetScope: 'site',
      siteId: siteSouth._id,
      panelId: null,
      performedBy: tech1._id,
      submittedBy: tech1._id,
      maintenanceType: 'inspection',
      checklist: {
        surfaceCleaned: false,
        wiringInspected: true,
        mountingSecure: true,
        inverterChecked: true,
        shadingClear: true,
      },
      readings: {
        voltageBefore: 410.0,
        voltageAfter: 412.5,
        currentBefore: 18.2,
        currentAfter: 18.4,
        powerBefore: 7462,
        powerAfter: 7590,
      },
      conditionFound: 'minor_wear',
      followUpRequired: true,
      resultingPanelStatus: null,
      partsReplaced: [],
      durationMinutes: 35,
      notes: 'Array string combiner ok; Tracker Bay 1 (SP-SL-001) needs diode follow-up.',
      verificationStatus: 'pending_verification',
      performedAt: addDays(now, -1),
    },
  ]);

  await AuditLog.create([
    {
      actorId: admin._id,
      action: 'SITE_CREATED',
      entityType: 'Site',
      entityId: siteNorth._id,
      summary: `Seeded solar site "${siteNorth.name}"`,
    },
    {
      actorId: admin._id,
      action: 'SCHEDULE_CREATED',
      entityType: 'MaintenanceSchedule',
      entityId: siteSched._id,
      summary: `Seeded schedule ${siteSched.scheduleCode} and ${panelFanoutSched.scheduleCode}`,
    },
    {
      actorId: tech1._id,
      action: 'RECORD_CREATED',
      entityType: 'MaintenanceRecord',
      entityId: tAwaitingVerify._id,
      summary: `Submitted site inspection record for ${siteSouth.name} (pending_verification)`,
    },
  ]);

  if (!silent) {
    console.log('Seed completed! Demo accounts:');
    console.log('  Admin:      admin@solarops.edu / Admin@123');
    console.log('  Technician: rohan.tech@solarops.edu / Tech@123 (Both Sites)');
    console.log('  Technician: priya.tech@solarops.edu / Tech@123 (North Site Only)');
  }
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase({ silent: false, onlyIfEmpty: false }))
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
