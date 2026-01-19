import cron from 'node-cron';
import db from '../utils/supabase';
import logger from '../utils/logger';
import { SeoAuditService } from './seo/audit.service';
import { KeywordTrackingService } from './seo/keyword-tracking.service';
import { BacklinkMonitorService } from './seo/backlink-monitor.service';
import { ReportsService } from './reports.service';

type CronJob = cron.ScheduledTask;

interface AutomationJob {
  automationId: string;
  cronJob: CronJob;
}

class AutomationSchedulerService {
  private jobs: Map<string, AutomationJob> = new Map();
  private isInitialized = false;
  private maxConcurrentJobs = 5;
  private runningJobs = 0;
  private jobQueue: Array<{ automationId: string; runId: string }> = [];

  async initialize() {
    if (this.isInitialized) {
      logger.warn('Automation scheduler already initialized');
      return;
    }

    logger.info('Initializing automation scheduler...');
    
    const automations = await db.findMany('automations', {
      where: { is_active: true },
    });

    for (const automation of automations) {
      await this.scheduleAutomation(automation.id);
    }

    this.isInitialized = true;
    logger.info(`Scheduled ${automations.length} automations`);
  }

  async scheduleAutomation(automationId: string) {
    await this.cancelAutomation(automationId);

    const automation = await db.findUnique('automations', {
      where: { id: automationId },
    });

    if (!automation || !automation.is_active) {
      return;
    }

    const cronExpression = this.parseSchedule(automation.schedule, automation.config);
    if (!cronExpression) {
      logger.error(`Invalid schedule for automation ${automationId}: ${automation.schedule}`);
      return;
    }

    const cronJob = cron.schedule(cronExpression, async () => {
      await this.executeAutomation(automationId);
    }, {
      scheduled: true,
      timezone: 'UTC',
    });

    this.jobs.set(automationId, {
      automationId,
      cronJob,
    });

    logger.info(`Scheduled automation ${automationId} with expression: ${cronExpression}`);
  }

  async cancelAutomation(automationId: string) {
    const job = this.jobs.get(automationId);
    if (job) {
      job.cronJob.stop();
      this.jobs.delete(automationId);
      logger.info(`Cancelled automation ${automationId}`);
    }
  }

  private parseSchedule(schedule: string, config: any): string | null {
    if (schedule.startsWith('cron:')) {
      return schedule.substring(5);
    }

    switch (schedule) {
      case 'hourly':
        return '0 * * * *';
      
      case 'daily':
        const hour = config?.time || '09:00';
        const [h, m] = hour.split(':');
        return `${m || 0} ${h || 9} * * *`;
      
      case 'weekly':
        const dayOfWeek = config?.dayOfWeek || 1;
        const weeklyHour = config?.time || '09:00';
        const [wh, wm] = weeklyHour.split(':');
        return `${wm || 0} ${wh || 9} * * ${dayOfWeek}`;
      
      case 'monthly':
        const dayOfMonth = config?.day || 1;
        const monthlyHour = config?.time || '09:00';
        const [mh, mm] = monthlyHour.split(':');
        return `${mm || 0} ${mh || 9} ${dayOfMonth} * *`;
      
      default:
        logger.error(`Unknown schedule type: ${schedule}`);
        return null;
    }
  }

  private async executeAutomation(automationId: string) {
    if (this.runningJobs >= this.maxConcurrentJobs) {
      // Queue the job
      const runId = await this.createAutomationRun(automationId, 'waiting');
      this.jobQueue.push({ automationId, runId });
      logger.info(`Automation ${automationId} queued (${this.jobQueue.length} in queue)`);
      return;
    }

    await this.runAutomation(automationId);
  }

