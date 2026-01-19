import { Router } from 'express';
import * as websiteController from '../controllers/website.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/', websiteController.getWebsites);
router.get('/:id', websiteController.getWebsite);
router.post('/', websiteController.createWebsite);
router.put('/:id', websiteController.updateWebsite);
router.delete('/:id', websiteController.deleteWebsite);

export default router;
