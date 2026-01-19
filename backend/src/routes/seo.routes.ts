import { Router } from 'express';
import * as seoController from '../controllers/seo.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/metrics/:websiteId', seoController.getSeoMetrics);
router.post('/audit/:websiteId', seoController.runSeoAudit);
router.get('/audit/:websiteId/results', seoController.getAuditResults);

export default router;
