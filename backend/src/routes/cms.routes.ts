import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as cmsController from '../controllers/cms.controller';

const router = Router();

router.use(authMiddleware);

router.post('/wordpress/connect', cmsController.connectWordPress);
router.post('/shopify/connect', cmsController.connectShopify);
router.get('/wordpress/:websiteId/posts', cmsController.getWordPressPosts);
router.get('/shopify/:websiteId/products', cmsController.getShopifyProducts);
router.put('/wordpress/:websiteId/posts/:postId/seo', cmsController.updateWordPressPostSEO);
router.put('/shopify/:websiteId/products/:productId/seo', cmsController.updateShopifyProductSEO);

export default router;
