import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { validate } from '../middleware/validation.middleware';
import { z } from 'zod';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string(),
  lastName: z.string(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

const refreshSchema = z.object({
  refreshToken: z.string(),
});

const sendVerificationSchema = z.object({
  userId: z.string().uuid(),
});

router.post('/register', validate(registerSchema), authController.register);
router.post('/login', validate(loginSchema), authController.login);
router.post('/refresh', validate(refreshSchema), authController.refreshAccessToken);
router.post('/logout', validate(refreshSchema), authController.logout);
router.post('/send-verification', validate(sendVerificationSchema), authController.sendVerification);
router.post('/verify-email/:token', authController.verifyEmail);

export default router;
