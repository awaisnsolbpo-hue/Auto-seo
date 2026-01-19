import axios from 'axios';
import db from '../utils/supabase';
import logger from '../utils/logger';
import { SocialContentGeneratorService } from './social-content-generator.service';

export class SocialMediaService {
  private contentGenerator = new SocialContentGeneratorService();

  async connectAccount(userId: string, platform: string, authCode: string) {
    // OAuth flow implementation per platform
    // This is a simplified version - in production, implement full OAuth 2.0 flow
    
    try {
      const tokens = await this.exchangeCodeForTokens(platform, authCode);
      
      // Get user profile
      const profile = await this.getUserProfile(platform, tokens.access_token);
      
      // Store account
      const existing = await db.findFirst('social_accounts', {
        where: {
          user_id: userId,
          platform,
          platform_user_id: profile.id,
        },
      }) as any;

      if (existing) {
        return await db.update('social_accounts', {
          where: { id: existing.id },
          data: {
            access_token: this.encryptToken(tokens.access_token),
            refresh_token: tokens.refresh_token ? this.encryptToken(tokens.refresh_token) : null,
            token_expiry: tokens.expires_at ? new Date(tokens.expires_at).toISOString() : null,
            profile_data: profile,
            status: 'connected',
            last_sync_at: new Date().toISOString(),
          },
        });
      }

      return await db.create('social_accounts', {
        data: {
          user_id: userId,
          platform,
          platform_user_id: profile.id,
          access_token: this.encryptToken(tokens.access_token),
          refresh_token: tokens.refresh_token ? this.encryptToken(tokens.refresh_token) : null,
          token_expiry: tokens.expires_at ? new Date(tokens.expires_at).toISOString() : null,
          profile_data: profile,
          status: 'connected',
        },
      });
    } catch (error: any) {
      logger.error(`Failed to connect ${platform} account:`, error);
      throw new Error(`Failed to connect ${platform} account: ${error.message}`);
    }
  }

  async saveAccount(userId: string, accountData: any) {
    const existing = await db.findFirst('social_accounts', {
      where: {
        user_id: userId,
        platform: accountData.platform,
        platform_user_id: accountData.platform_user_id,
      },
    }) as any;

    if (existing) {
      return await db.update('social_accounts', {
        where: { id: existing.id },
        data: {
          username: accountData.username,
          display_name: accountData.display_name,
          profile_image_url: accountData.profile_image_url,
          access_token: this.encryptToken(accountData.access_token),
          refresh_token: accountData.refresh_token ? this.encryptToken(accountData.refresh_token) : null,
          token_expiry: accountData.token_expiry,
          profile_data: accountData.profile_data,
          status: 'connected',
          last_sync_at: new Date().toISOString(),
        },
      });
    }

    return await db.create('social_accounts', {
      data: {
        user_id: userId,
        platform: accountData.platform,
        platform_user_id: accountData.platform_user_id,
        username: accountData.username,
        display_name: accountData.display_name,
        profile_image_url: accountData.profile_image_url,
        access_token: this.encryptToken(accountData.access_token),
        refresh_token: accountData.refresh_token ? this.encryptToken(accountData.refresh_token) : null,
        token_expiry: accountData.token_expiry,
        profile_data: accountData.profile_data,
        status: 'connected',
      },
    });
  }

  async getConnectedAccounts(userId: string) {
    const accounts = await db.findMany('social_accounts', {
      where: { user_id: userId, status: 'connected' },
    }) as any[];

    return accounts.map(account => ({
      id: account.id,
      platform: account.platform,
      profileData: account.profile_data,
      connectedAt: account.connected_at,
      lastSyncAt: account.last_sync_at,
    }));
  }

  async disconnectAccount(userId: string, accountId: string) {
    const account = await db.findFirst('social_accounts', {
      where: { id: accountId, user_id: userId },
    });

    if (!account) {
      throw new Error('Account not found');
    }

    await db.update('social_accounts', {
      where: { id: accountId },
      data: { status: 'disconnected' },
    });

    return { message: 'Account disconnected successfully' };
  }

  async createPost(userId: string, data: {
    websiteId?: string;
    platforms: string[];
    content: string;
    mediaUrls?: string[];
    scheduledFor?: string;
  }) {
    const post = await db.create('social_posts', {
      data: {
        user_id: userId,
        website_id: data.websiteId || null,
        platforms: data.platforms,
        content: data.content,
        media_urls: data.mediaUrls || [],
        scheduled_for: data.scheduledFor || null,
        status: data.scheduledFor ? 'scheduled' : 'draft',
      },
    });

    // If not scheduled, post immediately
    if (!data.scheduledFor) {
      await this.postToPlatforms(userId, post.id, data.platforms, data.content, data.mediaUrls);
    }

    return post;
  }

