const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { logActivity } = require('./auditService');

function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), type: 'refresh', jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function constantTimeMatch(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function sanitizeUser(userDoc) {
  return {
    id: userDoc._id,
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
    phone: userDoc.phone,
    specialization: userDoc.specialization,
    assignedSiteIds: userDoc.assignedSiteIds || [],
    isActive: userDoc.isActive,
    createdAt: userDoc.createdAt,
  };
}

/**
 * One-time bootstrap for the very first Admin account.
 * Permanently blocked once any Admin exists in the database.
 */
async function bootstrapAdmin({ name, email, password, bootstrapSecret, phone }) {
  if (!constantTimeMatch(bootstrapSecret, env.bootstrapSecret)) {
    throw new ApiError(403, 'Invalid bootstrap secret.');
  }

  const existingAdminCount = await User.countDocuments({ role: 'admin' });
  if (existingAdminCount > 1) {
    throw new ApiError(403, 'Admin bootstrap is disabled because an Admin account already exists.');
  }


  const normalizedEmail = email.toLowerCase();
  const emailInUse = await User.findOne({ email: normalizedEmail });
  if (emailInUse) {
    throw new ApiError(409, 'A user with this email already exists.');
  }

  const passwordHash = await User.hashPassword(password);
  const admin = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
    phone: phone || '',
    specialization: 'System Administration',
    assignedSiteIds: [],
  });

  await logActivity({
    actorId: admin._id,
    action: 'ADMIN_BOOTSTRAPPED',
    entityType: 'User',
    entityId: admin._id,
    summary: `Bootstrapped initial Admin account (${admin.email})`,
  });

  return sanitizeUser(admin);
}

async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

async function refreshSession(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token missing.');
  }

  let payload;
  try {
    payload = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw new ApiError(401, 'Session is no longer valid.');
  }

  if (user.refreshTokenHash !== hashToken(refreshToken)) {
    // Possible refresh token reuse — revoke active session immediately
    user.refreshTokenHash = null;
    await user.save();
    throw new ApiError(401, 'Refresh token mismatch. Session revoked.');
  }

  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(newRefreshToken);
  await user.save();

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: sanitizeUser(user),
  };
}

async function logout(userId) {
  await User.findByIdAndUpdate(userId, { refreshTokenHash: null });
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.refreshTokenHash = null;
  await user.save();
}

module.exports = {
  bootstrapAdmin,
  login,
  refreshSession,
  logout,
  changePassword,
  sanitizeUser,
};
