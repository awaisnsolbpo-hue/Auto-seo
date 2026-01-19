import axios from 'axios';
import logger from '../../utils/logger';

export class FacebookService {
  private static readonly CLIENT_ID = process.env.FACEBOOK_APP_ID;
  private static readonly CLIENT_SECRET = process.env.FACEBOOK_APP_SECRET;
  private static readonly REDIRECT_URI = `${process.env.BACKEND_URL}/api/social/callback/facebook`;

  static getAuthUrl(userId: string): string {
    const state = Buffer.from(JSON.stringify({ userId })).toString('base64');
    const scopes = ['pages_manage_posts', 'pages_read_engagement', 'pages_show_list'];
    
    return `https://www.facebook.com/v18.0/dialog/oauth?` +
      `client_id=${this.CLIENT_ID}&` +
      `redirect_uri=${encodeURIComponent(this.REDIRECT_URI)}&` +
      `state=${state}&` +
      `scope=${scopes.join(',')}`;
  }

  static async handleCallback(code: string, userId: string) {
    try {
      // Exchange code for access token
      const tokenResponse = await axios.get('https://graph.facebook.com/v18.0/oauth/access_token', {
        params: {
          client_id: this.CLIENT_ID,
          client_secret: this.CLIENT_SECRET,
          redirect_uri: this.REDIRECT_URI,
          code,
        },
      });

      const { access_token, expires_in } = tokenResponse.data;

      // Get user info
      const userResponse = await axios.get('https://graph.facebook.com/v18.0/me', {
        params: {
          access_token,
          fields: 'id,name,email,picture',
        },
      });

      // Get pages
      const pagesResponse = await axios.get('https://graph.facebook.com/v18.0/me/accounts', {
        params: { access_token },
      });

      return {
        platform: 'facebook',
        platform_user_id: userResponse.data.id,
        username: userResponse.data.name,
        display_name: userResponse.data.name,
        profile_image_url: userResponse.data.picture?.data?.url,
        access_token,
        refresh_token: null,
        token_expiry: new Date(Date.now() + expires_in * 1000).toISOString(),
        profile_data: {
          ...userResponse.data,
          pages: pagesResponse.data.data,
        },
      };
    } catch (error: any) {
      logger.error('Facebook OAuth callback error:', error);
      throw new Error(`Facebook connection failed: ${error.message}`);
    }
  }

  static async post(accessToken: string, pageId: string, message: string, mediaUrl?: string) {
    try {
      const params: any = {
        message,
        access_token: accessToken,
      };

      if (mediaUrl) {
        params.link = mediaUrl;
      }

      const response = await axios.post(
        `https://graph.facebook.com/v18.0/${pageId}/feed`,
        params
      );

      return response.data;
    } catch (error: any) {
      logger.error('Facebook post error:', error);
      throw new Error(`Failed to post to Facebook: ${error.message}`);
    }
  }
}
