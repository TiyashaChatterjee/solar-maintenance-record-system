const asyncHandler = require('../utils/asyncHandler');
const taskService = require('../services/taskService');

const listTasks = asyncHandler(async (req, res) => {
  const result = await taskService.listTasks(req.user, req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user._id);
  res.status(201).json({ success: true, data: task });
});

const createFollowUpTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.createFollowUpTasksFromRecord(req.body, req.user._id);
  res.status(201).json({ success: true, data: tasks });
});

const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user);
  res.json({ success: true, data: task });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.body, req.user._id);
  res.json({ success: true, data: task });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await taskService.transitionTaskStatus(req.params.id, req.body, req.user);
  res.json({ success: true, data: task });
});

module.exports = {
  listTasks,
  createTask,
  createFollowUpTasks,
  getTask,
  updateTask,
  updateTaskStatus,
};
