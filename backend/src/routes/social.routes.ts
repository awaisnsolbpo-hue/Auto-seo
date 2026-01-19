import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as socialController from '../controllers/social.controller';
import { validate } from '../middleware/validation.middleware';
import { z } from 'zod';

const router = Router();

const connectAccountSchema = z.object({
  platform: z.string(),
  authCode: z.string(),
});

const generateContentSchema = z.object({
  platform: z.string(),
  contentType: z.enum(['blog_promotion', 'seo_tip', 'question', 'quote', 'behind_scenes', 'product_highlight']),
  topic: z.string().optional(),
  url: z.string().url().optional(),
  tone: z.enum(['professional', 'casual', 'humorous', 'inspirational']),
  length: z.enum(['short', 'medium', 'long']),
  includeCTA: z.boolean(),
  hashtagStrategy: z.enum(['trending', 'niche', 'branded', 'none']),
  emojiUsage: z.enum(['none', 'minimal', 'moderate', 'heavy']),
  hashtagsCount: z.number().optional(),
});

const createPostSchema = z.object({
  websiteId: z.string().uuid().optional(),
  platforms: z.array(z.string()),
  content: z.string().min(1),
  mediaUrls: z.array(z.string().url()).optional(),
  scheduledFor: z.string().datetime().optional(),
});

// OAuth callback doesn't require auth (external redirect)
router.get('/callback/:platform', socialController.handleOAuthCallback);

// All other routes require auth
router.use(authMiddleware);

router.get('/platforms', socialController.getPlatforms);
router.get('/accounts', socialController.getAccounts);
router.post('/accounts/connect/:platform', socialController.connectAccount);
router.delete('/accounts/:accountId', socialController.disconnectAccount);
router.post('/generate', validate(generateContentSchema), socialController.generateContent);
router.post('/posts', validate(createPostSchema), socialController.createPost);
router.get('/posts', socialController.getPosts);
router.get('/analytics', socialController.getAnalytics);

export default router;
