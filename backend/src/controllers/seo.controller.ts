import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { SeoAuditService } from '../services/seo/audit.service';
import db from '../utils/supabase';
import logger from '../utils/logger';

const seoAuditService = new SeoAuditService();

export const getSeoMetrics = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.params;
    
    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const metrics = await db.findMany('seo_metrics', {
      where: { website_id: websiteId },
      orderBy: { checked_at: 'desc' },
      take: 30,
    });

    res.json(metrics);
  } catch (error) {
    logger.error('Get SEO metrics error:', error);
    res.status(500).json({ message: 'Failed to fetch SEO metrics' });
  }
};

export const runSeoAudit = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.params;
    
    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const websiteUrl = (website as any).url;
    const result = await seoAuditService.runFullAudit(websiteUrl, websiteId);
    res.json(result);
  } catch (error: any) {
    logger.error('Run SEO audit error:', error);
    res.status(500).json({ message: error.message || 'Failed to run SEO audit' });
  }
};

export const getAuditResults = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.params;
    
    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const results = await db.findMany('audit_results', {
      where: { website_id: websiteId, is_fixed: false },
      orderBy: { created_at: 'desc' },
    });

    res.json(results);
  } catch (error) {
    logger.error('Get audit results error:', error);
    res.status(500).json({ message: 'Failed to fetch audit results' });
  }
};
