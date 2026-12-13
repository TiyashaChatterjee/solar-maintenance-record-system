const ApiError = require('../utils/ApiError');

/**
 * Enforces role-based access control on protected endpoints.
 * @param  {...string} allowedRoles
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'Forbidden: insufficient role permissions.'));
    }
    return next();
  };
}

module.exports = { authorize };
