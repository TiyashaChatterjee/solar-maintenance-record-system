const express = require('express');
const siteController = require('../controllers/siteController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { createSiteSchema, updateSiteSchema } = require('../validators/siteValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin', 'technician'), siteController.listSites);
router.post('/', authorize('admin'), validateBody(createSiteSchema), siteController.createSite);
router.patch('/:id', authorize('admin'), validateBody(updateSiteSchema), siteController.updateSite);

module.exports = router;
