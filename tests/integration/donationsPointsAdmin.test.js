import request from 'supertest';
import { createApp } from '../../src/app.js';
import { db } from '../../src/config/database.js';
import { stopBoss } from '../../src/jobs/boss.js';
import { closeTestDb, resetTestDatabase } from '../helpers/testDb.js';

const app = createApp();

describe('Donations, Points Ledger, Badges, Hospital & Admin RBAC', () => {
  let adminToken;
  let hospitalToken;
  let donorToken;
  let donorId;
  let requestId;

  beforeAll(async () => {
    await resetTestDatabase();

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@blooddonation.local',
      password: 'Admin@123456',
    });
    adminToken = adminLogin.body.data.accessToken;

    const hospitalLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'city.hospital@blooddonation.local',
      password: 'Hospital@123456',
    });
    hospitalToken = hospitalLogin.body.data.accessToken;

    const donorLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'donor.one@blooddonation.local',
      password: 'Donor@123456',
    });
    donorToken = donorLogin.body.data.accessToken;
    donorId = donorLogin.body.data.user.id;
  });

  afterAll(async () => {
    await stopBoss();
    await closeTestDb();
  });

  test('enforces RBAC on admin routes', async () => {
    const res = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${donorToken}`);
    expect(res.status).toBe(403);
  });

  test('hospital records and confirms donation -> awards points in ledger, updates last_donation_at, awards badges', async () => {
    // Create a critical blood request
    const reqRes = await request(app)
      .post('/api/v1/blood-requests')
      .set('Authorization', `Bearer ${hospitalToken}`)
      .send({
        patientName: 'Critical Case',
        bloodGroup: 'O-',
        unitsNeeded: 1,
        urgency: 'critical',
        lat: 12.975,
        lng: 77.606,
      });
    expect(reqRes.status).toBe(201);
    requestId = reqRes.body.data.id;

    // Record donation
    const recordRes = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${hospitalToken}`)
      .send({
        requestId,
        donorId,
        bloodGroup: 'O-',
        units: 1,
      });
    expect(recordRes.status).toBe(201);
    const donationId = recordRes.body.data.id;

    // Confirm donation
    const confirmRes = await request(app)
      .post(`/api/v1/donations/${donationId}/confirm`)
      .set('Authorization', `Bearer ${hospitalToken}`);
    expect(confirmRes.status).toBe(200);
    // 100 base + 50 critical bonus = 150
    expect(confirmRes.body.data.pointsAwarded).toBe(150);

    // Check donor points & ledger
    const pointsRes = await request(app)
      .get('/api/v1/users/me/points')
      .set('Authorization', `Bearer ${donorToken}`);
    expect(pointsRes.status).toBe(200);
    expect(pointsRes.body.data.balance).toBe(150);
    expect(pointsRes.body.data.ledger).toHaveLength(1);

    // Check badges (first_donation + lifesaver)
    const badgesRes = await request(app)
      .get('/api/v1/users/me/badges')
      .set('Authorization', `Bearer ${donorToken}`);
    expect(badgesRes.status).toBe(200);
    const badgeCodes = badgesRes.body.data.map((b) => b.code);
    expect(badgeCodes).toContain('first_donation');
    expect(badgeCodes).toContain('lifesaver');

    // Check donor last_donation_at was updated
    const profile = await db('donor_profiles').where({ user_id: donorId }).first();
    expect(profile.last_donation_at).not.toBeNull();

    // Check leaderboard
    const lbRes = await request(app)
      .get('/api/v1/leaderboard')
      .set('Authorization', `Bearer ${donorToken}`);
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.data[0].total_points).toBe(150);
  });

  test('admin can view stats, manage reports, update settings, and inspect audit logs', async () => {
    const statsRes = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalConfirmedDonations).toBeGreaterThanOrEqual(1);

    const settingsRes = await request(app)
      .patch('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ donor_cooldown_days: 56 });
    expect(settingsRes.status).toBe(200);

    const logsRes = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(1);
  });
});

