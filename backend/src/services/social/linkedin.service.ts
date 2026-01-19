import axios from 'axios';
import logger from '../../utils/logger';

export class LinkedInService {
  private static readonly CLIENT_ID = process.env.LINKEDIN_CLIENT_ID;
  private static readonly CLIENT_SECRET = process.env.LINKEDIN_CLIENT_SECRET;
  private static readonly REDIRECT_URI = `${process.env.BACKEND_URL}/api/social/callback/linkedin`;

  static getAuthUrl(userId: string): string {
    const state = Buffer.from(JSON.stringify({ userId })).toString('base64');
    const scopes = ['r_liteprofile', 'r_emailaddress', 'w_member_social'];
    
    return `https://www.linkedin.com/oauth/v2/authorization?` +
      `response_type=code&` +
      `client_id=${this.CLIENT_ID}&` +
      `redirect_uri=${encodeURIComponent(this.REDIRECT_URI)}&` +
      `state=${state}&` +
      `scope=${scopes.join('%20')}`;
  }

  static async handleCallback(code: string, userId: string) {
    try {
      // Exchange code for access token
      const tokenResponse = await axios.post(
        'https://www.linkedin.com/oauth/v2/accessToken',
        new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: this.REDIRECT_URI,
          client_id: this.CLIENT_ID!,
          client_secret: this.CLIENT_SECRET!,
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      const { access_token, expires_in } = tokenResponse.data;

      // Get user profile
      const profileResponse = await axios.get('https://api.linkedin.com/v2/me', {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      });

      const profile = profileResponse.data;

      return {
        platform: 'linkedin',
        platform_user_id: profile.id,
        username: profile.localizedFirstName + ' ' + profile.localizedLastName,
        display_name: profile.localizedFirstName + ' ' + profile.localizedLastName,
        profile_image_url: null,
        access_token,
        refresh_token: null,
        token_expiry: new Date(Date.now() + expires_in * 1000).toISOString(),
        profile_data: profile,
      };
    } catch (error: any) {
      logger.error('LinkedIn OAuth callback error:', error);
      throw new Error(`LinkedIn connection failed: ${error.message}`);
    }
  }

  static async post(accessToken: string, text: string, authorUrn: string) {
    try {
      const response = await axios.post(
        'https://api.linkedin.com/v2/ugcPosts',
        {
          author: authorUrn,
          lifecycleState: 'PUBLISHED',
          specificContent: {
            'com.linkedin.ugc.ShareContent': {
              shareCommentary: {
                text,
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
            'X-Restli-Protocol-Version': '2.0.0',
          },
        }
      );

      return response.data;
    } catch (error: any) {
      logger.error('LinkedIn post error:', error);
      throw new Error(`Failed to post to LinkedIn: ${error.message}`);
    }
  }
}
