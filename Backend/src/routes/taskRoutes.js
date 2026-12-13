const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const {
  createTaskSchema,
  createFollowUpFromRecordSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} = require('../validators/taskValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin', 'technician'), taskController.listTasks);
router.post('/', authorize('admin'), validateBody(createTaskSchema), taskController.createTask);
router.post(
  '/from-record',
  authorize('admin'),
  validateBody(createFollowUpFromRecordSchema),
  taskController.createFollowUpTasks
);
router.get('/:id', authorize('admin', 'technician'), taskController.getTask);
router.patch('/:id', authorize('admin'), validateBody(updateTaskSchema), taskController.updateTask);
router.patch(
  '/:id/status',
  authorize('admin', 'technician'),
  validateBody(updateTaskStatusSchema),
  taskController.updateTaskStatus
);

module.exports = router;
