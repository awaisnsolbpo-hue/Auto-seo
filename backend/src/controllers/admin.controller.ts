import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import db from '../utils/supabase';
import logger from '../utils/logger';

// Check if user is admin
const isAdmin = async (userId: string): Promise<boolean> => {
  const user = await db.findUnique('users', { where: { id: userId } }) as any;
  return user?.subscription_plan === 'admin' || user?.metadata?.is_admin === true;
};

export const getDashboardStats = async (req: AuthRequest, res: Response) => {
  try {
    if (!(await isAdmin(req.userId!))) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const [
      totalUsers,
      totalWebsites,
      totalKeywords,
      totalBacklinks,
      recentUsers,
    ] = await Promise.all([
      db.findMany('users', {}).then((users: any[]) => users.length),
      db.findMany('websites', {}).then((websites: any[]) => websites.length),
      db.findMany('keywords', {}).then((keywords: any[]) => keywords.length),
      db.findMany('backlinks', {}).then((backlinks: any[]) => backlinks.length),
      db.findMany('users', {
        orderBy: { created_at: 'desc' },
        take: 10,
      }),
    ]);

    res.json({
      total_users: totalUsers,
      total_websites: totalWebsites,
      total_keywords: totalKeywords,
      total_backlinks: totalBacklinks,
      recent_users: recentUsers,
    });
  } catch (error: any) {
    logger.error('Admin dashboard stats error:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch admin stats' });
  }
};

export const getAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    if (!(await isAdmin(req.userId!))) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { page = 1, limit = 50, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let users = await db.findMany('users', {
      orderBy: { created_at: 'desc' },
    }) as any[];

    // Apply search filter
    if (search) {
      const searchLower = (search as string).toLowerCase();
      users = users.filter(
        (u: any) =>
          u.email?.toLowerCase().includes(searchLower) ||
          u.first_name?.toLowerCase().includes(searchLower) ||
          u.last_name?.toLowerCase().includes(searchLower)
      );
    }

    const paginated = users.slice(offset, offset + Number(limit));

    res.json({
      users: paginated,
      total: users.length,
      page: Number(page),
      limit: Number(limit),
    });
  } catch (error: any) {
    logger.error('Get all users error:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch users' });
  }
};

export const updateUser = async (req: AuthRequest, res: Response) => {
  try {
    if (!(await isAdmin(req.userId!))) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { userId } = req.params;
    const updates = req.body;

    await db.update('users', {
      where: { id: userId },
      data: updates,
    });

    res.json({ message: 'User updated successfully' });
  } catch (error: any) {
    logger.error('Update user error:', error);
    res.status(500).json({ message: error.message || 'Failed to update user' });
  }
};

export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    if (!(await isAdmin(req.userId!))) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { userId } = req.params;

    await db.deleteMany('users', {
      where: { id: userId },
    });

    res.json({ message: 'User deleted successfully' });
  } catch (error: any) {
    logger.error('Delete user error:', error);
    res.status(500).json({ message: error.message || 'Failed to delete user' });
  }
};

export const getSystemLogs = async (req: AuthRequest, res: Response) => {
  try {
    if (!(await isAdmin(req.userId!))) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const { limit = 100 } = req.query;

    // Get activity logs
    const logs = await db.findMany('activity_logs', {
      orderBy: { created_at: 'desc' },
      take: Number(limit),
    });

    res.json(logs);
  } catch (error: any) {
    logger.error('Get system logs error:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch logs' });
  }
};
