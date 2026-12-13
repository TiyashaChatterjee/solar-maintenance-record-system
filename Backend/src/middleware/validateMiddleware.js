const ApiError = require('../utils/ApiError');

/**
 * Validates req.body against a Zod schema and replaces req.body with parsed data.
 */
function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const formatted = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', formatted));
    }
    req.body = result.data;
    return next();
  };
}

module.exports = { validateBody };