  async postToPlatforms(userId: string, postId: string, platforms: string[], content: string, mediaUrls?: string[]) {
    const accounts = await db.findMany('social_accounts', {
      where: {
        user_id: userId,
        platform: { in: platforms },
        status: 'connected',
      },
    }) as any[];

    const results = [];

    for (const account of accounts) {
      try {
        const accessToken = this.decryptToken(account.access_token);
        await this.postToPlatform(account.platform, accessToken, content, mediaUrls);
        
        results.push({ platform: account.platform, success: true });
      } catch (error: any) {
        logger.error(`Failed to post to ${account.platform}:`, error);
        results.push({ platform: account.platform, success: false, error: error.message });
      }
    }

    // Update post status
    const allSuccess = results.every(r => r.success);
    await db.update('social_posts', {
      where: { id: postId },
      data: {
        status: allSuccess ? 'posted' : 'failed',
        posted_at: allSuccess ? new Date().toISOString() : null,
      },
    });

    return results;
  }

  private async postToPlatform(platform: string, accessToken: string, content: string, mediaUrls?: string[]) {
    // Platform-specific posting logic
    switch (platform.toLowerCase()) {
      case 'twitter':
        return await this.postToTwitter(accessToken, content, mediaUrls);
      case 'facebook':
        return await this.postToFacebook(accessToken, content, mediaUrls);
      case 'instagram':
        return await this.postToInstagram(accessToken, content, mediaUrls);
      case 'linkedin':
        return await this.postToLinkedIn(accessToken, content, mediaUrls);
      default:
        throw new Error(`Platform ${platform} not supported`);
    }
  }

  private async postToTwitter(accessToken: string, content: string, mediaUrls?: string[]) {
    // Twitter API v2 implementation
    const response = await axios.post(
      'https://api.twitter.com/2/tweets',
      { text: content },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data;
  }

  private async postToFacebook(accessToken: string, content: string, mediaUrls?: string[]) {
    // Facebook Graph API implementation
    const response = await axios.post(
      `https://graph.facebook.com/v18.0/me/feed`,
      {
        message: content,
        access_token: accessToken,
      }
    );
    return response.data;
  }

  private async postToInstagram(accessToken: string, content: string, mediaUrls?: string[]) {
    // Instagram Graph API implementation
    // Requires media upload first
    throw new Error('Instagram posting requires media upload - not yet implemented');
  }

  private async postToLinkedIn(accessToken: string, content: string, mediaUrls?: string[]) {
    // LinkedIn API implementation
    const response = await axios.post(
      'https://api.linkedin.com/v2/ugcPosts',
      {
        author: `urn:li:person:${accessToken}`, // Simplified
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': {
            shareCommentary: {
              text: content,
            },
            shareMediaCategory: 'NONE',
          },
        },
        visibility: {
          'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
        },
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data;
  }

  private async exchangeCodeForTokens(platform: string, code: string) {
    // OAuth token exchange - platform-specific
    // This is a placeholder - implement actual OAuth flow
    return {
      access_token: 'mock_token',
      refresh_token: 'mock_refresh',
      expires_at: Date.now() + 3600000,
    };
  }

  private async getUserProfile(platform: string, accessToken: string) {
    // Get user profile from platform API
    // This is a placeholder
    return {
      id: 'user_123',
      name: 'User Name',
      username: 'username',
      avatar: 'https://example.com/avatar.jpg',
    };
  }

  private encryptToken(token: string): string {
    // Use the same encryption as API keys
    const crypto = require('crypto');
    const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-key-change-in-production-32-chars!!';
    const ALGORITHM = 'aes-256-cbc';
    const key = Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32), 'utf8');
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(token, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
  }

  private decryptToken(encryptedToken: string): string {
    const crypto = require('crypto');
    const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-key-change-in-production-32-chars!!';
    const ALGORITHM = 'aes-256-cbc';
    const key = Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32), 'utf8');
    const parts = encryptedToken.split(':');
    const iv = Buffer.from(parts.shift()!, 'hex');
    const encrypted = parts.join(':');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  async getPosts(userId: string, filters?: {
    websiteId?: string;
    platform?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
  }) {
    let query = db.findMany('social_posts', {
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });

    const posts = await query;
    
    // Apply filters
    let filtered = posts;
    if (filters?.websiteId) {
      filtered = filtered.filter((p: any) => p.website_id === filters.websiteId);
    }
    if (filters?.platform) {
      filtered = filtered.filter((p: any) => p.platforms.includes(filters.platform));
    }
    if (filters?.status) {
      filtered = filtered.filter((p: any) => p.status === filters.status);
    }

    return filtered;
  }

  async getAnalytics(userId: string, filters?: {
    websiteId?: string;
    platform?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const posts = await this.getPosts(userId, filters);
    
    const totalPosts = posts.length;
    const totalEngagement = posts.reduce((sum: number, post: any) => {
      const metrics = post.engagement_metrics || {};
      return sum + (metrics.likes || 0) + (metrics.comments || 0) + (metrics.shares || 0);
    }, 0);

    const avgEngagement = totalPosts > 0 ? totalEngagement / totalPosts : 0;

    const bestPost = posts.reduce((best: any, post: any) => {
      const bestEngagement = (best?.engagement_metrics?.likes || 0) + (best?.engagement_metrics?.comments || 0);
      const postEngagement = (post.engagement_metrics?.likes || 0) + (post.engagement_metrics?.comments || 0);
      return postEngagement > bestEngagement ? post : best;
    }, null);

    return {
      totalPosts,
      totalEngagement,
      avgEngagement: Math.round(avgEngagement * 100) / 100,
      bestPost,
      posts: posts.slice(0, 10),
    };
  }
}
