const User = require('../models/User');
const Site = require('../models/Site');
const MaintenanceTask = require('../models/MaintenanceTask');
const ApiError = require('../utils/ApiError');
const { sanitizeUser } = require('./authService');
const { logActivity } = require('./auditService');

const OPEN_TASK_STATUSES = [
  'pending',
  'in_progress',
  'blocked',
  'awaiting_verification',
  'needs_follow_up',
];

async function validateAssignedSites(siteIds) {
  if (!siteIds || siteIds.length === 0) return [];
  const uniqueIds = [...new Set(siteIds.map((id) => id.toString()))];
  const activeSites = await Site.find({ _id: { $in: uniqueIds }, isArchived: false })
    .select('_id')
    .lean();
  if (activeSites.length !== uniqueIds.length) {
    throw new ApiError(400, 'One or more assignedSiteIds refer to missing or archived sites.');
  }
  return uniqueIds;
}

async function listUsers({ role, isActive, search }) {
  const query = {};
  if (role) query.role = role;
  if (typeof isActive !== 'undefined' && isActive !== '') {
    query.isActive = isActive === 'true' || isActive === true;
  }
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { specialization: { $regex: search, $options: 'i' } },
    ];
  }

  const users = await User.find(query)
    .populate('assignedSiteIds', 'name location')
    .sort({ createdAt: -1 })
    .lean();

  const activeTaskCounts = await MaintenanceTask.aggregate([
    { $match: { status: { $in: OPEN_TASK_STATUSES } } },
    { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(activeTaskCounts.map((row) => [row._id.toString(), row.count]));

  return users.map((u) => ({
    ...sanitizeUser(u),
    activeTaskCount: countMap.get(u._id.toString()) || 0,
  }));
}

/**
 * Creates a Technician account only. Admin creation is restricted exclusively to bootstrapAdmin.
 */
async function createUser(payload, actorId) {
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'A user with this email already exists.');
  }

  const assignedSiteIds = await validateAssignedSites(payload.assignedSiteIds);
  const passwordHash = await User.hashPassword(payload.password);

  const created = await User.create({
    name: payload.name,
    email: payload.email.toLowerCase(),
    passwordHash,
    role: 'technician',
    phone: payload.phone || '',
    specialization: payload.specialization || 'General Solar Maintenance',
    assignedSiteIds,
  });

  await logActivity({
    actorId,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: created._id,
    summary: `Created technician account for ${created.name} (${created.email})`,
  });

  const populated = await User.findById(created._id).populate('assignedSiteIds', 'name location').lean();
  return sanitizeUser(populated);
}

async function getUserById(id) {
  const user = await User.findById(id).populate('assignedSiteIds', 'name location').lean();
  if (!user) throw new ApiError(404, 'User not found.');
  const activeTaskCount = await MaintenanceTask.countDocuments({
    assignedTo: id,
    status: { $in: OPEN_TASK_STATUSES },
  });
  return { ...sanitizeUser(user), activeTaskCount };
}

async function updateUser(id, payload, actorId) {
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, 'User not found.');

  if (id === actorId.toString() && payload.isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own active admin account.');
  }

  if (payload.name !== undefined) user.name = payload.name;
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.specialization !== undefined) user.specialization = payload.specialization;
  if (payload.assignedSiteIds !== undefined) {
    user.assignedSiteIds = await validateAssignedSites(payload.assignedSiteIds);
  }
  if (payload.isActive !== undefined) {
    user.isActive = payload.isActive;
    if (payload.isActive === false) {
      user.refreshTokenHash = null;
    }
  }

  await user.save();

  await logActivity({
    actorId,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: user._id,
    summary: `Updated account ${user.name} (active: ${user.isActive})`,
  });

  const populated = await User.findById(user._id).populate('assignedSiteIds', 'name location').lean();
  return sanitizeUser(populated);
}

async function deactivateUser(id, actorId) {
  return updateUser(id, { isActive: false }, actorId);
}

module.exports = {
  listUsers,
  createUser,
  getUserById,
  updateUser,
  deactivateUser,
};
