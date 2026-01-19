import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { UserService } from '../services/user.service';
import logger from '../utils/logger';
import multer from 'multer';

const userService = new UserService();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await userService.getProfile(req.userId!);
    res.json(profile);
  } catch (error: any) {
    logger.error('Get profile error:', error);
    res.status(500).json({ message: error.message || 'Failed to get profile' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    const profile = await userService.updateProfile(req.userId!, req.body);
    res.json(profile);
  } catch (error: any) {
    logger.error('Update profile error:', error);
    res.status(400).json({ message: error.message || 'Failed to update profile' });
  }
};

export const uploadAvatar = [
  upload.single('avatar'),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const avatarUrl = await userService.uploadAvatar(req.userId!, req.file);
      res.json({ avatarUrl });
    } catch (error: any) {
      logger.error('Upload avatar error:', error);
      res.status(500).json({ message: error.message || 'Failed to upload avatar' });
    }
  },
];

export const changePassword = async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const result = await userService.changePassword(req.userId!, currentPassword, newPassword);
    res.json(result);
  } catch (error: any) {
    logger.error('Change password error:', error);
    res.status(400).json({ message: error.message || 'Failed to change password' });
  }
};

export const getNotificationPreferences = async (req: AuthRequest, res: Response) => {
  try {
    const preferences = await userService.getNotificationPreferences(req.userId!);
    res.json(preferences);
  } catch (error: any) {
    logger.error('Get notification preferences error:', error);
    res.status(500).json({ message: error.message || 'Failed to get notification preferences' });
  }
};

export const updateNotificationPreferences = async (req: AuthRequest, res: Response) => {
  try {
    const preferences = await userService.updateNotificationPreferences(req.userId!, req.body.preferences);
    res.json(preferences);
  } catch (error: any) {
    logger.error('Update notification preferences error:', error);
    res.status(400).json({ message: error.message || 'Failed to update notification preferences' });
  }
};

export const getApiKeys = async (req: AuthRequest, res: Response) => {
  try {
    const keys = await userService.getApiKeys(req.userId!);
    res.json(keys);
  } catch (error: any) {
    logger.error('Get API keys error:', error);
    res.status(500).json({ message: error.message || 'Failed to get API keys' });
  }
};

export const addApiKey = async (req: AuthRequest, res: Response) => {
  try {
    const { serviceName, apiKey } = req.body;
    const key = await userService.addApiKey(req.userId!, serviceName, apiKey);
    res.json({ message: 'API key added successfully', key });
  } catch (error: any) {
    logger.error('Add API key error:', error);
    res.status(400).json({ message: error.message || 'Failed to add API key' });
  }
};

export const deleteApiKey = async (req: AuthRequest, res: Response) => {
  try {
    const { service } = req.params;
    const result = await userService.deleteApiKey(req.userId!, service);
    res.json(result);
  } catch (error: any) {
    logger.error('Delete API key error:', error);
    res.status(400).json({ message: error.message || 'Failed to delete API key' });
  }
};

export const testApiKey = async (req: AuthRequest, res: Response) => {
  try {
    const { service } = req.params;
    const isValid = await userService.testApiKey(req.userId!, service);
    res.json({ valid: isValid });
  } catch (error: any) {
    logger.error('Test API key error:', error);
    res.status(400).json({ message: error.message || 'Failed to test API key', valid: false });
  }
};
