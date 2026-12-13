const asyncHandler = require('../utils/asyncHandler');
const scheduleService = require('../services/scheduleService');

const listSchedules = asyncHandler(async (req, res) => {
  const schedules = await scheduleService.listSchedules(req.query);
  res.json({ success: true, data: schedules });
});

const createSchedule = asyncHandler(async (req, res) => {
  const schedule = await scheduleService.createSchedule(req.body, req.user._id);
  res.status(201).json({ success: true, data: schedule });
});

const updateSchedule = asyncHandler(async (req, res) => {
  const schedule = await scheduleService.updateSchedule(req.params.id, req.body, req.user._id);
  res.json({ success: true, data: schedule });
});

const generateDue = asyncHandler(async (req, res) => {
  const summary = await scheduleService.generateDueSchedules(req.user._id);
  res.json({ success: true, data: summary });
});

const generateSingle = asyncHandler(async (req, res) => {
  const summary = await scheduleService.generateTasksForSchedule(req.params.id, req.user._id);
  res.json({ success: true, data: summary });
});

module.exports = {
  listSchedules,
  createSchedule,
  updateSchedule,
  generateDue,
  generateSingle,
};
