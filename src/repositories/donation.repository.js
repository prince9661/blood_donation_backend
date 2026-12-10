import { db } from '../config/database.js';

export const donationRepository = {
  async create(data, trx = db) {
    const [row] = await trx('donations')
      .insert({
        request_id: data.requestId || null,
        donor_id: data.donorId,
        hospital_id: data.hospitalId,
        blood_group: data.bloodGroup,
        units: data.units || 1,
        status: 'pending',
        recorded_by: data.recordedBy,
        donated_at: data.donatedAt || trx.fn.now(),
      })
      .returning('*');
    return this.findById(row.id, trx);
  },

  async findById(id, trx = db) {
    return trx('donations as d')
      .select(
        'd.*',
        'u.name as donor_name',
        'u.email as donor_email',
        'h.name as hospital_name',
        'br.urgency as request_urgency'
      )
      .leftJoin('users as u', 'u.id', 'd.donor_id')
      .leftJoin('hospitals as h', 'h.id', 'd.hospital_id')
      .leftJoin('blood_requests as br', 'br.id', 'd.request_id')
      .where('d.id', id)
      .first();
  },

  async list({ donorId, hospitalId, status, limit, offset }, trx = db) {
    const baseQuery = trx('donations as d').modify((qb) => {
      if (donorId) qb.where('d.donor_id', donorId);
      if (hospitalId) qb.where('d.hospital_id', hospitalId);
      if (status) qb.where('d.status', status);
    });

    const [{ count }] = await baseQuery.clone().count('d.id as count');
    const items = await baseQuery
      .clone()
      .select(
        'd.id',
        'd.request_id',
        'd.donor_id',
        'd.hospital_id',
        'd.blood_group',
        'd.units',
        'd.status',
        'd.donated_at',
        'd.confirmed_at',
        'd.created_at',
        'u.name as donor_name',
        'h.name as hospital_name'
      )
      .leftJoin('users as u', 'u.id', 'd.donor_id')
      .leftJoin('hospitals as h', 'h.id', 'd.hospital_id')
      .orderBy('d.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async updateStatus(id, { status, confirmedBy, rejectionReason }, trx = db) {
    const [row] = await trx('donations')
      .where({ id })
      .update({
        status,
        confirmed_by: confirmedBy || null,
        confirmed_at: status === 'confirmed' ? trx.fn.now() : null,
        rejection_reason: rejectionReason || null,
        updated_at: trx.fn.now(),
      })
      .returning('*');
    return row;
  },
};

