import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as keywordController from '../controllers/keyword.controller';

const router = Router();

router.use(authMiddleware);

router.get('/', keywordController.getKeywords);
router.post('/', keywordController.addKeyword);
router.put('/:id', keywordController.updateKeyword);
router.delete('/:id', keywordController.deleteKeyword);
router.post('/suggestions', keywordController.getKeywordSuggestions);
router.post('/:id/track', keywordController.trackKeywordRank);

export default router;
