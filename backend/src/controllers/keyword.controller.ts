import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import db from '../utils/supabase';
import { KeywordTrackingService } from '../services/seo/keyword-tracking.service';
import logger from '../utils/logger';

const keywordService = new KeywordTrackingService();

export const getKeywords = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.query;

    if (!websiteId) {
      return res.status(400).json({ message: 'websiteId is required' });
    }

    const website = await db.findFirst('websites', {
      where: { id: websiteId as string, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const keywords = await db.findMany('keywords', {
      where: { website_id: websiteId as string },
      include: {
        history: {
          orderBy: { checked_at: 'desc' },
          take: 30,
        },
      },
      orderBy: { updated_at: 'desc' },
    });

    res.json(keywords);
  } catch (error) {
    logger.error('Get keywords error:', error);
    res.status(500).json({ message: 'Failed to fetch keywords' });
  }
};

export const addKeyword = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, keyword, searchVolume, difficulty } = req.body;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const existingKeyword = await db.findFirst('keywords', {
      where: { website_id: websiteId, keyword },
    });

    if (existingKeyword) {
      return res.status(400).json({ message: 'Keyword already exists' });
    }

    const newKeyword = await db.create('keywords', {
      data: {
        website_id: websiteId,
        keyword,
        search_volume: searchVolume,
        difficulty,
        current_rank: null,
        previous_rank: null,
        clicks: 0,
        impressions: 0,
        ctr: 0,
        is_tracking: true,
      },
    });

    res.status(201).json(newKeyword);
  } catch (error) {
    logger.error('Add keyword error:', error);
    res.status(500).json({ message: 'Failed to add keyword' });
  }
};

export const updateKeyword = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { searchVolume, difficulty, isTracking } = req.body;

    const keyword = await db.findFirst('keywords', {
      where: { id },
      include: { website: true },
    }) as any;

    if (!keyword) {
      return res.status(404).json({ message: 'Keyword not found' });
    }

    const website = await db.findFirst('websites', {
      where: { id: keyword.website_id },
    });

    if (!website || (website as any).user_id !== req.userId) {
      return res.status(404).json({ message: 'Keyword not found' });
    }

    const updated = await db.update('keywords', {
      where: { id },
      data: {
        search_volume: searchVolume,
        difficulty,
        is_tracking: isTracking,
      },
    });

    res.json(updated);
  } catch (error) {
    logger.error('Update keyword error:', error);
    res.status(500).json({ message: 'Failed to update keyword' });
  }
};

export const deleteKeyword = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const keyword = await db.findFirst('keywords', {
      where: { id },
    });

    if (!keyword) {
      return res.status(404).json({ message: 'Keyword not found' });
    }

    const website = await db.findFirst('websites', {
      where: { id: (keyword as any).website_id },
    });

    if (!website || (website as any).user_id !== req.userId) {
      return res.status(404).json({ message: 'Keyword not found' });
    }

    await db.delete('keywords', { where: { id } });
    res.json({ message: 'Keyword deleted successfully' });
  } catch (error) {
    logger.error('Delete keyword error:', error);
    res.status(500).json({ message: 'Failed to delete keyword' });
  }
};

export const getKeywordSuggestions = async (req: AuthRequest, res: Response) => {
  try {
    const { seedKeyword } = req.body;
    const suggestions = await keywordService.getKeywordSuggestions(seedKeyword);
    res.json(suggestions);
  } catch (error) {
    logger.error('Get keyword suggestions error:', error);
    res.status(500).json({ message: 'Failed to get suggestions' });
  }
};

export const trackKeywordRank = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const keyword = await db.findFirst('keywords', {
      where: { id },
    });

    if (!keyword) {
      return res.status(404).json({ message: 'Keyword not found' });
    }

    const website = await db.findFirst('websites', {
      where: { id: (keyword as any).website_id },
    });

    if (!website || (website as any).user_id !== req.userId) {
      return res.status(404).json({ message: 'Keyword not found' });
    }

    const rank = await keywordService.trackKeywordRank((keyword as any).id, (keyword as any).keyword, (website as any).url);
    
    await db.update('keywords', {
      where: { id },
      data: {
        previous_rank: (keyword as any).current_rank,
        current_rank: rank,
      },
    });

    if (rank !== null) {
      await db.create('keyword_history', {
        data: {
          keyword_id: id,
          rank,
          clicks: 0,
          impressions: 0,
          ctr: 0,
        },
      });
    }

    res.json({ rank });
  } catch (error) {
    logger.error('Track keyword rank error:', error);
    res.status(500).json({ message: 'Failed to track keyword rank' });
  }
};
