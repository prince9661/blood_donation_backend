import { db } from '../config/database.js';

export const bloodRequestRepository = {
  async create(data, trx = db) {
    const [row] = await trx('blood_requests')
      .insert({
        requester_id: data.requesterId,
        hospital_id: data.hospitalId || null,
        patient_name: data.patientName,
        blood_group: data.bloodGroup,
        units_needed: data.unitsNeeded,
        urgency: data.urgency,
        location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [data.lng, data.lat]),
        address: data.address || null,
        city: data.city || null,
        contact_phone: data.contactPhone || null,
        note: data.note || null,
        status: 'open',
        current_stage: 1,
        expires_at: data.expiresAt,
      })
      .returning('*');

    return this.findById(row.id, trx);
  },

  async findById(id, trx = db) {
    return trx('blood_requests as br')
      .select(
        'br.id',
        'br.requester_id',
        'br.hospital_id',
        'br.patient_name',
        'br.blood_group',
        'br.units_needed',
        'br.units_fulfilled',
        'br.urgency',
        'br.address',
        'br.city',
        'br.contact_phone',
        'br.note',
        'br.status',
        'br.current_stage',
        'br.expires_at',
        'br.fulfilled_at',
        'br.cancelled_at',
        'br.created_at',
        'br.updated_at',
        trx.raw('ST_Y(br.location::geometry) AS lat'),
        trx.raw('ST_X(br.location::geometry) AS lng'),
        'u.name as requester_name',
        'h.name as hospital_name'
      )
      .leftJoin('users as u', 'u.id', 'br.requester_id')
      .leftJoin('hospitals as h', 'h.id', 'br.hospital_id')
      .where('br.id', id)
      .first();
  },

  async list({ status, bloodGroup, urgency, requesterId, limit, offset }, trx = db) {
    const baseQuery = trx('blood_requests as br').modify((qb) => {
      if (status) qb.where('br.status', status);
      if (bloodGroup) qb.where('br.blood_group', bloodGroup);
      if (urgency) qb.where('br.urgency', urgency);
      if (requesterId) qb.where('br.requester_id', requesterId);
    });

    const [{ count }] = await baseQuery.clone().count('br.id as count');
    const items = await baseQuery
      .clone()
      .select(
        'br.id',
        'br.requester_id',
        'br.hospital_id',
        'br.patient_name',
        'br.blood_group',
        'br.units_needed',
        'br.units_fulfilled',
        'br.urgency',
        'br.city',
        'br.status',
        'br.current_stage',
        'br.expires_at',
        'br.created_at',
        'h.name as hospital_name'
      )
      .leftJoin('hospitals as h', 'h.id', 'br.hospital_id')
      .orderBy('br.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async listNearbyOpenForDonor({ lat, lng, radiusKm, compatibleRecipientGroups, requesterId, limit, offset }, trx = db) {
    const radiusMeters = radiusKm * 1000;
    const baseQuery = trx('blood_requests as br')
      .where('br.status', 'open')
      .where('br.expires_at', '>', trx.fn.now())
      .whereIn('br.blood_group', compatibleRecipientGroups)
      .whereNot('br.requester_id', requesterId)
      .whereRaw('ST_DWithin(br.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)', [
        lng,
        lat,
        radiusMeters,
      ]);

    const [{ count }] = await baseQuery.clone().count('br.id as count');
    const items = await baseQuery
      .clone()
      .select(
        'br.id',
        'br.requester_id',
        'br.hospital_id',
        'br.patient_name',
        'br.blood_group',
        'br.units_needed',
        'br.units_fulfilled',
        'br.urgency',
        'br.city',
        'br.status',
        'br.expires_at',
        'br.created_at',
        trx.raw(
          'ROUND((ST_Distance(br.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) / 1000.0)::numeric, 2) AS distance_km',
          [lng, lat]
        )
      )
      .orderByRaw('ST_Distance(br.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) ASC', [lng, lat])
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async update(id, fields, trx = db) {
    const updatePayload = { ...fields, updated_at: trx.fn.now() };
    if (fields.lat !== undefined && fields.lng !== undefined) {
      updatePayload.location = trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [
        fields.lng,
        fields.lat,
      ]);
      delete updatePayload.lat;
      delete updatePayload.lng;
    }
    await trx('blood_requests').where({ id }).update(updatePayload);
    return this.findById(id, trx);
  },

  async updateStatus(id, status, extra = {}, trx = db) {
    await trx('blood_requests')
      .where({ id })
      .update({ status, ...extra, updated_at: trx.fn.now() });
    return this.findById(id, trx);
  },

  async updateStage(id, stage, trx = db) {
    await trx('blood_requests')
      .where({ id })
      .update({ current_stage: stage, updated_at: trx.fn.now() });
  },

  async incrementUnitsFulfilled(id, units, trx = db) {
    const [row] = await trx('blood_requests')
      .where({ id })
      .increment('units_fulfilled', units)
      .update({ updated_at: trx.fn.now() })
      .returning('*');
    return row;
  },

  async findEligibleCompatibleDonors({
    requestId,
    requesterId,
    compatibleDonorGroups,
    lat,
    lng,
    radiusKm,
    cooldownDays,
    minAge,
    maxAge,
  }, trx = db) {
    const query = trx('users as u')
      .join('donor_profiles as dp', 'dp.user_id', 'u.id')
      .leftJoin('request_notifications as rn', function () {
        this.on('rn.donor_id', '=', 'u.id').andOnVal('rn.request_id', '=', requestId);
      })
      .select(
        'u.id as donor_id',
        'u.name',
        'dp.blood_group',
        'dp.city'
      )
      .where('u.role', 'user')
      .where('u.status', 'active')
      .whereNot('u.id', requesterId)
      .where('dp.is_available', true)
      .whereIn('dp.blood_group', compatibleDonorGroups)
      .whereNull('rn.id')
      .whereRaw(
        `(dp.last_donation_at IS NULL OR dp.last_donation_at <= NOW() - (? || ' days')::interval)`,
        [String(cooldownDays)]
      )
      .whereRaw(
        `(u.dob IS NULL OR (EXTRACT(YEAR FROM AGE(CURRENT_DATE, u.dob)) >= ? AND EXTRACT(YEAR FROM AGE(CURRENT_DATE, u.dob)) <= ?))`,
        [minAge, maxAge]
      );

    if (radiusKm !== null && radiusKm !== undefined) {
      const radiusMeters = radiusKm * 1000;
      query
        .whereNotNull('dp.location')
        .whereRaw('ST_DWithin(dp.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)', [
          lng,
          lat,
          radiusMeters,
        ])
        .orderByRaw('ST_Distance(dp.location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) ASC', [
          lng,
          lat,
        ]);
    }

    return query;
  },

  async recordNotifications(requestId, donorIds, stage, trx = db) {
    if (!donorIds.length) return [];
    const rows = donorIds.map((donorId) => ({
      request_id: requestId,
      donor_id: donorId,
      stage,
    }));
    return trx('request_notifications')
      .insert(rows)
      .onConflict(['request_id', 'donor_id'])
      .ignore()
      .returning('*');
  },
};

