import axios from 'axios';
import db from '../../utils/supabase';
import logger from '../../utils/logger';
import * as cheerio from 'cheerio';

export class BacklinkMonitorService {
  /**
   * Check backlinks using free APIs
   * Uses: OpenPageRank API and Google Search
   */
  async checkBacklinks(websiteId: string) {
    const website = await db.findUnique('websites', { where: { id: websiteId } });
    if (!website) {
      throw new Error('Website not found');
    }

    logger.info(`Checking backlinks for ${(website as any).url}`);

    const websiteUrl = (website as any).url;
    const domain = new URL(websiteUrl).hostname;

    // Get existing backlinks from database
    const existingBacklinks = await db.findMany('backlinks', {
      where: { website_id: websiteId },
    }) as any[];

    // Try multiple free sources
    const [googleBacklinks] = await Promise.all([
      this.getBacklinksFromGoogle(domain),
      // OpenPageRank doesn't provide backlink list, only domain authority
      // We'll use it for domain authority calculation
    ]);

    // Combine and deduplicate
    const allBacklinks = this.mergeBacklinks(googleBacklinks);

    // Find new and lost backlinks
    const existingUrls = new Set(existingBacklinks.map((b: any) => b.source_url));
    const newBacklinks = allBacklinks.filter(b => !existingUrls.has(b.source_url));
    const currentUrls = new Set(allBacklinks.map(b => b.source_url));
    const lostBacklinks = existingBacklinks.filter(
      (b: any) => !currentUrls.has(b.source_url) && b.is_active
    );

    // Save new backlinks
    for (const backlink of newBacklinks) {
      try {
        await db.create('backlinks', {
          data: {
            website_id: websiteId,
            source_url: backlink.source_url,
            source_domain: backlink.source_domain,
            anchor_text: backlink.anchor_text || '',
            domain_authority: backlink.domain_authority || 0,
            is_active: true,
            is_dofollow: backlink.is_dofollow !== false,
            discovered_at: new Date().toISOString(),
          },
        });
      } catch (error) {
        logger.error('Error saving backlink:', error);
      }
    }

    // Mark lost backlinks as inactive
    for (const backlink of lostBacklinks) {
      try {
        await db.update('backlinks', {
          where: { id: backlink.id },
          data: { 
            is_active: false, 
            lost_at: new Date().toISOString() 
          },
        });
      } catch (error) {
        logger.error('Error updating lost backlink:', error);
      }
    }

    return {
      totalBacklinks: allBacklinks.length,
      newBacklinks,
      lostBacklinks,
    };
  }

