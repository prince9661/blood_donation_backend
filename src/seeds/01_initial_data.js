import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { hashPassword } from '../utils/crypto.js';

export async function seed(knex) {
  const defaultSettings = [
    {
      key: 'escalation_radii_km',
      value: JSON.stringify([2, 5, 10]),
      description: 'Geo-ring radii in km for stages 1, 2, and 3 before notifying all compatible donors',
    },
    {
      key: 'escalation_wait_seconds',
      value: JSON.stringify({ normal: 300, urgent: 300, critical: 120 }),
      description: 'Wait time in seconds between escalation stages per urgency level',
    },
    {
      key: 'donor_cooldown_days',
      value: JSON.stringify(90),
      description: 'Minimum days required between whole blood donations',
    },
    {
      key: 'donor_min_age',
      value: JSON.stringify(18),
      description: 'Minimum eligible donor age in years',
    },
    {
      key: 'donor_max_age',
      value: JSON.stringify(65),
      description: 'Maximum eligible donor age in years',
    },
    {
      key: 'points_per_donation',
      value: JSON.stringify(100),
      description: 'Base points awarded when a hospital confirms a donation',
    },
    {
      key: 'critical_bonus_points',
      value: JSON.stringify(50),
      description: 'Additional bonus points for confirmed critical request donations',
    },
  ];

  for (const setting of defaultSettings) {
    await knex('settings')
      .insert(setting)
      .onConflict('key')
      .ignore();
  }

  const defaultBadges = [
    {
      code: 'first_donation',
      name: 'First Drop',
      description: 'Completed your first confirmed blood donation',
      icon: 'droplet',
      criteria_type: 'donations_count',
      criteria_value: 1,
    },
    {
      code: 'five_donations',
      name: 'Steady Hero',
      description: 'Completed 5 confirmed blood donations',
      icon: 'award',
      criteria_type: 'donations_count',
      criteria_value: 5,
    },
    {
      code: 'ten_donations',
      name: 'Life Guardian',
      description: 'Completed 10 confirmed blood donations',
      icon: 'shield',
      criteria_type: 'donations_count',
      criteria_value: 10,
    },
    {
      code: 'lifesaver',
      name: 'Lifesaver',
      description: 'Responded and donated for a critical blood request',
      icon: 'heart-pulse',
      criteria_type: 'critical_donations',
      criteria_value: 1,
    },
    {
      code: 'point_champion',
      name: 'Point Champion',
      description: 'Earned 500 or more donation points',
      icon: 'trophy',
      criteria_type: 'points_total',
      criteria_value: 500,
    },
  ];

  for (const badge of defaultBadges) {
    await knex('badges')
      .insert(badge)
      .onConflict('code')
      .ignore();
  }

  const adminEmail = 'admin@blooddonation.local';
  const existingAdmin = await knex('users').where({ email: adminEmail }).first();
  if (!existingAdmin) {
    const adminHash = await hashPassword('Admin@123456');
    await knex('users').insert({
      email: adminEmail,
      password_hash: adminHash,
      name: 'Platform Admin',
      phone: '+919000000000',
      dob: '1990-01-01',
      gender: 'other',
      role: 'admin',
      status: 'active',
      email_verified: true,
    });
  }

  const donorSeeds = [
    {
      email: 'donor.one@blooddonation.local',
      name: 'Aarav Sharma',
      phone: '+919800000001',
      dob: '1995-05-15',
      gender: 'male',
      blood_group: 'O-',
      city: 'Bengaluru',
      lat: 12.9716,
      lng: 77.5946,
    },
    {
      email: 'donor.two@blooddonation.local',
      name: 'Priya Nair',
      phone: '+919800000002',
      dob: '1993-08-22',
      gender: 'female',
      blood_group: 'A+',
      city: 'Bengaluru',
      lat: 12.981,
      lng: 77.605,
    },
    {
      email: 'donor.three@blooddonation.local',
      name: 'Rohan Verma',
      phone: '+919800000003',
      dob: '1991-11-10',
      gender: 'male',
      blood_group: 'B+',
      city: 'Bengaluru',
      lat: 12.9352,
      lng: 77.6245,
    },
  ];

  const donorPasswordHash = await hashPassword('Donor@123456');
  for (const d of donorSeeds) {
    const existing = await knex('users').where({ email: d.email }).first();
    if (!existing) {
      const [user] = await knex('users')
        .insert({
          email: d.email,
          password_hash: donorPasswordHash,
          name: d.name,
          phone: d.phone,
          dob: d.dob,
          gender: d.gender,
          role: 'user',
          status: 'active',
          email_verified: true,
        })
        .returning('*');

      await knex('donor_profiles').insert({
        user_id: user.id,
        blood_group: d.blood_group,
        city: d.city,
        is_available: true,
        location: knex.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [d.lng, d.lat]),
      });
    }
  }

  const hospitalSeeds = [
    {
      email: 'city.hospital@blooddonation.local',
      name: 'City Central Blood Bank & Hospital',
      phone: '+918040000001',
      address: '100 MG Road, Bengaluru',
      city: 'Bengaluru',
      license_number: 'KA-BLR-BB-001',
      lat: 12.975,
      lng: 77.606,
      verification_status: 'approved',
    },
    {
      email: 'metro.hospital@blooddonation.local',
      name: 'Metro Care Hospital',
      phone: '+918040000002',
      address: '45 Indiranagar 100ft Rd, Bengaluru',
      city: 'Bengaluru',
      license_number: 'KA-BLR-BB-002',
      lat: 12.9784,
      lng: 77.6408,
      verification_status: 'pending',
    },
  ];

  const hospitalPasswordHash = await hashPassword('Hospital@123456');
  for (const h of hospitalSeeds) {
    const existing = await knex('users').where({ email: h.email }).first();
    if (!existing) {
      const [user] = await knex('users')
        .insert({
          email: h.email,
          password_hash: hospitalPasswordHash,
          name: h.name,
          phone: h.phone,
          role: 'hospital',
          status: 'active',
          email_verified: true,
        })
        .returning('*');

      const [hospital] = await knex('hospitals')
        .insert({
          user_id: user.id,
          name: h.name,
          email: h.email,
          phone: h.phone,
          address: h.address,
          city: h.city,
          license_number: h.license_number,
          verification_status: h.verification_status,
          verified_at: h.verification_status === 'approved' ? knex.fn.now() : null,
          location: knex.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [h.lng, h.lat]),
        })
        .returning('*');

      const inventoryRows = BLOOD_GROUPS.map((bg) => ({
        hospital_id: hospital.id,
        blood_group: bg,
        units_available: h.verification_status === 'approved' ? 5 : 0,
      }));
      await knex('hospital_inventory').insert(inventoryRows);
    }
  }
}

