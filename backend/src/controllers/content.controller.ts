import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { ContentIdeasService } from '../services/content-ideas.service';
import logger from '../utils/logger';

const contentIdeasService = new ContentIdeasService();

export const generateIdeas = async (req: AuthRequest, res: Response) => {
  try {
    const ideas = await contentIdeasService.generateIdeas(req.userId!, req.body);
    res.json(ideas);
  } catch (error: any) {
    logger.error('Generate ideas error:', error);
    res.status(400).json({ message: error.message || 'Failed to generate content ideas' });
  }
};
