const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Protects cookie-authenticated endpoints (/auth/refresh, /auth/logout) against CSRF:
 * 1. Requires the custom X-Requested-With: XMLHttpRequest header (triggers CORS preflight).
 * 2. Validates Origin / Referer against CLIENT_URL whenever supplied by a browser.
 */
function csrfGuard(req, res, next) {
  const xRequestedWith = req.headers['x-requested-with'];
  if (xRequestedWith !== 'XMLHttpRequest') {
    return next(new ApiError(403, 'CSRF protection: missing required X-Requested-With header.'));
  }

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const allowedOrigin = new URL(env.clientUrl).origin;

  if (origin) {
    try {
      if (new URL(origin).origin !== allowedOrigin) {
        return next(new ApiError(403, 'CSRF protection: origin not allowed.'));
      }
    } catch {
      return next(new ApiError(403, 'CSRF protection: invalid origin header.'));
    }
  } else if (referer) {
    try {
      if (new URL(referer).origin !== allowedOrigin) {
        return next(new ApiError(403, 'CSRF protection: referer origin not allowed.'));
      }
    } catch {
      return next(new ApiError(403, 'CSRF protection: invalid referer header.'));
    }
  }

  return next();
}

module.exports = { csrfGuard };
