import { db } from '../config/database.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const hospitalRepository = {
  async create(data, trx = db) {
    const [hospital] = await trx('hospitals')
      .insert({
        user_id: data.userId,
        name: data.name,
        email: data.email.toLowerCase(),
        phone: data.phone || null,
        address: data.address || null,
        city: data.city || null,
        license_number: data.licenseNumber || null,
        verification_status: 'pending',
        location:
          data.lat !== undefined && data.lng !== undefined
            ? trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [data.lng, data.lat])
            : null,
      })
      .returning('*');

    const inventoryRows = BLOOD_GROUPS.map((bg) => ({
      hospital_id: hospital.id,
      blood_group: bg,
      units_available: 0,
    }));
    await trx('hospital_inventory').insert(inventoryRows);

    return this.findById(hospital.id, trx);
  },

  async findById(id, trx = db) {
    return trx('hospitals')
      .select(
        'id',
        'user_id',
        'name',
        'email',
        'phone',
        'address',
        'city',
        'license_number',
        'verification_status',
        'verified_by',
        'verified_at',
        'rejection_reason',
        'created_at',
        'updated_at',
        trx.raw('ST_Y(location::geometry) AS lat'),
        trx.raw('ST_X(location::geometry) AS lng')
      )
      .where({ id })
      .first();
  },

  async findByUserId(userId, trx = db) {
    return trx('hospitals')
      .select(
        'id',
        'user_id',
        'name',
        'email',
        'phone',
        'address',
        'city',
        'license_number',
        'verification_status',
        'verified_by',
        'verified_at',
        'rejection_reason',
        'created_at',
        'updated_at',
        trx.raw('ST_Y(location::geometry) AS lat'),
        trx.raw('ST_X(location::geometry) AS lng')
      )
      .where({ user_id: userId })
      .first();
  },

  async list({ verificationStatus, city, limit, offset }, trx = db) {
    const baseQuery = trx('hospitals').modify((qb) => {
      if (verificationStatus) qb.where({ verification_status: verificationStatus });
      if (city) qb.whereILike('city', `%${city}%`);
    });

    const [{ count }] = await baseQuery.clone().count('id as count');
    const items = await baseQuery
      .clone()
      .select(
        'id',
        'name',
        'email',
        'phone',
        'address',
        'city',
        'license_number',
        'verification_status',
        'created_at',
        trx.raw('ST_Y(location::geometry) AS lat'),
        trx.raw('ST_X(location::geometry) AS lng')
      )
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async findNearby({ lat, lng, radiusKm = 25, limit, offset }, trx = db) {
    const radiusMeters = radiusKm * 1000;
    const baseQuery = trx('hospitals')
      .where({ verification_status: 'approved' })
      .whereNotNull('location')
      .whereRaw('ST_DWithin(location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)', [
        lng,
        lat,
        radiusMeters,
      ]);

    const [{ count }] = await baseQuery.clone().count('id as count');
    const items = await baseQuery
      .clone()
      .select(
        'id',
        'name',
        'email',
        'phone',
        'address',
        'city',
        trx.raw('ST_Y(location::geometry) AS lat'),
        trx.raw('ST_X(location::geometry) AS lng'),
        trx.raw(
          'ROUND((ST_Distance(location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) / 1000.0)::numeric, 2) AS distance_km',
          [lng, lat]
        )
      )
      .orderByRaw('ST_Distance(location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) ASC', [lng, lat])
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async findNearestApprovedHospitalId(lat, lng, radiusKm = 25, trx = db) {
    const row = await trx('hospitals')
      .select('id')
      .where({ verification_status: 'approved' })
      .whereNotNull('location')
      .whereRaw('ST_DWithin(location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography, ?)', [
        lng,
        lat,
        radiusKm * 1000,
      ])
      .orderByRaw('ST_Distance(location, ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography) ASC', [lng, lat])
      .first();
    return row ? row.id : null;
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

    await trx('hospitals').where({ id }).update(updatePayload);
    return this.findById(id, trx);
  },

  async updateVerification(id, { status, adminId, rejectionReason }, trx = db) {
    await trx('hospitals')
      .where({ id })
      .update({
        verification_status: status,
        verified_by: adminId,
        verified_at: trx.fn.now(),
        rejection_reason: rejectionReason || null,
        updated_at: trx.fn.now(),
      });
    return this.findById(id, trx);
  },

  async getInventory(hospitalId, trx = db) {
    return trx('hospital_inventory')
      .select('blood_group', 'units_available', 'updated_at')
      .where({ hospital_id: hospitalId })
      .orderBy('blood_group', 'asc');
  },

  async getInventoryByGroup(hospitalId, bloodGroup, trx = db) {
    return trx('hospital_inventory')
      .where({ hospital_id: hospitalId, blood_group: bloodGroup })
      .first();
  },

  async upsertInventoryUnit(hospitalId, bloodGroup, unitsAvailable, trx = db) {
    const [row] = await trx('hospital_inventory')
      .insert({
        hospital_id: hospitalId,
        blood_group: bloodGroup,
        units_available: unitsAvailable,
      })
      .onConflict(['hospital_id', 'blood_group'])
      .merge({
        units_available: unitsAvailable,
        updated_at: trx.fn.now(),
      })
      .returning('*');
    return row;
  },

  async decrementInventoryUnit(hospitalId, bloodGroup, units, trx = db) {
    return trx('hospital_inventory')
      .where({ hospital_id: hospitalId, blood_group: bloodGroup })
      .andWhere('units_available', '>=', units)
      .decrement('units_available', units)
      .update({ updated_at: trx.fn.now() })
      .returning('*');
  },
};

