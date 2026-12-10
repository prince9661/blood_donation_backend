import { db } from '../config/database.js';

export const settingsRepository = {
  async getAll(trx = db) {
    const rows = await trx('settings').select('key', 'value', 'description', 'updated_at');
    return rows;
  },

  async getMap(trx = db) {
    const rows = await this.getAll(trx);
    const map = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    return map;
  },

  async getValue(key, defaultValue = null, trx = db) {
    const row = await trx('settings').where({ key }).first();
    return row ? row.value : defaultValue;
  },

  async upsert(key, value, description, trx = db) {
    const payload = {
      key,
      value: JSON.stringify(value),
      updated_at: trx.fn.now(),
    };
    if (description !== undefined) {
      payload.description = description;
    }

    const [row] = await trx('settings')
      .insert(payload)
      .onConflict('key')
      .merge()
      .returning('*');
    return row;
  },
};