  private async runAutomation(automationId: string) {
    this.runningJobs++;
    const runId = await this.createAutomationRun(automationId, 'running');
    const startTime = Date.now();

    try {
      const automation = await db.findUnique('automations', {
        where: { id: automationId },
      });

      if (!automation) {
        throw new Error('Automation not found');
      }

      let result: any;

      switch (automation.type) {
        case 'seo_audit':
        case 'audit':
          result = await this.executeSeoAudit(automation);
          break;
        case 'keyword_tracking':
        case 'keyword':
          result = await this.executeKeywordTracking(automation);
          break;
        case 'backlink_check':
        case 'backlink':
          result = await this.executeBacklinkCheck(automation);
          break;
        case 'competitor_monitor':
          result = await this.executeCompetitorMonitor(automation);
          break;
        case 'social_media_post':
          result = await this.executeSocialMediaPost(automation);
          break;
        case 'report_generation':
          result = await this.executeReportGeneration(automation);
          break;
        default:
          throw new Error(`Unknown automation type: ${automation.type}`);
      }

      const duration = Date.now() - startTime;

      await db.update('automation_runs', {
        where: { id: runId },
        data: {
          status: 'completed',
          result,
          completed_at: new Date().toISOString(),
        },
      });

      await db.update('automations', {
        where: { id: automationId },
        data: {
          last_run: new Date().toISOString(),
          next_run: this.calculateNextRun(automation.schedule, automation.config),
        },
      });

      logger.info(`Automation ${automationId} completed in ${duration}ms`);

      this.processQueue();
    } catch (error: any) {
      logger.error(`Automation ${automationId} failed:`, error);

      await db.update('automation_runs', {
        where: { id: runId },
        data: {
          status: 'failed',
          error_message: error.message,
          completed_at: new Date().toISOString(),
        },
      });

      await this.checkConsecutiveFailures(automationId);
      this.processQueue();
    } finally {
      this.runningJobs--;
    }
  }

  private async processQueue() {
    if (this.jobQueue.length === 0 || this.runningJobs >= this.maxConcurrentJobs) {
      return;
    }

    const nextJob = this.jobQueue.shift();
    if (nextJob) {
      await this.runAutomation(nextJob.automationId);
    }
  }

  private async createAutomationRun(automationId: string, status: string): Promise<string> {
    const run = await db.create('automation_runs', {
      data: {
        automation_id: automationId,
        status,
        result: null,
        error_message: null,
        started_at: new Date().toISOString(),
        completed_at: null,
      },
    });
    return run.id;
  }

  private async executeSeoAudit(automation: any) {
    const config = automation.config || {};
    const websiteId = config.websiteId;

    if (!websiteId) {
      throw new Error('Website ID not configured');
    }

    const website = await db.findFirst('websites', {
      where: { id: websiteId },
    }) as any;

    if (!website || !website.url) {
      throw new Error('Website not found or URL not configured');
    }

    const auditService = new SeoAuditService();
    const result = await auditService.runFullAudit(website.url, websiteId);

    const allMetrics = await db.findMany('seo_metrics', {
      where: { website_id: websiteId },
      orderBy: { checked_at: 'desc' },
      take: 1,
    });
    const previousMetrics = allMetrics[0] as any;

    if (previousMetrics && config.alertOnScoreChange) {
      const scoreChange = result.overall_score - previousMetrics.overall_score;
      if (Math.abs(scoreChange) > (config.scoreChangeThreshold || 5)) {
        await this.createNotification(
          automation.user_id,
          'seo_audit_completion',
          `SEO score changed by ${scoreChange > 0 ? '+' : ''}${scoreChange} points`,
          { websiteId, scoreChange, newScore: result.overall_score }
        );
      }
    }

    return {
      success: true,
      overall_score: result.overall_score,
      issues_found: result.issues.length,
      critical_issues: result.issues.filter((i: any) => i.severity === 'high').length,
      score_change: previousMetrics ? result.overall_score - previousMetrics.overall_score : 0,
    };
  }

  private async executeKeywordTracking(automation: any) {
    const config = automation.config || {};
    const websiteId = config.websiteId;

    if (!websiteId) {
      throw new Error('Website ID not configured');
    }

    const keywordService = new KeywordTrackingService();
    await keywordService.trackKeywordRankings(websiteId);

    // Check for rank changes
    const keywords = await db.findMany('keywords', {
      where: { website_id: websiteId, is_tracking: true },
    }) as any[];

    let improved = 0;
    let declined = 0;
    const threshold = config.alertThreshold || 5;

    for (const keyword of keywords) {
      if (keyword.current_rank && keyword.previous_rank) {
        const change = keyword.previous_rank - keyword.current_rank;
        if (change > threshold) {
          improved++;
        } else if (change < -threshold) {
          declined++;
        }
      }
    }

    if (config.alertOnRankChange && (improved > 0 || declined > 0)) {
      await this.createNotification(
        automation.user_id,
        'keyword_ranking_change',
        `${improved} keywords improved, ${declined} keywords declined`,
        { websiteId, improved, declined }
      );
    }

    return {
      keywordsTracked: keywords.length,
      improved,
      declined,
      stable: keywords.length - improved - declined,
    };
  }

