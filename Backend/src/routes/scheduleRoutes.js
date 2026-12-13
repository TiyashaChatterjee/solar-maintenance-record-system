const express = require('express');
const scheduleController = require('../controllers/scheduleController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { createScheduleSchema, updateScheduleSchema } = require('../validators/scheduleValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin', 'technician'), scheduleController.listSchedules);
router.post('/', authorize('admin'), validateBody(createScheduleSchema), scheduleController.createSchedule);
router.post('/generate-due', authorize('admin'), scheduleController.generateDue);
router.post('/:id/generate-task', authorize('admin'), scheduleController.generateSingle);
router.patch('/:id', authorize('admin'), validateBody(updateScheduleSchema), scheduleController.updateSchedule);

module.exports = router;
