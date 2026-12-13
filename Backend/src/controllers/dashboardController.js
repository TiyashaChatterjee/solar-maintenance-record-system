const asyncHandler = require('../utils/asyncHandler');
const dashboardService = require('../services/dashboardService');
const auditService = require('../services/auditService');

const adminDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getAdminDashboard();
  res.json({ success: true, data });
});

const technicianDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getTechnicianDashboard(req.user._id);
  res.json({ success: true, data });
});

const listAuditLogs = asyncHandler(async (req, res) => {
  const result = await auditService.listAuditLogs(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

module.exports = {
  adminDashboard,
  technicianDashboard,
  listAuditLogs,
};
