const express = require('express');
const recordController = require('../controllers/recordController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { createRecordSchema, verifyRecordSchema } = require('../validators/recordValidator');

const router = express.Router();

router.use(authenticate);

router.get('/export', authorize('admin'), recordController.exportRecordsCsv);
router.get('/', authorize('admin', 'technician'), recordController.listRecords);
router.post(
  '/',
  authorize('admin', 'technician'),
  validateBody(createRecordSchema),
  recordController.createRecord
);
router.get('/:id', authorize('admin', 'technician'), recordController.getRecord);
router.patch(
  '/:id/verify',
  authorize('admin'),
  validateBody(verifyRecordSchema),
  recordController.verifyRecord
);

module.exports = router;
