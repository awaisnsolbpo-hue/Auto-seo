import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { ReportsService } from '../services/reports.service';
import logger from '../utils/logger';

const reportsService = new ReportsService();

export const generateReport = async (req: AuthRequest, res: Response) => {
  try {
    const result = await reportsService.generateReport({
      userId: req.userId!,
      websiteId: req.body.websiteId,
      reportType: req.body.reportType,
      dateRange: req.body.dateRange,
      metrics: req.body.metrics,
      template: req.body.template,
      title: req.body.title,
    });
    res.json(result);
  } catch (error: any) {
    logger.error('Generate report error:', error);
    res.status(400).json({ message: error.message || 'Failed to generate report' });
  }
};

export const getReports = async (req: AuthRequest, res: Response) => {
  try {
    const result = await reportsService.getReports(req.userId!, {
      websiteId: req.query.websiteId as string,
      type: req.query.type as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
    });
    res.json(result);
  } catch (error: any) {
    logger.error('Get reports error:', error);
    res.status(500).json({ message: error.message || 'Failed to get reports' });
  }
};

export const getReport = async (req: AuthRequest, res: Response) => {
  try {
    const report = await reportsService.getReport(req.userId!, req.params.id);
    res.json(report);
  } catch (error: any) {
    logger.error('Get report error:', error);
    res.status(404).json({ message: error.message || 'Report not found' });
  }
};

export const downloadReport = async (req: AuthRequest, res: Response) => {
  try {
    const report = await reportsService.getReport(req.userId!, req.params.id);
    const fileUrl = (report as any).file_url;
    
    if (!fileUrl) {
      return res.status(404).json({ message: 'Report file not found' });
    }

    // Redirect to the file URL or fetch and stream
    res.redirect(fileUrl);
  } catch (error: any) {
    logger.error('Download report error:', error);
    res.status(404).json({ message: error.message || 'Report not found' });
  }
};

export const deleteReport = async (req: AuthRequest, res: Response) => {
  try {
    const result = await reportsService.deleteReport(req.userId!, req.params.id);
    res.json(result);
  } catch (error: any) {
    logger.error('Delete report error:', error);
    res.status(400).json({ message: error.message || 'Failed to delete report' });
  }
};

export const regenerateReport = async (req: AuthRequest, res: Response) => {
  try {
    const result = await reportsService.regenerateReport(req.userId!, req.params.id);
    res.json(result);
  } catch (error: any) {
    logger.error('Regenerate report error:', error);
    res.status(400).json({ message: error.message || 'Failed to regenerate report' });
  }
};
