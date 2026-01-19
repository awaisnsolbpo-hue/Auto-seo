import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import db from '../utils/supabase';
import logger from '../utils/logger';

export const getWebsites = async (req: AuthRequest, res: Response) => {
  try {
    const websites = await db.findMany('websites', {
      where: { user_id: req.userId },
      include: {
        seoMetrics: {
          orderBy: { checked_at: 'desc' },
          take: 1,
        },
        _count: {
          select: {
            keywords: true,
            backlinks: true,
          },
        },
      },
    });
    res.json(websites);
  } catch (error) {
    logger.error('Get websites error:', error);
    res.status(500).json({ message: 'Failed to fetch websites' });
  }
};

export const getWebsite = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const website = await db.findFirst('websites', {
      where: { id, user_id: req.userId },
      include: {
        seoMetrics: {
          orderBy: { checked_at: 'desc' },
          take: 10,
        },
        keywords: {
          take: 20,
        },
        backlinks: {
          take: 20,
        },
      },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    res.json(website);
  } catch (error) {
    logger.error('Get website error:', error);
    res.status(500).json({ message: 'Failed to fetch website' });
  }
};

export const createWebsite = async (req: AuthRequest, res: Response) => {
  try {
    const { name, url, description, cmsType, domain } = req.body;
    
    // Extract domain from URL if not provided
    let websiteDomain = domain;
    if (!websiteDomain && url) {
      try {
        const urlObj = new URL(url);
        websiteDomain = urlObj.hostname;
      } catch (e) {
        // Invalid URL, domain will be null
      }
    }
    
    const website = await db.create('websites', {
      data: {
        user_id: req.userId!,
        name,
        url,
        description,
        cms_type: cmsType,
        is_active: true,
      },
    });
    res.status(201).json(website);
  } catch (error) {
    logger.error('Create website error:', error);
    res.status(500).json({ message: 'Failed to create website' });
  }
};

export const updateWebsite = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, url, description, cmsType, isActive } = req.body;

    const website = await db.updateMany('websites', {
      where: { id, user_id: req.userId },
      data: {
        name,
        url,
        description,
        cms_type: cmsType,
        is_active: isActive,
      },
    });

    if (website.count === 0) {
      return res.status(404).json({ message: 'Website not found' });
    }

    res.json({ message: 'Website updated successfully' });
  } catch (error) {
    logger.error('Update website error:', error);
    res.status(500).json({ message: 'Failed to update website' });
  }
};

export const deleteWebsite = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await db.deleteMany('websites', {
      where: { id, user_id: req.userId },
    });
    res.json({ message: 'Website deleted successfully' });
  } catch (error) {
    logger.error('Delete website error:', error);
    res.status(500).json({ message: 'Failed to delete website' });
  }
};
