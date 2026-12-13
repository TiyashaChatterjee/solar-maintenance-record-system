const crypto = require('crypto');

/**
 * Generates human-readable unique codes such as MT-2026-4F9A2B.
 */
function generateCode(prefix) {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

/**
 * Adds a number of days to a given Date and returns a new Date instance.
 */
function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + Number(days || 0));
  return d;
}

module.exports = {
  generateCode,
  addDays,
};
