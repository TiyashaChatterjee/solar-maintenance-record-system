const express = require('express');
const panelController = require('../controllers/panelController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { createPanelSchema, updatePanelSchema } = require('../validators/panelValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin', 'technician'), panelController.listPanels);
router.post('/', authorize('admin'), validateBody(createPanelSchema), panelController.createPanel);
router.get('/:id', authorize('admin', 'technician'), panelController.getPanel);
router.patch('/:id', authorize('admin'), validateBody(updatePanelSchema), panelController.updatePanel);
router.delete('/:id', authorize('admin'), panelController.archivePanel);

module.exports = router;
