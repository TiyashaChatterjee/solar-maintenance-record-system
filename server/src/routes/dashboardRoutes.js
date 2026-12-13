const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard/admin', authorize('admin'), dashboardController.adminDashboard);
router.get('/dashboard/technician', authorize('technician'), dashboardController.technicianDashboard);
router.get('/audit-logs', authorize('admin'), dashboardController.listAuditLogs);

module.exports = router;
