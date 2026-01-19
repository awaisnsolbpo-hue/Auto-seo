import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as analyticsController from '../controllers/analytics.controller';

const router = Router();

router.use(authMiddleware);

// Specific routes must come before the catch-all :websiteId route
router.get('/dashboard', analyticsController.getDashboardStats);
router.get('/seo-score-trend', analyticsController.getSeoScoreTrend);
router.get('/keyword-rankings', analyticsController.getKeywordRankings);
router.get('/keyword-trends', analyticsController.getKeywordTrends);
router.get('/backlinks', analyticsController.getBacklinks);
router.get('/traffic', analyticsController.getTraffic);
router.get('/issues', analyticsController.getIssues);
router.get('/traffic-sources', analyticsController.getTrafficSources);

// Catch-all route for website-specific analytics (must be last)
router.get('/:websiteId', analyticsController.getAnalytics);

export default router;
