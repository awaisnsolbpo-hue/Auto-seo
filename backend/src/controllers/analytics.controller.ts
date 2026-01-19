import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import db from '../utils/supabase';
import logger from '../utils/logger';

export const getAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.params;
    const { period = '30d' } = req.query;

    const website = await db.findFirst('websites', {
      where: { id: websiteId as string, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 365;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [metrics, keywords, backlinks, auditResults] = await Promise.all([
      db.findMany('seo_metrics', {
        where: {
          website_id: websiteId,
          checked_at: { gte: startDate.toISOString() },
        },
        orderBy: { checked_at: 'asc' },
      }) as any,
      db.findMany('keywords', {
        where: { website_id: websiteId },
        include: {
          history: {
            orderBy: { checked_at: 'desc' },
            take: 1,
          },
        },
      }) as any,
      db.findMany('backlinks', {
        where: { website_id: websiteId, is_active: true },
      }),
      db.findMany('audit_results', {
        where: {
          website_id: websiteId,
          is_fixed: false,
          created_at: { gte: startDate.toISOString() },
        },
      }),
    ]);

    const avgSeoScore = metrics.length > 0
      ? Math.round(metrics.reduce((sum: number, m: any) => sum + m.overall_score, 0) / metrics.length)
      : 0;

    const keywordRankings = keywords.map((k: any) => ({
      keyword: k.keyword,
      currentRank: k.current_rank,
      previousRank: k.previous_rank,
      change: k.previous_rank && k.current_rank ? k.previous_rank - k.current_rank : 0,
    }));

    const trendData = metrics.map((m: any) => ({
      date: m.checked_at,
      seoScore: m.overall_score,
      performance: m.performance_score,
      accessibility: m.accessibility_score,
      bestPractices: m.best_practices_score,
      seo: m.seo_score,
    }));

    res.json({
      avgSeoScore,
      totalKeywords: keywords.length,
      totalBacklinks: backlinks.length,
      totalIssues: auditResults.length,
      trendData,
      keywordRankings,
      recentMetrics: metrics.slice(-10),
    });
  } catch (error) {
    logger.error('Get analytics error:', error);
    res.status(500).json({ message: 'Failed to fetch analytics' });
  }
};

export const getDashboardStats = async (req: AuthRequest, res: Response) => {
  try {
    const websites = await db.findMany('websites', {
      where: { user_id: req.userId, is_active: true },
      include: {
        seoMetrics: {
          orderBy: { checked_at: 'desc' },
          take: 1,
        },
        _count: {
          select: {
            keywords: true,
            backlinks: true,
            audit_results: {
              where: { is_fixed: false },
            },
          },
        },
      },
    }) as any[];

    const totalWebsites = websites.length;
    const totalKeywords = websites.reduce((sum, w) => sum + w._count.keywords, 0);
    const totalBacklinks = websites.reduce((sum, w) => sum + w._count.backlinks, 0);
    const totalIssues = websites.reduce((sum, w) => sum + w._count.audit_results, 0);

    const seoScores = websites
      .map(w => w.seoMetrics?.[0]?.overall_score)
      .filter(Boolean) as number[];
    const avgSeoScore = seoScores.length > 0
      ? Math.round(seoScores.reduce((a, b) => a + b, 0) / seoScores.length)
      : 0;

    res.json({
      total_websites: totalWebsites,
      avg_seo_score: avgSeoScore,
      total_keywords: totalKeywords,
      total_backlinks: totalBacklinks,
      total_issues: totalIssues,
      // Keep backward compatibility
      totalWebsites,
      avgSeoScore,
      totalKeywords,
      totalBacklinks,
      totalIssues,
    });
  } catch (error) {
    logger.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Failed to fetch dashboard stats' });
  }
};

export const getSeoScoreTrend = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, startDate, endDate, days } = req.query;
    const userId = req.userId!;

    let whereClause: any = { user_id: userId };
    if (websiteId) {
      whereClause.id = websiteId;
    }

    const websites = await db.findMany('websites', {
      where: whereClause,
    }) as any[];

    if (websites.length === 0) {
      return res.json([]);
    }

    const websiteIds = websites.map(w => w.id);
    
    // Handle empty array case - Supabase might not handle empty arrays in 'in' operator
    if (websiteIds.length === 0) {
      return res.json([]);
    }
    
    const daysToFetch = days ? parseInt(days as string) : 30;
    const start = startDate 
      ? new Date(startDate as string)
      : new Date(Date.now() - daysToFetch * 24 * 60 * 60 * 1000);

    let metrics: any[] = [];
    try {
      metrics = await db.findMany('seo_metrics', {
        where: {
          website_id: { in: websiteIds },
          checked_at: { gte: start.toISOString() },
        },
        orderBy: { checked_at: 'asc' },
      }) as any[];
    } catch (dbError: any) {
      logger.error('Error fetching seo_metrics:', dbError);
      // Return empty array instead of failing
      metrics = [];
    }

    const trendData = metrics.map((m: any) => ({
      date: new Date(m.checked_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }),
      score: m.overall_score,
      performance: m.performance_score,
      accessibility: m.accessibility_score,
    }));

    res.json(trendData);
  } catch (error) {
    logger.error('Get SEO score trend error:', error);
    res.status(500).json({ message: 'Failed to fetch SEO score trend' });
  }
};

