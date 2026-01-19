import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as reportsController from '../controllers/reports.controller';
import { validate } from '../middleware/validation.middleware';
import { z } from 'zod';

const router = Router();

router.use(authMiddleware);

const generateReportSchema = z.object({
  websiteId: z.string().uuid().optional(),
  reportType: z.enum(['website_performance', 'keyword', 'backlink', 'competitor', 'custom']),
  dateRange: z.object({
    start: z.string(),
    end: z.string(),
  }),
  metrics: z.array(z.string()).optional(),
  template: z.enum(['client', 'internal', 'executive', 'keyword_performance', 'technical_seo']).optional(),
  title: z.string().optional(),
});

router.post('/generate', validate(generateReportSchema), reportsController.generateReport);
router.get('/', reportsController.getReports);
router.get('/:id', reportsController.getReport);
router.get('/:id/download', reportsController.downloadReport);
router.delete('/:id', reportsController.deleteReport);
router.post('/:id/regenerate', reportsController.regenerateReport);

export default router;
