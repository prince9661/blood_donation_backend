export async function up(knex) {
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
  await knex.raw('CREATE EXTENSION IF NOT EXISTS "postgis"');

  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('email', 255).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('name', 120).notNullable();
    t.string('phone', 30);
    t.date('dob');
    t.string('gender', 20);
    t.string('role', 20).notNullable().defaultTo('user');
    t.string('status', 20).notNullable().defaultTo('active');
    t.boolean('email_verified').notNullable().defaultTo(false);
    t.timestamps(true, true);
  });

  await knex.schema.createTable('refresh_tokens', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.uuid('family_id').notNullable();
    t.string('token_hash', 128).notNullable().unique();
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('revoked_at', { useTz: true });
    t.uuid('replaced_by_token_id').references('id').inTable('refresh_tokens').onDelete('SET NULL');
    t.timestamps(true, true);
    t.index(['user_id']);
    t.index(['family_id']);
  });

  await knex.schema.createTable('email_verification_tokens', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('token_hash', 128).notNullable().unique();
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('used_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['user_id']);
  });

  await knex.schema.createTable('password_reset_tokens', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('token_hash', 128).notNullable().unique();
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('used_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['user_id']);
  });

  await knex.schema.createTable('donor_profiles', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().unique().references('id').inTable('users').onDelete('CASCADE');
    t.string('blood_group', 5).notNullable();
    t.specificType('location', 'geography(Point, 4326)');
    t.string('city', 120);
    t.timestamp('last_donation_at', { useTz: true });
    t.boolean('is_available').notNullable().defaultTo(true);
    t.timestamps(true, true);
    t.index(['blood_group', 'is_available']);
    t.index(['city']);
  });
  await knex.raw('CREATE INDEX donor_profiles_location_gist ON donor_profiles USING GIST (location)');

  await knex.schema.createTable('hospitals', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().unique().references('id').inTable('users').onDelete('CASCADE');
    t.string('name', 200).notNullable();
    t.string('email', 255).notNullable();
    t.string('phone', 30);
    t.string('address', 500);
    t.string('city', 120);
    t.string('license_number', 100);
    t.specificType('location', 'geography(Point, 4326)');
    t.string('verification_status', 20).notNullable().defaultTo('pending');
    t.uuid('verified_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('verified_at', { useTz: true });
    t.string('rejection_reason', 500);
    t.timestamps(true, true);
    t.index(['verification_status']);
    t.index(['city']);
  });
  await knex.raw('CREATE INDEX hospitals_location_gist ON hospitals USING GIST (location)');

  await knex.schema.createTable('hospital_inventory', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('hospital_id').notNullable().references('id').inTable('hospitals').onDelete('CASCADE');
    t.string('blood_group', 5).notNullable();
    t.integer('units_available').notNullable().defaultTo(0);
    t.timestamps(true, true);
    t.unique(['hospital_id', 'blood_group']);
  });

  await knex.schema.createTable('blood_requests', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('requester_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.uuid('hospital_id').references('id').inTable('hospitals').onDelete('SET NULL');
    t.string('patient_name', 120).notNullable();
    t.string('blood_group', 5).notNullable();
    t.integer('units_needed').notNullable().defaultTo(1);
    t.integer('units_fulfilled').notNullable().defaultTo(0);
    t.string('urgency', 20).notNullable().defaultTo('normal');
    t.specificType('location', 'geography(Point, 4326)').notNullable();
    t.string('address', 500);
    t.string('city', 120);
    t.string('contact_phone', 30);
    t.text('note');
    t.string('status', 20).notNullable().defaultTo('open');
    t.integer('current_stage').notNullable().defaultTo(1);
    t.timestamp('expires_at', { useTz: true }).notNullable();
    t.timestamp('fulfilled_at', { useTz: true });
    t.timestamp('cancelled_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['status', 'blood_group', 'urgency']);
    t.index(['requester_id']);
    t.index(['hospital_id']);
  });
  await knex.raw('CREATE INDEX blood_requests_location_gist ON blood_requests USING GIST (location)');

  await knex.schema.createTable('request_notifications', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('request_id').notNullable().references('id').inTable('blood_requests').onDelete('CASCADE');
    t.uuid('donor_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.integer('stage').notNullable();
    t.timestamp('sent_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamps(true, true);
    t.unique(['request_id', 'donor_id']);
    t.index(['request_id', 'stage']);
  });

  await knex.schema.createTable('request_responses', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('request_id').notNullable().references('id').inTable('blood_requests').onDelete('CASCADE');
    t.uuid('donor_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('status', 20).notNullable();
    t.text('note');
    t.timestamp('responded_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamps(true, true);
    t.unique(['request_id', 'donor_id']);
    t.index(['request_id', 'status']);
  });

  await knex.schema.createTable('donations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('request_id').references('id').inTable('blood_requests').onDelete('SET NULL');
    t.uuid('donor_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.uuid('hospital_id').notNullable().references('id').inTable('hospitals').onDelete('CASCADE');
    t.string('blood_group', 5).notNullable();
    t.integer('units').notNullable().defaultTo(1);
    t.string('status', 20).notNullable().defaultTo('pending');
    t.string('rejection_reason', 500);
    t.uuid('recorded_by').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.uuid('confirmed_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('donated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('confirmed_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['donor_id']);
    t.index(['hospital_id']);
    t.index(['request_id']);
    t.index(['status']);
  });

  await knex.schema.createTable('points_ledger', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.uuid('donation_id').references('id').inTable('donations').onDelete('SET NULL');
    t.integer('points').notNullable();
    t.string('reason', 80).notNullable();
    t.text('description');
    t.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
    t.index(['user_id']);
  });

  await knex.schema.createTable('badges', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('code', 60).notNullable().unique();
    t.string('name', 120).notNullable();
    t.text('description');
    t.string('icon', 120);
    t.string('criteria_type', 40).notNullable();
    t.integer('criteria_value').notNullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('user_badges', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.uuid('badge_id').notNullable().references('id').inTable('badges').onDelete('CASCADE');
    t.timestamp('awarded_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamps(true, true);
    t.unique(['user_id', 'badge_id']);
  });

  await knex.schema.createTable('notifications', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('type', 60).notNullable();
    t.string('title', 200).notNullable();
    t.text('body').notNullable();
    t.jsonb('data').defaultTo('{}');
    t.boolean('is_read').notNullable().defaultTo(false);
    t.timestamp('read_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['user_id', 'is_read']);
  });

  await knex.schema.createTable('device_tokens', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('token', 512).notNullable().unique();
    t.string('platform', 20).notNullable().defaultTo('android');
    t.timestamps(true, true);
    t.index(['user_id']);
  });

  await knex.schema.createTable('reports', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('request_id').notNullable().references('id').inTable('blood_requests').onDelete('CASCADE');
    t.uuid('reporter_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.string('reason', 120).notNullable();
    t.text('description');
    t.string('status', 20).notNullable().defaultTo('open');
    t.uuid('resolved_by').references('id').inTable('users').onDelete('SET NULL');
    t.text('resolution_note');
    t.timestamp('resolved_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['status']);
    t.index(['request_id']);
  });

  await knex.schema.createTable('audit_logs', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('actor_id').references('id').inTable('users').onDelete('SET NULL');
    t.string('action', 100).notNullable();
    t.string('entity_type', 60).notNullable();
    t.string('entity_id', 100);
    t.jsonb('metadata').defaultTo('{}');
    t.string('ip_address', 64);
    t.timestamps(true, true);
    t.index(['actor_id']);
    t.index(['entity_type', 'entity_id']);
  });

  await knex.schema.createTable('settings', (t) => {
    t.string('key', 100).primary();
    t.jsonb('value').notNullable();
    t.string('description', 500);
    t.timestamps(true, true);
  });
}

export async function down(knex) {
  const tables = [
    'settings',
    'audit_logs',
    'reports',
    'device_tokens',
    'notifications',
    'user_badges',
    'badges',
    'points_ledger',
    'donations',
    'request_responses',
    'request_notifications',
    'blood_requests',
    'hospital_inventory',
    'hospitals',
    'donor_profiles',
    'password_reset_tokens',
    'email_verification_tokens',
    'refresh_tokens',
    'users',
  ];

  for (const table of tables) {
    await knex.schema.dropTableIfExists(table);
  }
}