export const getKeywordRankings = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, startDate, endDate } = req.query;
    const userId = req.userId!;

    let whereClause: any = { user_id: userId };
    if (websiteId) {
      whereClause.id = websiteId;
    }

    const websites = await db.findMany('websites', {
      where: whereClause,
    }) as any[];

    if (websites.length === 0) {
      return res.json([]);
    }

    const websiteIds = websites.map(w => w.id);
    
    if (websiteIds.length === 0) {
      return res.json([]);
    }
    
    let keywords: any[] = [];
    try {
      keywords = await db.findMany('keywords', {
        where: { website_id: { in: websiteIds } },
      }) as any[];
    } catch (dbError: any) {
      logger.error('Error fetching keywords:', dbError);
      keywords = [];
    }

    const rankings = keywords.map((k: any) => ({
      keyword: k.keyword,
      currentRank: k.current_rank,
      previousRank: k.previous_rank,
      change: k.previous_rank && k.current_rank ? k.previous_rank - k.current_rank : 0,
      websiteId: k.website_id,
    }));

    res.json(rankings);
  } catch (error) {
    logger.error('Get keyword rankings error:', error);
    res.status(500).json({ message: 'Failed to fetch keyword rankings' });
  }
};

export const getKeywordTrends = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, days } = req.query;
    const userId = req.userId!;

    let whereClause: any = { user_id: userId };
    if (websiteId) {
      whereClause.id = websiteId;
    }

    const websites = await db.findMany('websites', {
      where: whereClause,
    }) as any[];

    if (websites.length === 0) {
      return res.json([]);
    }

    const websiteIds = websites.map(w => w.id);
    
    if (websiteIds.length === 0) {
      return res.json([]);
    }
    
    const daysToFetch = days ? parseInt(days as string) : 30;
    const start = new Date(Date.now() - daysToFetch * 24 * 60 * 60 * 1000);

    // Fetch keywords and history separately since nested includes might not be supported
    let keywords: any[] = [];
    try {
      keywords = await db.findMany('keywords', {
        where: { website_id: { in: websiteIds } },
      }) as any[];
    } catch (dbError: any) {
      logger.error('Error fetching keywords:', dbError);
      return res.json([]);
    }

    if (keywords.length === 0) {
      return res.json([]);
    }

    const keywordIds = keywords.map(k => k.id);
    
    if (keywordIds.length === 0) {
      return res.json([]);
    }
    
    let keywordHistory: any[] = [];
    try {
      keywordHistory = await db.findMany('keyword_history', {
        where: {
          keyword_id: { in: keywordIds },
          checked_at: { gte: start.toISOString() },
        },
        orderBy: { checked_at: 'asc' },
      }) as any[];
    } catch (dbError: any) {
      logger.error('Error fetching keyword_history:', dbError);
      keywordHistory = [];
    }

    // Create a map for quick keyword lookup
    const keywordMap = new Map(keywords.map(k => [k.id, k]));

    const trendData = keywordHistory.map((h: any) => {
      const keyword = keywordMap.get(h.keyword_id);
      return {
        date: new Date(h.checked_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }),
        keyword: keyword?.keyword || 'Unknown',
        rank: h.rank,
      };
    });

    res.json(trendData);
  } catch (error) {
    logger.error('Get keyword trends error:', error);
    res.status(500).json({ message: 'Failed to fetch keyword trends' });
  }
};

