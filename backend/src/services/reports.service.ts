import PDFDocument from 'pdfkit';
import db from '../utils/supabase';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export type ReportType = 'website_performance' | 'keyword' | 'backlink' | 'competitor' | 'custom';
export type ReportTemplate = 'client' | 'internal' | 'executive' | 'keyword_performance' | 'technical_seo';

interface ReportParams {
  userId: string;
  websiteId?: string;
  reportType: ReportType;
  dateRange: {
    start: string;
    end: string;
  };
  metrics?: string[];
  template?: ReportTemplate;
  title?: string;
}

export class ReportsService {
  async generateReport(params: ReportParams) {
    const reportId = uuidv4();
    const title = params.title || `${params.reportType.replace('_', ' ')} Report`;

    try {
      // Create report record with "generating" status
      const report = await db.create('reports', {
        data: {
          id: reportId,
          user_id: params.userId,
          website_id: params.websiteId || null,
          title,
          type: params.reportType,
          format: 'pdf',
          status: 'generating',
          data: {},
          template: params.template || 'internal',
        },
      });

      // Generate PDF asynchronously (in production, use a queue)
      this.generatePDFAsync(reportId, params);

      return {
        reportId,
        status: 'generating',
        estimatedTime: 30, // seconds
      };
    } catch (error) {
      logger.error('Report generation error:', error);
      throw error;
    }
  }

