import { db } from '../config/database.js';

export const notificationRepository = {
  async create({ userId, type, title, body, data = {} }, trx = db) {
    const [row] = await trx('notifications')
      .insert({
        user_id: userId,
        type,
        title,
        body,
        data: JSON.stringify(data),
      })
      .returning('*');
    return row;
  },

  async createBulk(items, trx = db) {
    if (!items.length) return [];
    const rows = items.map((item) => ({
      user_id: item.userId,
      type: item.type,
      title: item.title,
      body: item.body,
      data: JSON.stringify(item.data || {}),
    }));
    return trx('notifications').insert(rows).returning('*');
  },

  async listByUser(userId, { unreadOnly, limit, offset }, trx = db) {
    const baseQuery = trx('notifications')
      .where({ user_id: userId })
      .modify((qb) => {
        if (unreadOnly) qb.where({ is_read: false });
      });

    const [{ count }] = await baseQuery.clone().count('id as count');
    const items = await baseQuery
      .clone()
      .select('*')
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async markRead(id, userId, trx = db) {
    const [row] = await trx('notifications')
      .where({ id, user_id: userId })
      .update({ is_read: true, read_at: trx.fn.now(), updated_at: trx.fn.now() })
      .returning('*');
    return row;
  },

  async markAllRead(userId, trx = db) {
    return trx('notifications')
      .where({ user_id: userId, is_read: false })
      .update({ is_read: true, read_at: trx.fn.now(), updated_at: trx.fn.now() });
  },

  async deleteById(id, userId, trx = db) {
    return trx('notifications').where({ id, user_id: userId }).del();
  },

  async getDeviceTokensForUsers(userIds, trx = db) {
    if (!userIds.length) return [];
    const rows = await trx('device_tokens')
      .select('user_id', 'token')
      .whereIn('user_id', userIds);
    return rows;
  },
};

