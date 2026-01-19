import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import db from '../utils/supabase';
import { supabase } from '../utils/supabase';
import { sendEmail } from './email.service';
import logger from '../utils/logger';
import { NotificationPreference, ApiKey } from '../types/database';

// Use a fixed key from environment or generate one (in production, MUST use env var)
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-key-change-in-production-32-chars!!';
const ALGORITHM = 'aes-256-cbc';

// Ensure key is 32 bytes (256 bits) for AES-256
const getEncryptionKey = (): Buffer => {
  const key = ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32);
  return Buffer.from(key, 'utf8');
};

function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(encryptedText: string): string {
  const parts = encryptedText.split(':');
  const iv = Buffer.from(parts.shift()!, 'hex');
  const encrypted = parts.join(':');
  const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export class UserService {
  async updateProfile(userId: string, data: {
    firstName?: string;
    lastName?: string;
    email?: string;
    timezone?: string;
    language?: string;
    bio?: string;
  }) {
    // Check email uniqueness if email is being updated
    if (data.email) {
      const existingUser = await db.findUnique('users', {
        where: { email: data.email },
      });
      if (existingUser && existingUser.id !== userId) {
        throw new Error('Email already in use');
      }
    }

    const updateData: any = {};
    if (data.firstName !== undefined) updateData.first_name = data.firstName;
    if (data.lastName !== undefined) updateData.last_name = data.lastName;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.timezone !== undefined) updateData.timezone = data.timezone;
    if (data.language !== undefined) updateData.language = data.language;
    if (data.bio !== undefined) updateData.bio = data.bio;

    const user = await db.update('users', {
      where: { id: userId },
      data: updateData,
    });

    return {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      avatar: user.avatar,
      timezone: user.timezone,
      language: user.language,
      bio: user.bio,
      emailVerified: user.email_verified,
    };
  }

  async uploadAvatar(userId: string, file: Express.Multer.File): Promise<string> {
    const fileExt = file.originalname.split('.').pop();
    const fileName = `${userId}/${uuidv4()}.${fileExt}`;
    const filePath = `avatars/${fileName}`;

    const { data, error } = await supabase.storage
      .from('avatars')
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });

    if (error) {
      logger.error('Avatar upload error:', error);
      throw new Error('Failed to upload avatar');
    }

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    await db.update('users', {
      where: { id: userId },
      data: { avatar: publicUrl },
    });

    return publicUrl;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await db.findUnique('users', {
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const isValidPassword = await bcrypt.compare(currentPassword, user.password);
    if (!isValidPassword) {
      throw new Error('Current password is incorrect');
    }

    // Validate password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      throw new Error('Password must be at least 8 characters with uppercase, lowercase, number, and special character');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await db.update('users', {
      where: { id: userId },
      data: { password: hashedPassword },
    });

    // Invalidate all refresh tokens
    await db.deleteMany('refresh_tokens', {
      where: { user_id: userId },
    });

    // Send email notification
    try {
      await sendEmail(
        user.email,
        'Password Changed',
        '<h1>Password Changed</h1><p>Your password has been successfully changed. If you did not make this change, please contact support immediately.</p>'
      );
    } catch (error) {
      logger.error('Failed to send password change email:', error);
    }

    return { message: 'Password changed successfully' };
  }

  async getNotificationPreferences(userId: string) {
    const preferences = await db.findMany('notification_preferences', {
      where: { user_id: userId },
    }) as NotificationPreference[];

    // Return default preferences if none exist
    const defaultTypes = [
      'seo_audit_completion',
      'keyword_ranking_change',
      'new_backlink',
      'automation_failure',
      'weekly_report',
      'monthly_report',
      'security_alert',
    ];

    const result: Record<string, any> = {};
    defaultTypes.forEach(type => {
      const pref = preferences.find(p => p.type === type);
      result[type] = pref || {
        type,
        emailEnabled: true,
        inAppEnabled: true,
        pushEnabled: false,
        threshold: null,
      };
    });

    return result;
  }

  async updateNotificationPreferences(userId: string, preferences: Array<{
    type: string;
    emailEnabled: boolean;
    inAppEnabled: boolean;
    pushEnabled: boolean;
    threshold?: number;
  }>) {
    const results = [];
    for (const pref of preferences) {
      const existing = await db.findFirst('notification_preferences', {
        where: { user_id: userId, type: pref.type },
      }) as NotificationPreference | null;

      if (existing) {
        const updated = await db.update('notification_preferences', {
          where: { id: existing.id },
          data: {
            email_enabled: pref.emailEnabled,
            in_app_enabled: pref.inAppEnabled,
            push_enabled: pref.pushEnabled,
            threshold: pref.threshold || null,
          },
        });
        results.push(updated);
      } else {
        const created = await db.create('notification_preferences', {
          data: {
            user_id: userId,
            type: pref.type,
            email_enabled: pref.emailEnabled,
            in_app_enabled: pref.inAppEnabled,
            push_enabled: pref.pushEnabled,
            threshold: pref.threshold || null,
          },
        });
        results.push(created);
      }
    }
    return results;
  }

  async addApiKey(userId: string, serviceName: string, apiKey: string) {
    // Test API key if possible (basic validation)
    // This is a placeholder - implement actual validation per service
    const encryptedKey = encrypt(apiKey);

    const existing = await db.findFirst('api_keys', {
      where: { user_id: userId, service_name: serviceName },
    }) as ApiKey | null;

    if (existing) {
      return await db.update('api_keys', {
        where: { id: existing.id },
        data: {
          encrypted_key: encryptedKey,
          last_used_at: null,
        },
      });
    }

    return await db.create('api_keys', {
      data: {
        user_id: userId,
        service_name: serviceName,
        encrypted_key: encryptedKey,
      },
    });
  }

  async getApiKeys(userId: string) {
    const keys = await db.findMany('api_keys', {
      where: { user_id: userId },
    }) as ApiKey[];

    return keys.map(key => {
      // Decrypt and show last 4 characters
      let maskedKey = '****';
      try {
        const decrypted = decrypt(key.encrypted_key);
        maskedKey = `****${decrypted.slice(-4)}`;
      } catch (error) {
        logger.error('Failed to decrypt API key for display:', error);
      }
      
      return {
        id: key.id,
        serviceName: key.service_name,
        maskedKey,
        createdAt: key.created_at,
        lastUsedAt: key.last_used_at,
      };
    });
  }

  async deleteApiKey(userId: string, serviceName: string) {
    const key = await db.findFirst('api_keys', {
      where: { user_id: userId, service_name: serviceName },
    }) as ApiKey | null;

    if (!key) {
      throw new Error('API key not found');
    }

    await db.delete('api_keys', {
      where: { id: key.id },
    });

    return { message: 'API key deleted successfully' };
  }

  async testApiKey(userId: string, serviceName: string): Promise<boolean> {
    const key = await db.findFirst('api_keys', {
      where: { user_id: userId, service_name: serviceName },
    }) as ApiKey | null;

    if (!key) {
      throw new Error('API key not found');
    }

    const decryptedKey = decrypt(key.encrypted_key);

    // Basic validation - implement actual API testing per service
    // This is a placeholder
    try {
      // Update last_used_at
      await db.update('api_keys', {
        where: { id: key.id },
        data: { last_used_at: new Date().toISOString() },
      });
      return true;
    } catch (error) {
      logger.error('API key test failed:', error);
      return false;
    }
  }

  async getProfile(userId: string) {
    const user = await db.findUnique('users', {
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      avatar: user.avatar,
      timezone: user.timezone,
      language: user.language,
      bio: user.bio,
      emailVerified: user.email_verified,
      createdAt: user.created_at,
    };
  }
}
