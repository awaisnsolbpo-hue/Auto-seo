import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import db from '../utils/supabase';
import logger from '../utils/logger';
import { automationScheduler } from '../services/automation-scheduler.service';

export const getAutomations = async (req: AuthRequest, res: Response) => {
  try {
    const automations = await db.findMany('automations', {
      where: { user_id: req.userId },
      orderBy: { created_at: 'desc' },
    });

    const automationsWithRuns = [];
    for (const automation of automations) {
      const runs = await db.findMany('automation_runs', {
        where: { automation_id: automation.id },
        orderBy: { started_at: 'desc' },
        take: 10,
      });
      
      automationsWithRuns.push({
        ...automation,
        runs,
      });
    }

    res.json(automationsWithRuns);
  } catch (error) {
    logger.error('Get automations error:', error);
    res.status(500).json({ message: 'Failed to fetch automations' });
  }
};

export const getAutomation = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const automation = await db.findFirst('automations', {
      where: { id, user_id: req.userId },
    });

    if (!automation) {
      return res.status(404).json({ message: 'Automation not found' });
    }

    const runs = await db.findMany('automation_runs', {
      where: { automation_id: id },
      orderBy: { started_at: 'desc' },
      take: 50,
    });

    res.json({ ...automation, runs });
  } catch (error) {
    logger.error('Get automation error:', error);
    res.status(500).json({ message: 'Failed to fetch automation' });
  }
};

export const createAutomation = async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, type, config, schedule } = req.body;

    if (!name || !type || !schedule) {
      return res.status(400).json({ message: 'Missing required fields: name, type, schedule' });
    }

    const automation = await db.create('automations', {
      data: {
        user_id: req.userId!,
        name,
        description: description || `${type} automation - ${schedule}`,
        type,
        config: config || {},
        schedule,
        is_active: true,
        last_run: null,
        next_run: null,
      },
    });

    await automationScheduler.scheduleAutomation(automation.id);

    res.status(201).json(automation);
  } catch (error) {
    logger.error('Create automation error:', error);
    res.status(500).json({ message: 'Failed to create automation' });
  }
};

export const updateAutomation = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, config, schedule, isActive } = req.body;

    const existing = await db.findFirst('automations', {
      where: { id, user_id: req.userId },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Automation not found' });
    }

    await db.update('automations', {
      where: { id },
      data: {
        name: name || existing.name,
        description: description || existing.description,
        config: config || existing.config,
        schedule: schedule || existing.schedule,
        is_active: isActive !== undefined ? isActive : existing.is_active,
      },
    });

    if (isActive) {
      await automationScheduler.scheduleAutomation(id);
    } else {
      await automationScheduler.cancelAutomation(id);
    }

    res.json({ message: 'Automation updated successfully' });
  } catch (error) {
    logger.error('Update automation error:', error);
    res.status(500).json({ message: 'Failed to update automation' });
  }
};

export const deleteAutomation = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    
    const existing = await db.findFirst('automations', {
      where: { id, user_id: req.userId },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Automation not found' });
    }

    await automationScheduler.cancelAutomation(id);

    await db.deleteMany('automations', {
      where: { id, user_id: req.userId },
    });

    res.json({ message: 'Automation deleted successfully' });
  } catch (error) {
    logger.error('Delete automation error:', error);
    res.status(500).json({ message: 'Failed to delete automation' });
  }
};

export const runAutomation = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const automation = await db.findFirst('automations', {
      where: { id, user_id: req.userId },
    });

    if (!automation) {
      return res.status(404).json({ message: 'Automation not found' });
    }

    // The scheduler will create the run record with status 'running'
    automationScheduler.runAutomationManually(id).catch(err => {
      logger.error('Manual automation run failed:', err);
    });

    res.json({ 
      status: 'running',
      message: 'Automation started'
    });
  } catch (error) {
    logger.error('Run automation error:', error);
    res.status(500).json({ message: 'Failed to run automation' });
  }
};
