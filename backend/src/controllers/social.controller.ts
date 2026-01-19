import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { SocialMediaService } from '../services/social-media.service';
import { SocialContentGeneratorService } from '../services/social-content-generator.service';
import { FacebookService } from '../services/social/facebook.service';
import { TwitterService } from '../services/social/twitter.service';
import { LinkedInService } from '../services/social/linkedin.service';
import { InstagramService } from '../services/social/instagram.service';
import logger from '../utils/logger';

const socialMediaService = new SocialMediaService();
const contentGenerator = new SocialContentGeneratorService();

export const getPlatforms = async (req: AuthRequest, res: Response) => {
  try {
    const platforms = [
      { id: 'facebook', name: 'Facebook', icon: 'facebook', color: '#1877f2' },
      { id: 'instagram', name: 'Instagram', icon: 'instagram', color: '#e4405f' },
      { id: 'twitter', name: 'Twitter/X', icon: 'twitter', color: '#1da1f2' },
      { id: 'linkedin', name: 'LinkedIn', icon: 'linkedin', color: '#0077b5' },
      { id: 'pinterest', name: 'Pinterest', icon: 'pinterest', color: '#bd081c' },
      { id: 'tiktok', name: 'TikTok', icon: 'tiktok', color: '#000000' },
    ];
    res.json(platforms);
  } catch (error: any) {
    logger.error('Get platforms error:', error);
    res.status(500).json({ message: 'Failed to get platforms' });
  }
};

export const getAccounts = async (req: AuthRequest, res: Response) => {
  try {
    const accounts = await socialMediaService.getConnectedAccounts(req.userId!);
    res.json(accounts);
  } catch (error: any) {
    logger.error('Get accounts error:', error);
    res.status(500).json({ message: error.message || 'Failed to get accounts' });
  }
};

export const connectAccount = async (req: AuthRequest, res: Response) => {
  try {
    const { platform } = req.body;
    
    let authUrl = '';
    switch (platform) {
      case 'facebook':
        authUrl = FacebookService.getAuthUrl(req.userId!);
        break;
      case 'twitter':
        authUrl = TwitterService.getAuthUrl(req.userId!);
        break;
      case 'linkedin':
        authUrl = LinkedInService.getAuthUrl(req.userId!);
        break;
      case 'instagram':
        authUrl = InstagramService.getAuthUrl(req.userId!);
        break;
      default:
        return res.status(400).json({ message: 'Invalid platform' });
    }

    res.json({ auth_url: authUrl });
  } catch (error: any) {
    logger.error('Connect account error:', error);
    res.status(400).json({ message: error.message || 'Failed to connect account' });
  }
};

export const handleOAuthCallback = async (req: AuthRequest, res: Response) => {
  try {
    const { platform } = req.params;
    const { code, state } = req.query;

    if (!code || !state) {
      return res.status(400).send('Missing OAuth parameters');
    }

    const userId = JSON.parse(Buffer.from(state as string, 'base64').toString()).userId;
    let account;

    switch (platform) {
      case 'facebook':
        account = await FacebookService.handleCallback(code as string, userId);
        break;
      case 'twitter':
        account = await TwitterService.handleCallback(code as string, userId);
        break;
      case 'linkedin':
        account = await LinkedInService.handleCallback(code as string, userId);
        break;
      case 'instagram':
        account = await InstagramService.handleCallback(code as string, userId);
        break;
      default:
        return res.status(400).send('Invalid platform');
    }

    // Save account to database
    const savedAccount = await socialMediaService.saveAccount(userId, account);
    
    // Redirect to frontend
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    res.redirect(`${frontendUrl}/social?connected=${platform}&success=true`);
  } catch (error: any) {
    logger.error('OAuth callback error:', error);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    res.redirect(`${frontendUrl}/social?error=${encodeURIComponent(error.message)}`);
  }
};

export const disconnectAccount = async (req: AuthRequest, res: Response) => {
  try {
    const { accountId } = req.params;
    const result = await socialMediaService.disconnectAccount(req.userId!, accountId);
    res.json(result);
  } catch (error: any) {
    logger.error('Disconnect account error:', error);
    res.status(400).json({ message: error.message || 'Failed to disconnect account' });
  }
};

export const generateContent = async (req: AuthRequest, res: Response) => {
  try {
    const result = await contentGenerator.generateContent(req.body);
    res.json(result);
  } catch (error: any) {
    logger.error('Generate content error:', error);
    res.status(400).json({ message: error.message || 'Failed to generate content' });
  }
};

export const createPost = async (req: AuthRequest, res: Response) => {
  try {
    const post = await socialMediaService.createPost(req.userId!, req.body);
    res.json(post);
  } catch (error: any) {
    logger.error('Create post error:', error);
    res.status(400).json({ message: error.message || 'Failed to create post' });
  }
};

export const getPosts = async (req: AuthRequest, res: Response) => {
  try {
    const posts = await socialMediaService.getPosts(req.userId!, {
      websiteId: req.query.websiteId as string,
      platform: req.query.platform as string,
      status: req.query.status as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
    });
    res.json(posts);
  } catch (error: any) {
    logger.error('Get posts error:', error);
    res.status(500).json({ message: error.message || 'Failed to get posts' });
  }
};

export const getAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const analytics = await socialMediaService.getAnalytics(req.userId!, {
      websiteId: req.query.websiteId as string,
      platform: req.query.platform as string,
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
    });
    res.json(analytics);
  } catch (error: any) {
    logger.error('Get analytics error:', error);
    res.status(500).json({ message: error.message || 'Failed to get analytics' });
  }
};
