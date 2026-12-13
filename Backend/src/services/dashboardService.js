const SolarPanel = require('../models/SolarPanel');
const MaintenanceTask = require('../models/MaintenanceTask');
const MaintenanceRecord = require('../models/MaintenanceRecord');
const MaintenanceSchedule = require('../models/MaintenanceSchedule');
const Site = require('../models/Site');
const User = require('../models/User');
const { OPEN_TASK_STATUSES } = require('../utils/taskTransitions');

async function getAdminDashboard() {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextWeek = new Date(now);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const [
    totalSites,
    totalTechnicians,
    panelStatusAgg,
    taskStatusAgg,
    overdueTasksCount,
    dueThisWeekCount,
    dueSchedulesCount,
    pendingVerificationCount,
    completedThisMonthCount,
    monthlyTrendAgg,
    recentRecords,
    urgentTasks,
  ] = await Promise.all([
    Site.countDocuments({ isArchived: false }),
    User.countDocuments({ role: 'technician', isActive: true }),
    SolarPanel.aggregate([
      { $match: { isArchived: false } },
      { $group: { _id: '$status', count: { $sum: 1 }, totalWatts: { $sum: '$ratedWattage' } } },
    ]),
    MaintenanceTask.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    MaintenanceTask.countDocuments({
      status: { $in: OPEN_TASK_STATUSES },
      dueDate: { $lt: now },
    }),
    MaintenanceTask.countDocuments({
      status: { $in: ['pending', 'in_progress', 'needs_follow_up'] },
      dueDate: { $gte: now, $lte: nextWeek },
    }),
    MaintenanceSchedule.countDocuments({ isActive: true, nextRunDate: { $lte: now } }),
    MaintenanceRecord.countDocuments({ verificationStatus: 'pending_verification' }),
    MaintenanceRecord.countDocuments({
      verificationStatus: 'verified',
      performedAt: { $gte: startOfMonth },
    }),
    MaintenanceRecord.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$performedAt' },
            month: { $month: '$performedAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': -1, '_id.month': -1 } },
      { $limit: 6 },
    ]),
    MaintenanceRecord.find()
      .populate('siteId', 'name')
      .populate('panelId', 'panelCode')
      .populate('performedBy', 'name')
      .sort({ performedAt: -1 })
      .limit(5)
      .lean(),
    MaintenanceTask.find({ status: { $in: OPEN_TASK_STATUSES } })
      .populate('siteId', 'name')
      .populate('panelId', 'panelCode')
      .populate('assignedTo', 'name')
      .sort({ dueDate: 1 })
      .limit(5)
      .lean(),
  ]);

  const panelStatusBreakdown = {
    active: 0,
    needs_maintenance: 0,
    under_maintenance: 0,
    faulty: 0,
    decommissioned: 0,
  };
  let totalPanels = 0;
  let totalCapacityWatts = 0;
  for (const row of panelStatusAgg) {
    panelStatusBreakdown[row._id] = row.count;
    totalPanels += row.count;
    totalCapacityWatts += row.totalWatts || 0;
  }

  const taskStatusBreakdown = {
    pending: 0,
    in_progress: 0,
    blocked: 0,
    awaiting_verification: 0,
    completed: 0,
    needs_follow_up: 0,
    cancelled: 0,
  };
  for (const row of taskStatusAgg) {
    taskStatusBreakdown[row._id] = row.count;
  }

  return {
    kpis: {
      totalSites,
      totalTechnicians,
      totalPanels,
      totalCapacityKw: Number((totalCapacityWatts / 1000).toFixed(2)),
      overdueTasksCount,
      dueThisWeekCount,
      dueSchedulesCount,
      pendingVerificationCount,
      completedThisMonthCount,
    },
    panelStatusBreakdown,
    taskStatusBreakdown,
    monthlyTrend: monthlyTrendAgg.reverse().map((m) => ({
      label: `${m._id.year}-${String(m._id.month).padStart(2, '0')}`,
      count: m.count,
    })),
    recentRecords,
    urgentTasks: urgentTasks.map((t) => ({
      ...t,
      isOverdue: new Date(t.dueDate) < now,
    })),
  };
}

async function getTechnicianDashboard(technicianId) {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    pendingCount,
    inProgressCount,
    needsFollowUpCount,
    awaitingVerificationCount,
    overdueCount,
    dueTodayCount,
    completedThisMonthCount,
    assignedQueue,
    recentRecords,
  ] = await Promise.all([
    MaintenanceTask.countDocuments({ assignedTo: technicianId, status: 'pending' }),
    MaintenanceTask.countDocuments({ assignedTo: technicianId, status: 'in_progress' }),
    MaintenanceTask.countDocuments({ assignedTo: technicianId, status: 'needs_follow_up' }),
    MaintenanceTask.countDocuments({ assignedTo: technicianId, status: 'awaiting_verification' }),
    MaintenanceTask.countDocuments({
      assignedTo: technicianId,
      status: { $in: OPEN_TASK_STATUSES },
      dueDate: { $lt: now },
    }),
    MaintenanceTask.countDocuments({
      assignedTo: technicianId,
      status: { $in: ['pending', 'in_progress', 'needs_follow_up'] },
      dueDate: { $gte: startOfDay, $lte: endOfDay },
    }),
    MaintenanceRecord.countDocuments({
      performedBy: technicianId,
      performedAt: { $gte: startOfMonth },
    }),
    MaintenanceTask.find({
      assignedTo: technicianId,
      status: { $in: OPEN_TASK_STATUSES },
    })
      .populate('siteId', 'name location')
      .populate('panelId', 'panelCode serialNumber zoneLabel')
      .sort({ dueDate: 1 })
      .limit(8)
      .lean(),
    MaintenanceRecord.find({
      $or: [{ performedBy: technicianId }, { submittedBy: technicianId }],
    })
      .populate('siteId', 'name')
      .populate('panelId', 'panelCode serialNumber')
      .sort({ performedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    kpis: {
      pendingCount,
      inProgressCount,
      needsFollowUpCount,
      awaitingVerificationCount,
      overdueCount,
      dueTodayCount,
      completedThisMonthCount,
    },
    assignedQueue: assignedQueue.map((t) => ({
      ...t,
      isOverdue: new Date(t.dueDate) < now,
    })),
    recentRecords,
  };
}

module.exports = {
  getAdminDashboard,
  getTechnicianDashboard,
};
