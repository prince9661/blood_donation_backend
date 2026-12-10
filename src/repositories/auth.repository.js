import { db } from '../config/database.js';

export const authRepository = {
  async createRefreshToken({ userId, familyId, tokenHash, expiresAt }, trx = db) {
    const [row] = await trx('refresh_tokens')
      .insert({
        user_id: userId,
        family_id: familyId,
        token_hash: tokenHash,
        expires_at: expiresAt,
      })
      .returning('*');
    return row;
  },

  async findRefreshTokenByHash(tokenHash, trx = db) {
    return trx('refresh_tokens').where({ token_hash: tokenHash }).first();
  },

  async rotateRefreshToken(oldTokenId, newTokenId, trx = db) {
    await trx('refresh_tokens')
      .where({ id: oldTokenId })
      .update({
        revoked_at: trx.fn.now(),
        replaced_by_token_id: newTokenId,
        updated_at: trx.fn.now(),
      });
  },

  async revokeRefreshToken(id, trx = db) {
    await trx('refresh_tokens')
      .where({ id })
      .whereNull('revoked_at')
      .update({ revoked_at: trx.fn.now(), updated_at: trx.fn.now() });
  },

  async revokeTokenFamily(familyId, trx = db) {
    await trx('refresh_tokens')
      .where({ family_id: familyId })
      .whereNull('revoked_at')
      .update({ revoked_at: trx.fn.now(), updated_at: trx.fn.now() });
  },

  async revokeAllUserTokens(userId, trx = db) {
    await trx('refresh_tokens')
      .where({ user_id: userId })
      .whereNull('revoked_at')
      .update({ revoked_at: trx.fn.now(), updated_at: trx.fn.now() });
  },

  async createEmailVerificationToken({ userId, tokenHash, expiresAt }, trx = db) {
    const [row] = await trx('email_verification_tokens')
      .insert({ user_id: userId, token_hash: tokenHash, expires_at: expiresAt })
      .returning('*');
    return row;
  },

  async findEmailVerificationToken(tokenHash, trx = db) {
    return trx('email_verification_tokens').where({ token_hash: tokenHash }).first();
  },

  async markEmailVerificationUsed(id, trx = db) {
    await trx('email_verification_tokens')
      .where({ id })
      .update({ used_at: trx.fn.now(), updated_at: trx.fn.now() });
  },

  async createPasswordResetToken({ userId, tokenHash, expiresAt }, trx = db) {
    const [row] = await trx('password_reset_tokens')
      .insert({ user_id: userId, token_hash: tokenHash, expires_at: expiresAt })
      .returning('*');
    return row;
  },

  async findPasswordResetToken(tokenHash, trx = db) {
    return trx('password_reset_tokens').where({ token_hash: tokenHash }).first();
  },

  async markPasswordResetUsed(id, trx = db) {
    await trx('password_reset_tokens')
      .where({ id })
      .update({ used_at: trx.fn.now(), updated_at: trx.fn.now() });
  },
};

