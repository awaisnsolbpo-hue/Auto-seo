import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import logger from '../utils/logger';

const authService = new AuthService();

export const register = async (req: Request, res: Response) => {
  try {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  } catch (error: any) {
    logger.error('Registration error:', error);
    res.status(400).json({ message: error.message || 'Registration failed' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    res.json(result);
  } catch (error: any) {
    logger.error('Login error:', error);
    res.status(401).json({ message: error.message || 'Login failed' });
  }
};

export const refreshAccessToken = async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    const result = await authService.refreshAccessToken(refreshToken);
    res.json(result);
  } catch (error: any) {
    logger.error('Token refresh error:', error);
    res.status(401).json({ message: error.message || 'Token refresh failed' });
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout(refreshToken);
    res.json({ message: 'Logged out successfully' });
  } catch (error: any) {
    logger.error('Logout error:', error);
    res.status(500).json({ message: 'Logout failed' });
  }
};

export const sendVerification = async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;
    const result = await authService.sendVerificationEmail(userId);
    res.json(result);
  } catch (error: any) {
    logger.error('Send verification error:', error);
    res.status(400).json({ message: error.message || 'Failed to send verification email' });
  }
};

export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const result = await authService.verifyEmail(token);
    res.json(result);
  } catch (error: any) {
    logger.error('Verify email error:', error);
    res.status(400).json({ message: error.message || 'Email verification failed' });
  }
};