export const getBacklinks = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, startDate, endDate } = req.query;
    const userId = req.userId!;

    let whereClause: any = { user_id: userId };
    if (websiteId) {
      whereClause.id = websiteId;
    }

    const websites = await db.findMany('websites', {
      where: whereClause,
    }) as any[];

    if (websites.length === 0) {
      return res.json([]);
    }

    const websiteIds = websites.map(w => w.id);
    
    if (websiteIds.length === 0) {
      return res.json([]);
    }
    
    let backlinks: any[] = [];
    try {
      backlinks = await db.findMany('backlinks', {
        where: { 
          website_id: { in: websiteIds },
        },
        orderBy: { discovered_at: 'asc' },
      }) as any[];
    } catch (dbError: any) {
      logger.error('Error fetching backlinks:', dbError);
      backlinks = [];
    }

    // Group backlinks by date and create time-series data
    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();
    
    // Generate date range
    const dateMap = new Map<string, { new: number; lost: number; total: number }>();
    const currentDate = new Date(start);
    
    while (currentDate <= end) {
      const dateStr = currentDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
      dateMap.set(dateStr, { new: 0, lost: 0, total: 0 });
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    // Count backlinks per date
    let runningTotal = 0;
    backlinks.forEach((b: any) => {
      const discoveredDate = new Date(b.discovered_at);
      const dateStr = discoveredDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
      
      if (dateMap.has(dateStr)) {
        const entry = dateMap.get(dateStr)!;
        entry.new++;
        runningTotal++;
      }
      
      if (!b.is_active && b.updated_at) {
        const lostDate = new Date(b.updated_at);
        const lostDateStr = lostDate.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
        if (dateMap.has(lostDateStr)) {
          const entry = dateMap.get(lostDateStr)!;
          entry.lost++;
          runningTotal--;
        }
      }
    });
    
    // Update totals for each date
    let cumulativeTotal = 0;
    const backlinkData = Array.from(dateMap.entries()).map(([date, counts]) => {
      cumulativeTotal += counts.new - counts.lost;
      return {
        date,
        new: counts.new,
        lost: counts.lost,
        total: Math.max(0, cumulativeTotal),
      };
    });

    res.json(backlinkData);
  } catch (error) {
    logger.error('Get backlinks error:', error);
    res.status(500).json({ message: 'Failed to fetch backlinks' });
  }
};

export const getTraffic = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, startDate, endDate } = req.query;
    const userId = req.userId!;

    // Return mock data for now as traffic data might not be available
    const daysToFetch = startDate && endDate 
      ? Math.ceil((new Date(endDate as string).getTime() - new Date(startDate as string).getTime()) / (1000 * 60 * 60 * 24))
      : 30;
    
    const trafficData = [];
    const today = new Date();
    for (let i = daysToFetch - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      trafficData.push({
        date: date.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }),
        visitors: Math.floor(Math.random() * 1000) + 500,
        pageviews: Math.floor(Math.random() * 2000) + 1000,
        bounceRate: Math.random() * 0.4 + 0.3,
      });
    }

    res.json(trafficData);
  } catch (error) {
    logger.error('Get traffic error:', error);
    res.status(500).json({ message: 'Failed to fetch traffic data' });
  }
};

export const getIssues = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, startDate, endDate } = req.query;
    const userId = req.userId!;

    let whereClause: any = { user_id: userId };
    if (websiteId) {
      whereClause.id = websiteId;
    }

    const websites = await db.findMany('websites', {
      where: whereClause,
    }) as any[];

    if (websites.length === 0) {
      return res.json([]);
    }

    const websiteIds = websites.map(w => w.id);
    
    if (websiteIds.length === 0) {
      return res.json([]);
    }
    
    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    let auditResults: any[] = [];
    try {
      auditResults = await db.findMany('audit_results', {
        where: {
          website_id: { in: websiteIds },
          is_fixed: false,
          created_at: { gte: start.toISOString() },
        },
        orderBy: { created_at: 'desc' },
      }) as any[];
    } catch (dbError: any) {
      logger.error('Error fetching audit_results:', dbError);
      auditResults = [];
    }

    const issues = auditResults.map((a: any) => ({
      id: a.id,
      type: a.issue_type,
      severity: a.severity,
      description: a.description,
      recommendation: a.recommendation,
      createdAt: a.created_at,
    }));

    res.json(issues);
  } catch (error) {
    logger.error('Get issues error:', error);
    res.status(500).json({ message: 'Failed to fetch issues' });
  }
};

export const getTrafficSources = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, startDate, endDate } = req.query;
    
    // Return mock data for now as traffic source data might not be available
    const sourcesData = [
      { source: 'Organic Search', visitors: Math.floor(Math.random() * 5000) + 2000, percentage: 45 },
      { source: 'Direct', visitors: Math.floor(Math.random() * 3000) + 1000, percentage: 25 },
      { source: 'Social Media', visitors: Math.floor(Math.random() * 2000) + 500, percentage: 15 },
      { source: 'Referral', visitors: Math.floor(Math.random() * 1500) + 500, percentage: 10 },
      { source: 'Email', visitors: Math.floor(Math.random() * 500) + 100, percentage: 5 },
    ];

    res.json(sourcesData);
  } catch (error) {
    logger.error('Get traffic sources error:', error);
    res.status(500).json({ message: 'Failed to fetch traffic sources' });
  }
};