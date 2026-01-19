import axios from 'axios';
import logger from '../../utils/logger';

export class TwitterService {
  private static readonly CLIENT_ID = process.env.TWITTER_CLIENT_ID;
  private static readonly CLIENT_SECRET = process.env.TWITTER_CLIENT_SECRET;
  private static readonly REDIRECT_URI = `${process.env.BACKEND_URL}/api/social/callback/twitter`;

  static getAuthUrl(userId: string): string {
    const state = Buffer.from(JSON.stringify({ userId })).toString('base64');
    
    // Twitter OAuth 2.0 flow
    return `https://twitter.com/i/oauth2/authorize?` +
      `response_type=code&` +
      `client_id=${this.CLIENT_ID}&` +
      `redirect_uri=${encodeURIComponent(this.REDIRECT_URI)}&` +
      `scope=tweet.read%20tweet.write%20users.read%20offline.access&` +
      `state=${state}&` +
      `code_challenge=challenge&` +
      `code_challenge_method=plain`;
  }

  static async handleCallback(code: string, userId: string) {
    try {
      // Exchange code for access token
      const tokenResponse = await axios.post(
        'https://api.twitter.com/2/oauth2/token',
        new URLSearchParams({
          code,
          grant_type: 'authorization_code',
          client_id: this.CLIENT_ID!,
          redirect_uri: this.REDIRECT_URI,
          code_verifier: 'challenge',
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(`${this.CLIENT_ID}:${this.CLIENT_SECRET}`).toString('base64')}`,
          },
        }
      );

      const { access_token, refresh_token, expires_in } = tokenResponse.data;

      // Get user info
      const userResponse = await axios.get('https://api.twitter.com/2/users/me', {
        params: {
          'user.fields': 'profile_image_url,description',
        },
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });

      const user = userResponse.data.data;

      return {
        platform: 'twitter',
        platform_user_id: user.id,
        username: user.username,
        display_name: user.name,
        profile_image_url: user.profile_image_url,
        access_token,
        refresh_token,
        token_expiry: new Date(Date.now() + expires_in * 1000).toISOString(),
        profile_data: user,
      };
    } catch (error: any) {
      logger.error('Twitter OAuth callback error:', error);
      throw new Error(`Twitter connection failed: ${error.message}`);
    }
  }

  static async post(accessToken: string, text: string, mediaIds?: string[]) {
    try {
      const payload: any = {
        text: text.substring(0, 280), // Twitter character limit
      };

      if (mediaIds && mediaIds.length > 0) {
        payload.media = {
          media_ids: mediaIds,
        };
      }

      const response = await axios.post(
        'https://api.twitter.com/2/tweets',
        payload,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return response.data;
    } catch (error: any) {
      logger.error('Twitter post error:', error);
      throw new Error(`Failed to post to Twitter: ${error.message}`);
    }
  }
}