  /**
   * Get backlinks using Google Search (FREE, rate-limited)
   * Search for: link:domain.com
   */
  private async getBacklinksFromGoogle(domain: string): Promise<any[]> {
    try {
      const searchQuery = `link:${domain}`;
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}&num=100`;
      
      const response = await axios.get(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        timeout: 10000,
      });

      const $ = cheerio.load(response.data);
      const backlinks: any[] = [];

      $('div.g').each((i, elem) => {
        const link = $(elem).find('a[href^="http"]').attr('href');
        const title = $(elem).find('h3').text();
        const snippet = $(elem).find('span').text();

        if (link) {
          try {
            const url = new URL(link);
            const sourceDomain = url.hostname;
            
            backlinks.push({
              source_url: link,
              source_domain: sourceDomain,
              anchor_text: title || snippet || '',
              domain_authority: 0, // Will be fetched separately if needed
              is_dofollow: true, // Default assumption, would need to verify by fetching page
            });
          } catch (e) {
            // Invalid URL, skip
          }
        }
      });

      // Get domain authority for unique domains
      const uniqueDomains = [...new Set(backlinks.map(b => b.source_domain))];
      const domainAuthorities = await Promise.all(
        uniqueDomains.map(domain => this.getDomainAuthority(domain))
      );

      // Map domain authorities back to backlinks
      return backlinks.map(backlink => ({
        ...backlink,
        domain_authority: domainAuthorities[uniqueDomains.indexOf(backlink.source_domain)] || 0,
      }));
    } catch (error: any) {
      logger.debug('Google backlink search failed:', error.message);
      return [];
    }
  }

  /**
   * Get domain authority using OpenPageRank API (FREE - 10k requests/month)
   * Get your API key from: https://www.domcop.com/openpagerank/
   */
  private async getDomainAuthority(domain: string): Promise<number> {
    try {
      const apiKey = process.env.OPENPAGERANK_API_KEY;
      if (!apiKey) {
        logger.debug('OpenPageRank API key not configured');
        return 0;
      }

      const response = await axios.get('https://openpagerank.com/api/v1.0/getPageRank', {
        params: {
          domains: [domain],
        },
        headers: {
          'API-OPR': apiKey,
        },
        timeout: 5000,
      });

      const data = response.data.response?.[0];
      if (data && data.page_rank_decimal !== undefined) {
        // Convert to 0-100 scale (OpenPageRank is 0-10 scale)
        return Math.round(data.page_rank_decimal * 10);
      }

      return 0;
    } catch (error: any) {
      logger.debug(`Domain authority lookup failed for ${domain}:`, error.message);
      return 0;
    }
  }

  /**
   * Merge and deduplicate backlinks
   */
  private mergeBacklinks(backlinks: any[]): any[] {
    const seen = new Set<string>();
    return backlinks.filter(backlink => {
      const key = backlink.source_url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Verify a backlink is still active
   */
  async verifyBacklink(backlinkId: string): Promise<boolean> {
    try {
      const backlink = await db.findUnique('backlinks', { where: { id: backlinkId } });
      if (!backlink) return false;

      const sourceUrl = (backlink as any).source_url;
      
      // Get website to find target URL
      const website = await db.findUnique('websites', { 
        where: { id: (backlink as any).website_id } 
      });
      if (!website) return false;

      const websiteUrl = (website as any).url;
      const targetDomain = new URL(websiteUrl).hostname;

      const response = await axios.get(sourceUrl, {
        timeout: 5000,
        validateStatus: () => true, // Don't throw on any status
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });

      if (response.status !== 200) return false;

      const $ = cheerio.load(response.data);
      const links = $('a[href]');
      let found = false;

      links.each((i, elem) => {
        const href = $(elem).attr('href');
        if (href && (href.includes(websiteUrl) || href.includes(targetDomain))) {
          found = true;
          return false; // Break
        }
      });

      // Update backlink status
      if (found && !(backlink as any).is_active) {
        await db.update('backlinks', {
          where: { id: backlinkId },
          data: { is_active: true, verified_at: new Date().toISOString() },
        });
      } else if (!found && (backlink as any).is_active) {
        await db.update('backlinks', {
          where: { id: backlinkId },
          data: { is_active: false, lost_at: new Date().toISOString() },
        });
      }

      return found;
    } catch (error: any) {
      logger.error('Backlink verification error:', error.message);
      return false;
    }
  }

  /**
   * Get backlink statistics for a website
   */
  async getBacklinkStats(websiteId: string) {
    try {
      const backlinks = await db.findMany('backlinks', {
        where: { website_id: websiteId },
      }) as any[];

      const activeBacklinks = backlinks.filter(b => b.is_active);
      const avgDomainAuthority = activeBacklinks.length > 0
        ? activeBacklinks.reduce((sum, b) => sum + (b.domain_authority || 0), 0) / activeBacklinks.length
        : 0;

      const dofollowCount = activeBacklinks.filter(b => b.is_dofollow !== false).length;

      return {
        total: backlinks.length,
        active: activeBacklinks.length,
        lost: backlinks.filter(b => !b.is_active).length,
        avgDomainAuthority: Math.round(avgDomainAuthority),
        dofollowCount,
        nofollowCount: activeBacklinks.length - dofollowCount,
      };
    } catch (error) {
      logger.error('Error getting backlink stats:', error);
      throw error;
    }
  }
}