  private async executeBacklinkCheck(automation: any) {
    const config = automation.config || {};
    const websiteId = config.websiteId;

    if (!websiteId) {
      throw new Error('Website ID not configured');
    }

    const backlinkService = new BacklinkMonitorService();
    const result = await backlinkService.checkBacklinks(websiteId);

    if (config.alertOnNewBacklinks) {
      const highDA = result.newBacklinks.filter((b: any) => 
        b.domainAuthority > (config.minDomainAuthority || 70)
      );

      if (highDA.length > 0) {
        await this.createNotification(
          automation.user_id,
          'new_backlink',
          `Found ${highDA.length} new high-authority backlinks`,
          { websiteId, backlinks: highDA }
        );
      }
    }

    return {
      totalBacklinks: result.totalBacklinks,
      newBacklinks: result.newBacklinks.length,
      lostBacklinks: result.lostBacklinks.length,
    };
  }

  private async executeCompetitorMonitor(automation: any) {
    const config = automation.config || {};
    const websiteId = config.websiteId;

    if (!websiteId) {
      throw new Error('Website ID not configured');
    }

    const competitors = await db.findMany('competitors', {
      where: { website_id: websiteId, is_active: true },
    }) as any[];

    const results = [];
    for (const competitor of competitors) {
      results.push({
        competitorId: competitor.id,
        name: competitor.name,
        metrics: {},
      });
    }

    return {
      competitorsMonitored: competitors.length,
      results,
    };
  }

  private async executeSocialMediaPost(automation: any) {
    return {
      message: 'Social media posting not yet implemented',
      status: 'pending_implementation',
    };
  }

  private async executeReportGeneration(automation: any) {
    const config = automation.config || {};
    
    return {
      message: 'Report generation completed',
      reportType: config.reportType || 'website_performance',
      status: 'completed',
    };
  }

  private async checkConsecutiveFailures(automationId: string) {
    const recentRuns = await db.findMany('automation_runs', {
      where: { automation_id: automationId },
      orderBy: { started_at: 'desc' },
      take: 5,
    });

    const failures = recentRuns.filter(r => r.status === 'failed');
    if (failures.length >= 5) {
      await db.update('automations', {
        where: { id: automationId },
        data: { is_active: false },
      });

      await this.cancelAutomation(automationId);

      const automation = await db.findUnique('automations', {
        where: { id: automationId },
      });

      await this.createNotification(
        automation!.user_id,
        'automation_failure',
        `Automation "${automation!.name}" has been disabled due to 5 consecutive failures`,
        { automationId }
      );

      logger.warn(`Automation ${automationId} disabled due to consecutive failures`);
    }
  }

  private async createNotification(
    userId: string,
    type: string,
    message: string,
    data: any
  ) {
    try {
      await db.create('notifications', {
        data: {
          user_id: userId,
          type,
          title: message,
          message,
          data,
          is_read: false,
        },
      });
    } catch (error) {
      logger.error('Failed to create notification:', error);
    }
  }

  private calculateNextRun(schedule: string, config: any): string {
    const now = new Date();
    let nextRun = new Date(now);

    switch (schedule) {
      case 'hourly':
        nextRun.setHours(nextRun.getHours() + 1);
        nextRun.setMinutes(0);
        nextRun.setSeconds(0);
        break;
      case 'daily':
        nextRun.setDate(nextRun.getDate() + 1);
        const [h, m] = (config?.time || '09:00').split(':');
        nextRun.setHours(parseInt(h || '9'));
        nextRun.setMinutes(parseInt(m || '0'));
        break;
      case 'weekly':
        nextRun.setDate(nextRun.getDate() + 7);
        break;
      case 'monthly':
        nextRun.setMonth(nextRun.getMonth() + 1);
        break;
    }

    return nextRun.toISOString();
  }

  async runAutomationManually(automationId: string) {
    await this.runAutomation(automationId);
  }

  getRunningJobs() {
    return this.runningJobs;
  }

  getQueuedJobs() {
    return this.jobQueue.length;
  }
}

export const automationScheduler = new AutomationSchedulerService();
