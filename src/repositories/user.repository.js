import { db } from '../config/database.js';

export const userRepository = {
  async findById(id, trx = db) {
    return trx('users')
      .select(
        'users.id',
        'users.email',
        'users.name',
        'users.phone',
        'users.dob',
        'users.gender',
        'users.role',
        'users.status',
        'users.email_verified',
        'users.created_at',
        'users.updated_at',
        'dp.blood_group',
        'dp.city',
        'dp.last_donation_at',
        'dp.is_available',
        trx.raw('ST_Y(dp.location::geometry) AS lat'),
        trx.raw('ST_X(dp.location::geometry) AS lng')
      )
      .leftJoin('donor_profiles as dp', 'dp.user_id', 'users.id')
      .where('users.id', id)
      .first();
  },

  async findByEmailWithPassword(email, trx = db) {
    return trx('users').where({ email: email.toLowerCase() }).first();
  },

  async createUserWithProfile(userData, donorData, trx = db) {
    const [user] = await trx('users')
      .insert({
        email: userData.email.toLowerCase(),
        password_hash: userData.passwordHash,
        name: userData.name,
        phone: userData.phone || null,
        dob: userData.dob || null,
        gender: userData.gender || null,
        role: userData.role || 'user',
        status: 'active',
        email_verified: Boolean(userData.emailVerified),
      })
      .returning('*');

    if (donorData && donorData.bloodGroup) {
      await trx('donor_profiles').insert({
        user_id: user.id,
        blood_group: donorData.bloodGroup,
        city: donorData.city || null,
        is_available: true,
        location:
          donorData.lat !== undefined && donorData.lng !== undefined
            ? trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [donorData.lng, donorData.lat])
            : null,
      });
    }

    return this.findById(user.id, trx);
  },

  async updateProfile(userId, userFields, donorFields, trx = db) {
    if (Object.keys(userFields).length > 0) {
      await trx('users')
        .where({ id: userId })
        .update({ ...userFields, updated_at: trx.fn.now() });
    }

    if (Object.keys(donorFields).length > 0) {
      const existing = await trx('donor_profiles').where({ user_id: userId }).first();
      if (existing) {
        await trx('donor_profiles')
          .where({ user_id: userId })
          .update({ ...donorFields, updated_at: trx.fn.now() });
      }
    }

    return this.findById(userId, trx);
  },

  async updateLocation(userId, { lat, lng, city }, trx = db) {
    const updateData = {
      location: trx.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [lng, lat]),
      updated_at: trx.fn.now(),
    };
    if (city !== undefined) {
      updateData.city = city;
    }

    await trx('donor_profiles').where({ user_id: userId }).update(updateData);
    return this.findById(userId, trx);
  },

  async updateAvailability(userId, isAvailable, trx = db) {
    await trx('donor_profiles')
      .where({ user_id: userId })
      .update({ is_available: isAvailable, updated_at: trx.fn.now() });
    return this.findById(userId, trx);
  },

  async updateLastDonation(userId, donatedAt, trx = db) {
    await trx('donor_profiles')
      .where({ user_id: userId })
      .update({ last_donation_at: donatedAt, updated_at: trx.fn.now() });
  },

  async updatePassword(userId, passwordHash, trx = db) {
    await trx('users')
      .where({ id: userId })
      .update({ password_hash: passwordHash, updated_at: trx.fn.now() });
  },

  async markEmailVerified(userId, trx = db) {
    await trx('users')
      .where({ id: userId })
      .update({ email_verified: true, updated_at: trx.fn.now() });
  },

  async softDelete(userId, trx = db) {
    await trx('users')
      .where({ id: userId })
      .update({ status: 'deleted', updated_at: trx.fn.now() });
  },

  async upsertDeviceToken(userId, token, platform = 'android', trx = db) {
    const [row] = await trx('device_tokens')
      .insert({ user_id: userId, token, platform })
      .onConflict('token')
      .merge({ user_id: userId, platform, updated_at: trx.fn.now() })
      .returning(['id', 'user_id', 'platform', 'created_at', 'updated_at']);
    return row;
  },

  async deleteDeviceToken(userId, tokenId, trx = db) {
    return trx('device_tokens').where({ id: tokenId, user_id: userId }).del();
  },

  async listAdmin({ status, role, search, limit, offset }, trx = db) {
    const baseQuery = trx('users')
      .leftJoin('donor_profiles as dp', 'dp.user_id', 'users.id')
      .modify((qb) => {
        if (status) qb.where('users.status', status);
        if (role) qb.where('users.role', role);
        if (search) {
          qb.where((sub) => {
            sub
              .whereILike('users.name', `%${search}%`)
              .orWhereILike('users.email', `%${search}%`);
          });
        }
      });

    const [{ count }] = await baseQuery.clone().count('users.id as count');
    const items = await baseQuery
      .clone()
      .select(
        'users.id',
        'users.email',
        'users.name',
        'users.phone',
        'users.role',
        'users.status',
        'users.email_verified',
        'users.created_at',
        'dp.blood_group',
        'dp.city',
        'dp.is_available'
      )
      .orderBy('users.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return { items, total: Number(count) };
  },

  async updateStatus(userId, status, trx = db) {
    const [row] = await trx('users')
      .where({ id: userId })
      .update({ status, updated_at: trx.fn.now() })
      .returning(['id', 'email', 'name', 'role', 'status', 'updated_at']);
    return row;
  },
};

