import { db } from '../config/database.js';

export const responseRepository = {
  async upsert({ requestId, donorId, status, note }, trx = db) {
    const [row] = await trx('request_responses')
      .insert({
        request_id: requestId,
        donor_id: donorId,
        status,
        note: note || null,
        responded_at: trx.fn.now(),
      })
      .onConflict(['request_id', 'donor_id'])
      .merge({
        status,
        note: note || null,
        responded_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      })
      .returning('*');
    return row;
  },

  async findById(id, trx = db) {
    return trx('request_responses').where({ id }).first();
  },

  async findByRequestAndDonor(requestId, donorId, trx = db) {
    return trx('request_responses').where({ request_id: requestId, donor_id: donorId }).first();
  },

  async listByRequest(requestId, { limit, offset }, trx = db) {
    const baseQuery = trx('request_responses as rr')
      .join('users as u', 'u.id', 'rr.donor_id')
      .leftJoin('donor_profiles as dp', 'dp.user_id', 'u.id')
      .where('rr.request_id', requestId);

    const [{ count }] = await baseQuery.clone().count('rr.id as count');
    const items = await baseQuery
      .clone()
      .select(
        'rr.id',
        'rr.request_id',
        'rr.donor_id',
        'rr.status',
        'rr.note',
        'rr.responded_at',
        'u.name as donor_name',
        'u.phone as donor_phone',
        'dp.blood_group as donor_blood_group',
        trx.raw('ST_Y(dp.location::geometry) AS donor_lat'),
        trx.raw('ST_X(dp.location::geometry) AS donor_lng')
      )
      .orderBy('rr.responded_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async countAcceptedByRequest(requestId, trx = db) {
    const [{ count }] = await trx('request_responses')
      .where({ request_id: requestId, status: 'accepted' })
      .count('id as count');
    return Number(count);
  },

  async updateStatus(id, status, note, trx = db) {
    const [row] = await trx('request_responses')
      .where({ id })
      .update({
        status,
        ...(note !== undefined ? { note } : {}),
        updated_at: trx.fn.now(),
      })
      .returning('*');
    return row;
  },
};

