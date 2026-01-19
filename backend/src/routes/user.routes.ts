import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as userController from '../controllers/user.controller';
import { validate } from '../middleware/validation.middleware';
import { z } from 'zod';

const router = Router();

router.use(authMiddleware);

const updateProfileSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email().optional(),
  timezone: z.string().optional(),
  language: z.string().optional(),
  bio: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const notificationPreferencesSchema = z.object({
  preferences: z.array(z.object({
    type: z.string(),
    emailEnabled: z.boolean(),
    inAppEnabled: z.boolean(),
    pushEnabled: z.boolean(),
    threshold: z.number().optional(),
  })),
});

const addApiKeySchema = z.object({
  serviceName: z.string(),
  apiKey: z.string().min(1),
});

router.get('/profile', userController.getProfile);
router.put('/profile', validate(updateProfileSchema), userController.updateProfile);
router.post('/profile/avatar', userController.uploadAvatar);
router.post('/change-password', validate(changePasswordSchema), userController.changePassword);
router.get('/notification-preferences', userController.getNotificationPreferences);
router.put('/notification-preferences', validate(notificationPreferencesSchema), userController.updateNotificationPreferences);
router.get('/api-keys', userController.getApiKeys);
router.post('/api-keys', validate(addApiKeySchema), userController.addApiKey);
router.delete('/api-keys/:service', userController.deleteApiKey);
router.post('/api-keys/:service/test', userController.testApiKey);

export default router;
