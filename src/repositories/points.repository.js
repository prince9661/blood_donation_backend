import { db } from '../config/database.js';

export const pointsRepository = {
  async getUserBalance(userId, trx = db) {
    const row = await trx('points_ledger')
      .where({ user_id: userId })
      .sum('points as total')
      .first();
    return Number(row?.total || 0);
  },

  async getUserLedger(userId, { limit, offset }, trx = db) {
    const baseQuery = trx('points_ledger').where({ user_id: userId });
    const [{ count }] = await baseQuery.clone().count('id as count');
    const items = await baseQuery
      .clone()
      .select('id', 'donation_id', 'points', 'reason', 'description', 'created_at')
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async addLedgerEntry({ userId, donationId = null, points, reason, description = null, createdBy = null }, trx = db) {
    const [row] = await trx('points_ledger')
      .insert({
        user_id: userId,
        donation_id: donationId,
        points,
        reason,
        description,
        created_by: createdBy,
      })
      .returning('*');
    return row;
  },

  async getLeaderboard({ city, limit, offset }, trx = db) {
    const baseQuery = trx('points_ledger as pl')
      .join('users as u', 'u.id', 'pl.user_id')
      .leftJoin('donor_profiles as dp', 'dp.user_id', 'u.id')
      .where('u.status', 'active')
      .modify((qb) => {
        if (city) qb.whereILike('dp.city', `%${city}%`);
      })
      .groupBy('u.id', 'u.name', 'dp.blood_group', 'dp.city')
      .havingRaw('SUM(pl.points) > 0');

    const countRows = await baseQuery.clone().select('u.id');
    const total = countRows.length;

    const items = await baseQuery
      .clone()
      .select(
        'u.id as user_id',
        'u.name',
        'dp.blood_group',
        'dp.city',
        trx.raw('SUM(pl.points)::integer AS total_points')
      )
      .orderBy('total_points', 'desc')
      .orderBy('u.name', 'asc')
      .limit(limit)
      .offset(offset);

    return { items, total };
  },

  async listBadges(trx = db) {
    return trx('badges').select('*').orderBy('criteria_value', 'asc');
  },

  async getUserBadges(userId, trx = db) {
    return trx('user_badges as ub')
      .join('badges as b', 'b.id', 'ub.badge_id')
      .select('b.id', 'b.code', 'b.name', 'b.description', 'b.icon', 'ub.awarded_at')
      .where('ub.user_id', userId)
      .orderBy('ub.awarded_at', 'desc');
  },

  async awardBadgeIfNotExists(userId, badgeId, trx = db) {
    const [row] = await trx('user_badges')
      .insert({ user_id: userId, badge_id: badgeId })
      .onConflict(['user_id', 'badge_id'])
      .ignore()
      .returning('*');
    return row || null;
  },

  async countConfirmedDonations(userId, trx = db) {
    const [{ count }] = await trx('donations')
      .where({ donor_id: userId, status: 'confirmed' })
      .count('id as count');
    return Number(count);
  },

  async countCriticalConfirmedDonations(userId, trx = db) {
    const [{ count }] = await trx('donations as d')
      .join('blood_requests as br', 'br.id', 'd.request_id')
      .where({ 'd.donor_id': userId, 'd.status': 'confirmed', 'br.urgency': 'critical' })
      .count('d.id as count');
    return Number(count);
  },
};

