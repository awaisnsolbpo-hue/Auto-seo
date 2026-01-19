import axios from 'axios';
import logger from '../../utils/logger';

export class InstagramService {
  private static readonly CLIENT_ID = process.env.INSTAGRAM_APP_ID;
  private static readonly CLIENT_SECRET = process.env.INSTAGRAM_APP_SECRET;
  private static readonly REDIRECT_URI = `${process.env.BACKEND_URL}/api/social/callback/instagram`;

  static getAuthUrl(userId: string): string {
    const state = Buffer.from(JSON.stringify({ userId })).toString('base64');
    const scopes = ['user_profile', 'user_media'];
    
    return `https://api.instagram.com/oauth/authorize?` +
      `client_id=${this.CLIENT_ID}&` +
      `redirect_uri=${encodeURIComponent(this.REDIRECT_URI)}&` +
      `scope=${scopes.join(',')}&` +
      `response_type=code&` +
      `state=${state}`;
  }

  static async handleCallback(code: string, userId: string) {
    try {
      // Exchange code for access token
      const tokenResponse = await axios.post(
        'https://api.instagram.com/oauth/access_token',
        new URLSearchParams({
          client_id: this.CLIENT_ID!,
          client_secret: this.CLIENT_SECRET!,
          grant_type: 'authorization_code',
          redirect_uri: this.REDIRECT_URI,
          code,
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      const { access_token, user_id } = tokenResponse.data;

      // Get user info
      const userResponse = await axios.get(`https://graph.instagram.com/${user_id}`, {
        params: {
          fields: 'id,username,account_type',
          access_token,
        },
      });

      return {
        platform: 'instagram',
        platform_user_id: user_id,
        username: userResponse.data.username,
        display_name: userResponse.data.username,
        profile_image_url: null,
        access_token,
        refresh_token: null,
        token_expiry: null, // Instagram tokens don't expire
        profile_data: userResponse.data,
      };
    } catch (error: any) {
      logger.error('Instagram OAuth callback error:', error);
      throw new Error(`Instagram connection failed: ${error.message}`);
    }
  }

  static async post(accessToken: string, imageUrl: string, caption: string) {
    try {
      // Instagram requires media upload first
      // This is a simplified version - full implementation requires media container creation
      const response = await axios.post(
        `https://graph.instagram.com/me/media`,
        {
          image_url: imageUrl,
          caption: caption.substring(0, 2200), // Instagram caption limit
          access_token: accessToken,
        }
      );

      // Then publish the media container
      const publishResponse = await axios.post(
        `https://graph.instagram.com/me/media_publish`,
        {
          creation_id: response.data.id,
          access_token: accessToken,
        }
      );

      return publishResponse.data;
    } catch (error: any) {
      logger.error('Instagram post error:', error);
      throw new Error(`Failed to post to Instagram: ${error.message}`);
    }
  }
}
