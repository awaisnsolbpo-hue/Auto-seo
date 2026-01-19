import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as contentController from '../controllers/content.controller';
import { validate } from '../middleware/validation.middleware';
import { z } from 'zod';

const router = Router();

router.use(authMiddleware);

const generateIdeasSchema = z.object({
  websiteId: z.string().uuid().optional(),
  contentType: z.enum(['social', 'blog']),
  topic: z.string().optional(),
  count: z.number().min(1).max(20).optional(),
});

router.post('/ideas', validate(generateIdeasSchema), contentController.generateIdeas);

export default router;
