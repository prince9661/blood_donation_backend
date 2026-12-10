import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { db } from '../config/database.js';
import { env } from '../config/env.js';
import { sendEmail } from '../providers/emailProvider.js';
import { authRepository } from '../repositories/auth.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../utils/ApiError.js';
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../utils/crypto.js';

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

function getRefreshExpiresAt() {
  const date = new Date();
  date.setDate(date.getDate() + env.JWT_REFRESH_EXPIRES_DAYS);
  return date;
}

async function issueTokenPair(user, familyId = crypto.randomUUID(), trx = db) {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateRandomToken(48);
  const tokenHash = hashToken(rawRefreshToken);

  const tokenRow = await authRepository.createRefreshToken(
    {
      userId: user.id,
      familyId,
      tokenHash,
      expiresAt: getRefreshExpiresAt(),
    },
    trx
  );

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    refreshTokenRecord: tokenRow,
  };
}

export const authService = {
  async register(input) {
    const existing = await userRepository.findByEmailWithPassword(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_IN_USE');
    }

    const passwordHash = await hashPassword(input.password);
    const rawVerificationToken = generateRandomToken(32);

    const user = await db.transaction(async (trx) => {
      const created = await userRepository.createUserWithProfile(
        {
          email: input.email,
          passwordHash,
          name: input.name,
          phone: input.phone,
          dob: input.dob,
          gender: input.gender,
          role: input.role === 'hospital' ? 'hospital' : 'user',
        },
        {
          bloodGroup: input.bloodGroup,
          city: input.city,
          lat: input.lat,
          lng: input.lng,
        },
        trx
      );

      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await authRepository.createEmailVerificationToken(
        {
          userId: created.id,
          tokenHash: hashToken(rawVerificationToken),
          expiresAt,
        },
        trx
      );

      return created;
    });

    await sendEmail({
      to: user.email,
      subject: 'Verify your Blood Donation Platform email',
      text: `Welcome ${user.name}! Use this verification token to verify your email: ${rawVerificationToken}`,
    });

    const tokens = await issueTokenPair(user);

    return {
      user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      ...(env.NODE_ENV !== 'production' ? { verificationToken: rawVerificationToken } : {}),
    };
  },

  async login({ email, password }) {
    const userRecord = await userRepository.findByEmailWithPassword(email);
    if (!userRecord || userRecord.status === 'deleted') {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (userRecord.status === 'suspended' || userRecord.status === 'banned') {
      throw new ForbiddenError(`Account is ${userRecord.status}`, 'ACCOUNT_RESTRICTED');
    }

    const valid = await verifyPassword(userRecord.password_hash, password);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const user = await userRepository.findById(userRecord.id);
    const tokens = await issueTokenPair(user);

    return {
      user,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  },

  async refreshToken(rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await authRepository.findRefreshTokenByHash(tokenHash);

    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: if a previously rotated/revoked token is presented again, revoke the whole family!
    if (existing.revoked_at) {
      await authRepository.revokeTokenFamily(existing.family_id);
      throw new UnauthorizedError(
        'Refresh token reuse detected; session family revoked',
        'REFRESH_TOKEN_REUSED'
      );
    }

    if (new Date(existing.expires_at) <= new Date()) {
      await authRepository.revokeRefreshToken(existing.id);
      throw new UnauthorizedError('Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
    }

    const user = await userRepository.findById(existing.user_id);
    if (!user || user.status !== 'active') {
      await authRepository.revokeTokenFamily(existing.family_id);
      throw new UnauthorizedError('Account is not active');
    }

    return db.transaction(async (trx) => {
      const nextPair = await issueTokenPair(user, existing.family_id, trx);
      await authRepository.rotateRefreshToken(existing.id, nextPair.refreshTokenRecord.id, trx);
      return {
        accessToken: nextPair.accessToken,
        refreshToken: nextPair.refreshToken,
      };
    });
  },

  async logout(rawRefreshToken) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    const existing = await authRepository.findRefreshTokenByHash(tokenHash);
    if (existing && !existing.revoked_at) {
      await authRepository.revokeRefreshToken(existing.id);
    }
  },

  async logoutAll(userId) {
    await authRepository.revokeAllUserTokens(userId);
  },

  async verifyEmail(rawToken) {
    const tokenHash = hashToken(rawToken);
    const record = await authRepository.findEmailVerificationToken(tokenHash);
    if (!record || record.used_at || new Date(record.expires_at) <= new Date()) {
      throw new BadRequestError('Invalid or expired verification token', null, 'INVALID_TOKEN');
    }

    await db.transaction(async (trx) => {
      await authRepository.markEmailVerificationUsed(record.id, trx);
      await userRepository.markEmailVerified(record.user_id, trx);
    });
  },

  async resendVerification(email) {
    const user = await userRepository.findByEmailWithPassword(email);
    if (!user || user.email_verified) {
      return;
    }

    const rawToken = generateRandomToken(32);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await authRepository.createEmailVerificationToken({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt,
    });

    await sendEmail({
      to: user.email,
      subject: 'Verify your Blood Donation Platform email',
      text: `Your email verification token: ${rawToken}`,
    });
  },

  async forgotPassword(email) {
    const user = await userRepository.findByEmailWithPassword(email);
    if (!user || user.status === 'deleted') {
      return {};
    }

    const rawToken = generateRandomToken(32);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await authRepository.createPasswordResetToken({
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt,
    });

    await sendEmail({
      to: user.email,
      subject: 'Password Reset Request',
      text: `Use this token to reset your password (valid for 1 hour): ${rawToken}`,
    });

    return env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {};
  },

  async resetPassword({ token, newPassword }) {
    const tokenHash = hashToken(token);
    const record = await authRepository.findPasswordResetToken(tokenHash);
    if (!record || record.used_at || new Date(record.expires_at) <= new Date()) {
      throw new BadRequestError('Invalid or expired password reset token', null, 'INVALID_TOKEN');
    }

    const passwordHash = await hashPassword(newPassword);
    await db.transaction(async (trx) => {
      await authRepository.markPasswordResetUsed(record.id, trx);
      await userRepository.updatePassword(record.user_id, passwordHash, trx);
      await authRepository.revokeAllUserTokens(record.user_id, trx);
    });
  },

  async changePassword(userId, { currentPassword, newPassword }) {
    const userRecord = await db('users').where({ id: userId }).first();
    if (!userRecord) {
      throw new UnauthorizedError('User not found');
    }

    const valid = await verifyPassword(userRecord.password_hash, currentPassword);
    if (!valid) {
      throw new BadRequestError('Current password is incorrect', null, 'INVALID_PASSWORD');
    }

    const passwordHash = await hashPassword(newPassword);
    await db.transaction(async (trx) => {
      await userRepository.updatePassword(userId, passwordHash, trx);
      await authRepository.revokeAllUserTokens(userId, trx);
    });
  },
};