  private async generatePDFAsync(reportId: string, params: ReportParams) {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', async () => {
        const pdfBuffer = Buffer.concat(chunks);
        await this.saveReportToStorage(reportId, pdfBuffer, params);
      });

      // Generate report content based on type
      this.generateReportContent(doc, params).catch(err => {
        logger.error('Error generating report content:', err);
      });

      doc.end();
    } catch (error) {
      logger.error('PDF generation error:', error);
      await db.update('reports', {
        where: { id: reportId },
        data: { status: 'failed' },
      });
    }
  }

  private async generateReportContent(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    // Cover page
    await this.addCoverPage(doc, params);

    // Executive summary
    this.addExecutiveSummary(doc, params);

    // Add content based on report type
    switch (params.reportType) {
      case 'website_performance':
        await this.addWebsitePerformanceContent(doc, params);
        break;
      case 'keyword':
        await this.addKeywordContent(doc, params);
        break;
      case 'backlink':
        await this.addBacklinkContent(doc, params);
        break;
      case 'competitor':
        await this.addCompetitorContent(doc, params);
        break;
      default:
        await this.addCustomContent(doc, params);
    }

    // Recommendations
    this.addRecommendations(doc, params);

    // Footer on each page
    this.addFooter(doc);
  }

  private async addCoverPage(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    doc.fontSize(30).text(params.title || 'SEO Report', 50, 200, { align: 'center' });
    doc.fontSize(16).text(`Generated: ${new Date().toLocaleDateString()}`, 50, 300, { align: 'center' });
    if (params.websiteId) {
      const website = await db.findUnique('websites', { where: { id: params.websiteId } });
      if (website) {
        doc.text(`Website: ${website.name}`, 50, 350, { align: 'center' });
      }
    }
    doc.addPage();
  }

  private addExecutiveSummary(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    doc.fontSize(20).text('Executive Summary', 50, 50);
    doc.fontSize(12).text('This report provides a comprehensive overview of your SEO performance.', 50, 100);
    // Add actual summary data
    doc.addPage();
  }

  private async addWebsitePerformanceContent(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    if (!params.websiteId) return;

    doc.fontSize(18).text('Website Performance', 50, 50);

    // Get SEO metrics
    const metrics = await db.findMany('seo_metrics', {
      where: {
        website_id: params.websiteId,
        checked_at: {
          gte: params.dateRange.start,
          lte: params.dateRange.end,
        },
      },
      orderBy: { checked_at: 'desc' },
      take: 30,
    });

    if (metrics.length > 0) {
      doc.fontSize(14).text('SEO Score Trend', 50, 100);
      // Add chart or table
      let y = 130;
      metrics.slice(0, 10).forEach((metric: any) => {
        doc.fontSize(10).text(
          `${new Date(metric.checked_at).toLocaleDateString()}: ${metric.overall_score}/100`,
          50,
          y
        );
        y += 20;
      });
    }

    // Get audit results
    const issues = await db.findMany('audit_results', {
      where: {
        website_id: params.websiteId,
        created_at: {
          gte: params.dateRange.start,
          lte: params.dateRange.end,
        },
      },
      orderBy: { created_at: 'desc' },
    });

    if (issues.length > 0) {
      doc.addPage();
      doc.fontSize(14).text('Technical Issues', 50, 50);
      let y = 80;
      issues.slice(0, 20).forEach((issue: any) => {
        doc.fontSize(10).text(`${issue.severity.toUpperCase()}: ${issue.title}`, 50, y);
        y += 30;
        if (y > 700) {
          doc.addPage();
          y = 50;
        }
      });
    }

    doc.addPage();
  }

  private async addKeywordContent(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    if (!params.websiteId) return;

    doc.fontSize(18).text('Keyword Rankings', 50, 50);

    const keywords = await db.findMany('keywords', {
      where: { website_id: params.websiteId },
    });

    let y = 100;
    keywords.slice(0, 30).forEach((keyword: any) => {
      const change = keyword.previous_rank && keyword.current_rank
        ? keyword.previous_rank - keyword.current_rank
        : 0;
      const changeText = change > 0 ? `↑${change}` : change < 0 ? `↓${Math.abs(change)}` : '—';
      
      doc.fontSize(10).text(
        `${keyword.keyword}: Rank ${keyword.current_rank || 'N/A'} ${changeText}`,
        50,
        y
      );
      y += 20;
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
    });

    doc.addPage();
  }

  private async addBacklinkContent(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    if (!params.websiteId) return;

    doc.fontSize(18).text('Backlink Analysis', 50, 50);

    const backlinks = await db.findMany('backlinks', {
      where: {
        website_id: params.websiteId,
        first_seen: {
          gte: params.dateRange.start,
          lte: params.dateRange.end,
        },
      },
      orderBy: { domain_authority: 'desc' },
      take: 30,
    });

    let y = 100;
    backlinks.forEach((backlink: any) => {
      doc.fontSize(10).text(
        `${backlink.source_url} (DA: ${backlink.domain_authority || 'N/A'})`,
        50,
        y
      );
      y += 20;
      if (y > 700) {
        doc.addPage();
        y = 50;
      }
    });

    doc.addPage();
  }

  private async addCompetitorContent(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    if (!params.websiteId) return;

    doc.fontSize(18).text('Competitor Analysis', 50, 50);
    // Add competitor comparison data
    doc.addPage();
  }

  private async addCustomContent(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    doc.fontSize(18).text('Custom Report', 50, 50);
    // Add custom metrics based on params.metrics
    doc.addPage();
  }

  private addRecommendations(doc: InstanceType<typeof PDFDocument>, params: ReportParams) {
    doc.fontSize(18).text('Recommendations', 50, 50);
    doc.fontSize(12).text('1. Continue monitoring keyword rankings weekly', 50, 100);
    doc.fontSize(12).text('2. Fix critical technical SEO issues', 50, 130);
    doc.fontSize(12).text('3. Build more high-authority backlinks', 50, 160);
  }

  private addFooter(doc: InstanceType<typeof PDFDocument>) {
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      doc.fontSize(8)
        .text(
          `Page ${i + 1} of ${pageCount} | Generated by AutoSEO`,
          50,
          doc.page.height - 30,
          { align: 'center' }
        );
    }
  }

  private async saveReportToStorage(reportId: string, pdfBuffer: Buffer, params: ReportParams) {
    try {
      const fileName = `reports/${params.userId}/${reportId}.pdf`;
      
      const { data, error } = await supabase.storage
        .from('reports')
        .upload(fileName, pdfBuffer, {
          contentType: 'application/pdf',
          upsert: true,
        });

      if (error) {
        throw error;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('reports')
        .getPublicUrl(fileName);

      await db.update('reports', {
        where: { id: reportId },
        data: {
          status: 'completed',
          file_url: publicUrl,
        },
      });

      logger.info(`Report ${reportId} generated successfully`);
    } catch (error) {
      logger.error('Failed to save report to storage:', error);
      await db.update('reports', {
        where: { id: reportId },
        data: { status: 'failed' },
      });
    }
  }

  async getReports(userId: string, filters?: {
    websiteId?: string;
    type?: string;
    limit?: number;
    offset?: number;
  }) {
    let query = db.findMany('reports', {
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });

    const reports = await query;
    
    // Apply filters
    let filtered = reports;
    if (filters?.websiteId) {
      filtered = filtered.filter((r: any) => r.website_id === filters.websiteId);
    }
    if (filters?.type) {
      filtered = filtered.filter((r: any) => r.type === filters.type);
    }

    // Apply pagination
    const limit = filters?.limit || 20;
    const offset = filters?.offset || 0;
    const paginated = filtered.slice(offset, offset + limit);

    return {
      reports: paginated,
      total: filtered.length,
      limit,
      offset,
    };
  }

  async getReport(userId: string, reportId: string) {
    const report = await db.findUnique('reports', {
      where: { id: reportId },
    });

    if (!report || (report as any).user_id !== userId) {
      throw new Error('Report not found');
    }

    return report;
  }

  async deleteReport(userId: string, reportId: string) {
    const report = await db.findUnique('reports', {
      where: { id: reportId },
    });

    if (!report || (report as any).user_id !== userId) {
      throw new Error('Report not found');
    }

    // Delete from storage if exists
    if ((report as any).file_url) {
      const fileName = `reports/${userId}/${reportId}.pdf`;
      await supabase.storage.from('reports').remove([fileName]);
    }

    await db.delete('reports', {
      where: { id: reportId },
    });

    return { message: 'Report deleted successfully' };
  }

  async regenerateReport(userId: string, reportId: string) {
    const report = await db.findUnique('reports', {
      where: { id: reportId },
    });

    if (!report || (report as any).user_id !== userId) {
      throw new Error('Report not found');
    }

    // Generate new report with same parameters
    const params: ReportParams = {
      userId,
      websiteId: (report as any).website_id,
      reportType: (report as any).type as ReportType,
      dateRange: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        end: new Date().toISOString(),
      },
      template: (report as any).template as ReportTemplate,
      title: (report as any).title,
    };

    return await this.generateReport(params);
  }
}
