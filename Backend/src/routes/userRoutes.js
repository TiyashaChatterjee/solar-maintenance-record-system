const express = require('express');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { createUserSchema, updateUserSchema } = require('../validators/userValidator');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', userController.listUsers);
router.post('/', validateBody(createUserSchema), userController.createUser);
router.get('/:id', userController.getUser);
router.patch('/:id', validateBody(updateUserSchema), userController.updateUser);
router.delete('/:id', userController.deleteUser);

module.exports = router;
