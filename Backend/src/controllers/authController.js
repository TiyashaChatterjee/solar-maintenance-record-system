const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');

const REFRESH_COOKIE_NAME = 'solar_refresh_token';

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  };
}

function getClearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'none',
    secure: env.nodeEnv === 'production',
    path: '/api/v1/auth',
  };
}

const bootstrapAdmin = asyncHandler(async (req, res) => {
  const user = await authService.bootstrapAdmin(req.body);
  res.status(201).json({
    success: true,
    message: 'Initial Admin account bootstrapped successfully.',
    data: user,
  });
});

const login = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await authService.login(req.body);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());
  res.json({
    success: true,
    data: { accessToken, user },
  });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  const { accessToken, refreshToken, user } = await authService.refreshSession(token);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());
  res.json({
    success: true,
    data: { accessToken, user },
  });
});

const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    await authService.logout(req.user._id);
  }
  res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
  res.json({ success: true, message: 'Logged out successfully.' });
});

const me = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: authService.sanitizeUser(req.user),
  });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user._id, req.body);
  res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
  res.json({
    success: true,
    message: 'Password updated successfully. Please log in again.',
  });
});

module.exports = {
  bootstrapAdmin,
  login,
  refresh,
  logout,
  me,
  changePassword,
};
