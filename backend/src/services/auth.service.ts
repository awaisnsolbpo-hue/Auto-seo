import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import db from '../utils/supabase';
import { User } from '../types/database';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt';
import { sendWelcomeEmail, sendEmail } from './email.service';
import logger from '../utils/logger';

export class AuthService {
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) {
    const existingUser = await db.findUnique('users', {
      where: { email: data.email },
    });

    if (existingUser) {
      throw new Error('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const user = await db.create('users', {
      data: {
        email: data.email,
        password: hashedPassword,
        first_name: data.firstName,
        last_name: data.lastName,
        email_verified: false,
        email_verification_token: verificationToken,
        status: 'active',
        avatar: null,
      },
    });

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    await db.create('refresh_tokens', {
      data: {
        token: refreshToken,
        user_id: user.id,
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });

    try {
      await sendWelcomeEmail(user.email, data.firstName);
      // Send verification email
      const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;
      await sendEmail(
        user.email,
        'Verify Your Email',
        `<h1>Welcome to AutoSEO!</h1>
        <p>Please verify your email address by clicking the link below:</p>
        <a href="${verificationUrl}">${verificationUrl}</a>
        <p>This link will expire in 24 hours.</p>`
      );
    } catch (error) {
      logger.error('Failed to send welcome email:', error);
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        avatar: user.avatar,
      },
      accessToken,
      refreshToken,
    };
  }

  async login(email: string, password: string) {
    const user = await db.findUnique('users', { where: { email } });

    if (!user) {
      throw new Error('Invalid credentials');
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      throw new Error('Invalid credentials');
    }

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    await db.create('refresh_tokens', {
      data: {
        token: refreshToken,
        user_id: user.id,
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        avatar: user.avatar,
      },
      accessToken,
      refreshToken,
    };
  }

  async refreshAccessToken(refreshToken: string) {
    const storedToken = await db.findUnique('refresh_tokens', {
      where: { token: refreshToken },
    });

    if (!storedToken || new Date(storedToken.expires_at) < new Date()) {
      throw new Error('Invalid refresh token');
    }

    const accessToken = generateAccessToken(storedToken.user_id);
    return { accessToken };
  }

  async logout(refreshToken: string) {
    await db.deleteMany('refresh_tokens', {
      where: { token: refreshToken },
    });
  }

  async sendVerificationEmail(userId: string) {
    const user = await db.findUnique('users', {
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    if (user.email_verified) {
      throw new Error('Email already verified');
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    await db.update('users', {
      where: { id: userId },
      data: { email_verification_token: verificationToken },
    });

    const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;
    await sendEmail(
      user.email,
      'Verify Your Email',
      `<h1>Email Verification</h1>
      <p>Please verify your email address by clicking the link below:</p>
      <a href="${verificationUrl}">${verificationUrl}</a>
      <p>This link will expire in 24 hours.</p>`
    );

    return { message: 'Verification email sent' };
  }

  async verifyEmail(token: string) {
    // Use findMany and get first result to get full user object
    const users = await db.findMany('users', {
      where: { email_verification_token: token },
    });
    
    const user = users[0] as User | undefined;

    if (!user || !user.id) {
      throw new Error('Invalid verification token');
    }

    // Check if token is expired (24 hours)
    const tokenAge = Date.now() - new Date(user.created_at).getTime();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    if (tokenAge > maxAge) {
      throw new Error('Verification token has expired');
    }

    await db.update('users', {
      where: { id: user.id },
      data: {
        email_verified: true,
        email_verification_token: null,
      },
    });

    return { message: 'Email verified successfully' };
  }
}
