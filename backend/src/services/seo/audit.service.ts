import axios from 'axios';
import * as cheerio from 'cheerio';
import { createClient } from '@supabase/supabase-js';
import logger from '../../utils/logger';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY!
);

interface AuditResult {
  overall_score: number;
  performance_score: number;
  seo_score: number;
  accessibility_score: number;
  issues: any[];
  recommendations: any[];
  meta_data: any;
  page_insights: any;
}

export class SeoAuditService {
  async runFullAudit(url: string, websiteId: string): Promise<AuditResult> {
    try {
      logger.info(`Starting full audit for: ${url}`);

      // Validate URL
      if (!this.isValidUrl(url)) {
        throw new Error('Invalid URL provided');
      }

      // Check if URL is accessible
      const isAccessible = await this.checkUrlAccessibility(url);
      if (!isAccessible) {
        throw new Error('URL is not accessible or blocked by protection services');
      }

      const [pageInsights, technicalAudit] = await Promise.all([
        this.getPageSpeedInsights(url),
        this.runTechnicalAudit(url)
      ]);

      const result: AuditResult = {
        overall_score: this.calculateOverallScore(pageInsights, technicalAudit),
        performance_score: pageInsights?.performance_score || 0,
        seo_score: technicalAudit?.seo_score || 0,
        accessibility_score: pageInsights?.accessibility_score || 0,
        issues: [...(technicalAudit?.issues || [])],
        recommendations: this.generateRecommendations(pageInsights, technicalAudit),
        meta_data: technicalAudit?.meta_data || {},
        page_insights: pageInsights || {}
      };

      // Save to database
      await this.saveAuditResults(websiteId, result);

      logger.info(`Audit completed for: ${url} - Score: ${result.overall_score}%`);
      return result;

    } catch (error: any) {
      logger.error(`Audit failed for ${url}:`, error.message);
      
      // Save error state to database
      await this.saveAuditError(websiteId, error.message);
      
      throw error;
    }
  }

  private isValidUrl(url: string): boolean {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  private async checkUrlAccessibility(url: string): Promise<boolean> {
    try {
      const response = await axios.head(url, {
        timeout: 10000,
        maxRedirects: 5,
        validateStatus: (status) => status < 500,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AutoSEO-Bot/1.0; +https://autoseo.com/bot)'
        }
      });

      // Check for Cloudflare or similar protection
      const cfRay = response.headers['cf-ray'];
      const cfMitigated = response.headers['cf-mitigated'];
      
      if (cfMitigated === 'challenge' || response.status === 403) {
        logger.warn(`URL ${url} is protected by Cloudflare or similar service`);
        return false;
      }

      return response.status < 400;
    } catch (error: any) {
      logger.error(`URL accessibility check failed for ${url}:`, error.message);
      return false;
    }
  }

  private async getPageSpeedInsights(url: string): Promise<any> {
    try {
      if (!process.env.GOOGLE_PAGESPEED_API_KEY) {
        logger.warn('Google PageSpeed API key not configured');
        return null;
      }

      const response = await axios.get(
        `https://www.googleapis.com/pagespeedonline/v5/runPagespeed`,
        {
          params: {
            url: url,
            key: process.env.GOOGLE_PAGESPEED_API_KEY,
            category: ['performance', 'accessibility', 'seo'],
            strategy: 'mobile'
          },
          timeout: 60000 // 60 seconds for PageSpeed
        }
      );

      const data = response.data;
      const categories = data.lighthouseResult?.categories || {};

      return {
        performance_score: Math.round((categories.performance?.score || 0) * 100),
        accessibility_score: Math.round((categories.accessibility?.score || 0) * 100),
        seo_score: Math.round((categories.seo?.score || 0) * 100),
        core_web_vitals: {
          lcp: data.lighthouseResult?.audits['largest-contentful-paint']?.numericValue,
          fid: data.lighthouseResult?.audits['max-potential-fid']?.numericValue,
          cls: data.lighthouseResult?.audits['cumulative-layout-shift']?.numericValue
        }
      };

    } catch (error: any) {
      logger.error('PageSpeed Insights error:', error.message);
      return null;
    }
  }

