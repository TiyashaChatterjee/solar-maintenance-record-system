const express = require('express');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const siteRoutes = require('./siteRoutes');
const panelRoutes = require('./panelRoutes');
const scheduleRoutes = require('./scheduleRoutes');
const taskRoutes = require('./taskRoutes');
const recordRoutes = require('./recordRoutes');
const dashboardRoutes = require('./dashboardRoutes');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/sites', siteRoutes);
router.use('/panels', panelRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/tasks', taskRoutes);
router.use('/records', recordRoutes);
router.use('/', dashboardRoutes);

module.exports = router;
