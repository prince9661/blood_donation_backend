import { pushProvider } from '../providers/pushProvider.js';
import { notificationRepository } from '../repositories/notification.repository.js';
import { NotFoundError } from '../utils/ApiError.js';

export const notificationService = {
  async notifyUsers({ userIds, type, title, body, data = {} }, trx) {
    if (!userIds.length) return;

    const items = userIds.map((userId) => ({
      userId,
      type,
      title,
      body,
      data,
    }));

    await notificationRepository.createBulk(items, trx);

    const tokenRows = await notificationRepository.getDeviceTokensForUsers(userIds, trx);
    const tokens = tokenRows.map((r) => r.token);
    if (tokens.length > 0) {
      await pushProvider.sendToTokens(tokens, { title, body, data });
    }
  },

  async list(userId, { unreadOnly, limit, offset }) {
    return notificationRepository.listByUser(userId, { unreadOnly, limit, offset });
  },

  async markRead(id, userId) {
    const updated = await notificationRepository.markRead(id, userId);
    if (!updated) throw new NotFoundError('Notification not found');
    return updated;
  },

  async markAllRead(userId) {
    const count = await notificationRepository.markAllRead(userId);
    return { updatedCount: count };
  },

  async delete(id, userId) {
    const deleted = await notificationRepository.deleteById(id, userId);
    if (!deleted) throw new NotFoundError('Notification not found');
  },
};

