import request from 'supertest';
import { createApp } from '../../src/app.js';
import { db } from '../../src/config/database.js';
import { stopBoss } from '../../src/jobs/boss.js';
import { registerEscalationWorker } from '../../src/services/escalation.service.js';
import { hashPassword } from '../../src/utils/crypto.js';
import { closeTestDb, resetTestDatabase } from '../helpers/testDb.js';

const app = createApp();

async function createDonor({ email, name, bloodGroup, lat, lng }) {
  const passwordHash = await hashPassword('Donor@123456');
  const [user] = await db('users')
    .insert({
      email,
      password_hash: passwordHash,
      name,
      phone: '+919800012345',
      dob: '1994-06-01',
      gender: 'male',
      role: 'user',
      status: 'active',
      email_verified: true,
    })
    .returning('*');

  await db('donor_profiles').insert({
    user_id: user.id,
    blood_group: bloodGroup,
    city: 'TestCity',
    is_available: true,
    location: db.raw('ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography', [lng, lat]),
  });

  return user;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Geo Queries, Escalation Chain & Donor Responses', () => {
  let requesterToken;
  let donor1km;
  let donor3km;
  let donor7km;
  let donor20km;
  let donor1kmToken;

  beforeAll(async () => {
    await resetTestDatabase();

    // Set fast escalation wait times (1 second) for testing
    await db('settings')
      .where({ key: 'escalation_wait_seconds' })
      .update({ value: JSON.stringify({ normal: 1, urgent: 1, critical: 1 }) });

    await registerEscalationWorker();

    // Requester at (12.9716, 77.5946)
    const reqRes = await request(app).post('/api/v1/auth/register').send({
      email: 'requester@blooddonation.local',
      password: 'Password@123',
      name: 'Requester User',
      phone: '+919911111111',
      dob: '1992-01-01',
      bloodGroup: 'A+',
    });
    requesterToken = reqRes.body.data.accessToken;

    // Seed compatible donors at known distances from (12.9716, 77.5946)
    // 0.009 deg lat ~ 1.0 km
    donor1km = await createDonor({
      email: 'ring1@blooddonation.local',
      name: 'Donor 1km',
      bloodGroup: 'O-',
      lat: 12.9806,
      lng: 77.5946,
    });
    // 0.031 deg lat ~ 3.45 km (inside 5 km ring, outside 2 km ring)
    donor3km = await createDonor({
      email: 'ring2@blooddonation.local',
      name: 'Donor 3km',
      bloodGroup: 'A+',
      lat: 13.0026,
      lng: 77.5946,
    });
    // 0.068 deg lat ~ 7.56 km (inside 10 km ring, outside 5 km ring)
    donor7km = await createDonor({
      email: 'ring3@blooddonation.local',
      name: 'Donor 7km',
      bloodGroup: 'O+',
      lat: 13.0396,
      lng: 77.5946,
    });
    // 0.18 deg lat ~ 20 km (stage 4: all compatible users)
    donor20km = await createDonor({
      email: 'ring4@blooddonation.local',
      name: 'Donor 20km',
      bloodGroup: 'A-',
      lat: 13.1516,
      lng: 77.5946,
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'ring1@blooddonation.local',
      password: 'Donor@123456',
    });
    donor1kmToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await stopBoss();
    await closeTestDb();
  });

  test('executes full 2km -> 5km -> 10km -> all escalation chain without duplicate notifications', async () => {
    const createRes = await request(app)
      .post('/api/v1/blood-requests')
      .set('Authorization', `Bearer ${requesterToken}`)
      .send({
        patientName: 'Emergency Patient',
        bloodGroup: 'A+',
        unitsNeeded: 2,
        urgency: 'critical',
        lat: 12.9716,
        lng: 77.5946,
        address: 'Secret Ward 4, City Hospital',
        city: 'TestCity',
        contactPhone: '+919911111111',
      });

    expect(createRes.status).toBe(201);
    const requestId = createRes.body.data.id;

    // Immediately after creation: Stage 1 (2km) should have notified donor1km only
    const stage1Rows = await db('request_notifications').where({ request_id: requestId });
    const stage1DonorIds = stage1Rows.map((r) => r.donor_id);
    expect(stage1DonorIds).toContain(donor1km.id);
    expect(stage1DonorIds).not.toContain(donor3km.id);

    // Poll until pg-boss completes stages 2, 3, 4 (1s wait each)
    let allNotifs = [];
    let notifiedMap = new Map();
    for (let i = 0; i < 30; i++) {
      allNotifs = await db('request_notifications').where({ request_id: requestId });
      notifiedMap = new Map(allNotifs.map((n) => [n.donor_id, n.stage]));
      if (notifiedMap.has(donor20km.id)) break;
      await wait(500);
    }

    expect(notifiedMap.get(donor1km.id)).toBe(1);
    expect(notifiedMap.get(donor3km.id)).toBe(2);
    expect(notifiedMap.get(donor7km.id)).toBe(3);
    expect(notifiedMap.get(donor20km.id)).toBe(4);

    // Verify no donor was notified twice (unique count == total count)
    expect(new Set(allNotifs.map((n) => n.donor_id)).size).toBe(allNotifs.length);

    // Privacy check: before accepting, donor1km cannot see exact location/phone
    const beforeAcceptRes = await request(app)
      .get(`/api/v1/blood-requests/${requestId}`)
      .set('Authorization', `Bearer ${donor1kmToken}`);
    expect(beforeAcceptRes.status).toBe(200);
    expect(beforeAcceptRes.body.data.contact_phone).toBeNull();
    expect(beforeAcceptRes.body.data.lat).toBeNull();
    expect(beforeAcceptRes.body.data.location_hidden).toBe(true);

    // Donor accepts -> exact location and phone are revealed
    const acceptRes = await request(app)
      .post(`/api/v1/blood-requests/${requestId}/responses`)
      .set('Authorization', `Bearer ${donor1kmToken}`)
      .send({ status: 'accepted', note: 'On my way' });
    expect(acceptRes.status).toBe(201);
    expect(acceptRes.body.data.request.contact_phone).toBe('+919911111111');
    expect(acceptRes.body.data.request.lat).toBeCloseTo(12.9716, 3);

    const responseId = acceptRes.body.data.response.id;

    // Donor withdraws response
    const withdrawRes = await request(app)
      .patch(`/api/v1/blood-requests/${requestId}/responses/${responseId}`)
      .set('Authorization', `Bearer ${donor1kmToken}`);
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.data.status).toBe('withdrawn');
  }, 15000);
});

