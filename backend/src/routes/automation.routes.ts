import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as automationController from '../controllers/automation.controller';

const router = Router();

router.use(authMiddleware);

router.get('/', automationController.getAutomations);
router.get('/:id', automationController.getAutomation);
router.post('/', automationController.createAutomation);
router.put('/:id', automationController.updateAutomation);
router.delete('/:id', automationController.deleteAutomation);
router.post('/:id/run', automationController.runAutomation);

export default router;