  private async runTechnicalAudit(url: string): Promise<any> {
    try {
      const response = await axios.get(url, {
        timeout: 10000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AutoSEO-Bot/1.0; +https://autoseo.com/bot)'
        }
      });

      const $ = cheerio.load(response.data);
      const issues: any[] = [];

      // Check meta tags
      const title = $('title').text();
      const metaDescription = $('meta[name="description"]').attr('content');
      const h1Count = $('h1').length;
      const images = $('img');
      const imagesWithoutAlt = images.filter((i, el) => !$(el).attr('alt')).length;

      // Analyze title
      if (!title) {
        issues.push({
          type: 'missing_title',
          severity: 'high',
          message: 'Missing page title',
          recommendation: 'Add a unique title tag (50-60 characters)'
        });
      } else if (title.length < 30) {
        issues.push({
          type: 'short_title',
          severity: 'medium',
          message: `Title too short (${title.length} characters)`,
          recommendation: 'Expand title to 50-60 characters'
        });
      } else if (title.length > 60) {
        issues.push({
          type: 'long_title',
          severity: 'medium',
          message: `Title too long (${title.length} characters)`,
          recommendation: 'Reduce title to 50-60 characters'
        });
      }

      // Analyze meta description
      if (!metaDescription) {
        issues.push({
          type: 'missing_meta_description',
          severity: 'high',
          message: 'Missing meta description',
          recommendation: 'Add meta description (150-160 characters)'
        });
      }

      // Analyze H1
      if (h1Count === 0) {
        issues.push({
          type: 'missing_h1',
          severity: 'high',
          message: 'No H1 tag found',
          recommendation: 'Add a single H1 tag with primary keyword'
        });
      } else if (h1Count > 1) {
        issues.push({
          type: 'multiple_h1',
          severity: 'medium',
          message: `Multiple H1 tags found (${h1Count})`,
          recommendation: 'Use only one H1 tag per page'
        });
      }

      // Analyze images
      if (imagesWithoutAlt > 0) {
        issues.push({
          type: 'images_without_alt',
          severity: 'medium',
          message: `${imagesWithoutAlt} images without alt text`,
          recommendation: 'Add descriptive alt text to all images'
        });
      }

      // Calculate SEO score
      const maxScore = 100;
      let seoScore = maxScore;
      
      issues.forEach(issue => {
        if (issue.severity === 'high') seoScore -= 20;
        else if (issue.severity === 'medium') seoScore -= 10;
        else seoScore -= 5;
      });

      seoScore = Math.max(0, seoScore);

      return {
        seo_score: seoScore,
        issues,
        meta_data: {
          title,
          meta_description: metaDescription,
          h1_count: h1Count,
          images_count: images.length,
          images_without_alt: imagesWithoutAlt
        }
      };

    } catch (error: any) {
      logger.error('Technical audit error:', error.message);
      throw error;
    }
  }

  private calculateOverallScore(pageInsights: any, technicalAudit: any): number {
    const performance = pageInsights?.performance_score || 0;
    const seo = technicalAudit?.seo_score || 0;
    const accessibility = pageInsights?.accessibility_score || 0;

    return Math.round((performance * 0.4 + seo * 0.4 + accessibility * 0.2));
  }

  private generateRecommendations(pageInsights: any, technicalAudit: any): any[] {
    const recommendations: any[] = [];

    if (pageInsights?.performance_score < 50) {
      recommendations.push({
        priority: 'high',
        category: 'Performance',
        title: 'Improve Page Load Speed',
        description: 'Your page loads slowly. Optimize images, minify CSS/JS, and use caching.',
        impact: 'high'
      });
    }

    if (technicalAudit?.seo_score < 70) {
      recommendations.push({
        priority: 'high',
        category: 'SEO',
        title: 'Fix SEO Issues',
        description: 'Address missing meta tags, headings, and alt text.',
        impact: 'high'
      });
    }

    return recommendations;
  }

  private async saveAuditResults(websiteId: string, result: AuditResult): Promise<void> {
    try {
      const { error } = await supabase.from('seo_audits').insert({
        website_id: websiteId,
        overall_score: result.overall_score,
        performance_score: result.performance_score,
        seo_score: result.seo_score,
        accessibility_score: result.accessibility_score,
        issues: result.issues,
        recommendations: result.recommendations,
        meta_data: result.meta_data,
        raw_data: result.page_insights,
        created_at: new Date().toISOString()
      });

      if (error) throw error;

      logger.info(`Saved audit results for website ${websiteId}: ${result.overall_score}% overall score, ${result.issues.length} issues found`);
    } catch (error: any) {
      logger.error('Failed to save audit results:', error.message);
      throw error;
    }
  }

  private async saveAuditError(websiteId: string, errorMessage: string): Promise<void> {
    try {
      await supabase.from('seo_audits').insert({
        website_id: websiteId,
        overall_score: 0,
        performance_score: 0,
        seo_score: 0,
        accessibility_score: 0,
        issues: [{
          type: 'audit_failed',
          severity: 'high',
          message: errorMessage,
          recommendation: 'Ensure the website is accessible and not protected by anti-bot services'
        }],
        recommendations: [],
        meta_data: { error: errorMessage },
        raw_data: {},
        created_at: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to save audit error:', error);
    }
  }
}
