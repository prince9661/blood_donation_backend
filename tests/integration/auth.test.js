import request from 'supertest';
import { createApp } from '../../src/app.js';
import { closeTestDb, resetTestDatabase } from '../helpers/testDb.js';

const app = createApp();

describe('Auth Flow & Refresh Token Rotation / Reuse Detection', () => {
  beforeAll(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  test('registers user, verifies email, logs in, rotates refresh token, and revokes family on reuse', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      email: 'auth.tester@blooddonation.local',
      password: 'Password@123',
      name: 'Auth Tester',
      phone: '+919999999999',
      dob: '1996-03-15',
      gender: 'male',
      bloodGroup: 'O+',
      city: 'Bengaluru',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);
    const { accessToken, refreshToken, verificationToken } = registerRes.body.data;
    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();

    // Verify email
    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: verificationToken });
    expect(verifyRes.status).toBe(200);

    // Access protected route
    const meRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email_verified).toBe(true);

    // Rotate refresh token
    const rotateRes = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken });
    expect(rotateRes.status).toBe(200);
    const rotatedRefreshToken = rotateRes.body.data.refreshToken;
    expect(rotatedRefreshToken).not.toBe(refreshToken);

    // Reuse the OLD refreshToken -> triggers family revocation
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken });
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Now the rotated token from the same family must also be rejected
    const afterReuseRes = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: rotatedRefreshToken });
    expect(afterReuseRes.status).toBe(401);
  });

  test('forgot password, reset password, and logout-all', async () => {
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'auth.tester@blooddonation.local' });
    expect(forgotRes.status).toBe(200);
    const { resetToken } = forgotRes.body.data;
    expect(resetToken).toBeDefined();

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'NewPassword@123' });
    expect(resetRes.status).toBe(200);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'auth.tester@blooddonation.local', password: 'NewPassword@123' });
    expect(loginRes.status).toBe(200);

    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    expect(logoutAllRes.status).toBe(200);

    const refreshAfterLogout = await request(app)
      .post('/api/v1/auth/refresh-token')
      .send({ refreshToken: loginRes.body.data.refreshToken });
    expect(refreshAfterLogout.status).toBe(401);
  });
});

