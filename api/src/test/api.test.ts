import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createApp, resetDb } from './helpers';
import { totpCode } from '../common/crypto';

describe('auth, API keys and v1', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let token: string;
  let secret: string;
  let publicKey: string;

  const signup = {
    first_name: 'Temidayo',
    last_name: 'Hassan',
    business_name: 'Ade Stores Ltd',
    industry: 'ecommerce',
    email: 'owner@adestores.example',
    password: 'correct horse battery staple',
  };

  before(async () => {
    await resetDb();
    app = await createApp();
    http = request(app.getHttpServer());
  });
  after(() => app.close());

  it('health check works', async () => {
    const res = await http.get('/health').expect(200);
    assert.equal(res.body.status, 'ok');
  });

  it('signs up a business and returns test keys once', async () => {
    const res = await http.post('/auth/signup').send(signup).expect(201);
    assert.match(res.body.token, /^ey/);
    assert.match(res.body.keys.secret_key, /^sk_test_[0-9a-f]{48}$/);
    assert.match(res.body.keys.public_key, /^pk_test_[0-9a-f]{32}$/);
    token = res.body.token;
    secret = res.body.keys.secret_key;
    publicKey = res.body.keys.public_key;
  });

  it('rejects a duplicate email and weak input', async () => {
    const dup = await http.post('/auth/signup').send({ ...signup, email: 'OWNER@adestores.example' }).expect(409);
    assert.equal(dup.body.error.code, 'email_taken');
    const weak = await http.post('/auth/signup').send({ ...signup, email: 'b@x.example', password: 'short' }).expect(400);
    assert.equal(weak.body.error.type, 'invalid_request');
    assert.equal(weak.body.error.param, 'password');
    assert.match(weak.body.error.request_id, /^req_/);
  });

  it('rejects unknown fields', async () => {
    const res = await http.post('/auth/signup').send({ ...signup, email: 'c@x.example', is_admin: true }).expect(400);
    assert.equal(res.body.error.code, 'unknown_param');
  });

  it('never stores keys in plain text', async () => {
    const res = await http.get('/dashboard/keys').set('Authorization', `Bearer ${token}`).expect(200);
    assert.equal(res.body.data.length, 2);
    for (const k of res.body.data) {
      assert.ok(!JSON.stringify(k).includes(secret));
      assert.match(k.display, /\.\.\./);
    }
  });

  it('serves the balance with a secret key', async () => {
    const res = await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(200);
    assert.deepEqual(res.body, { currency: 'NGN', available: 0, pending: 0, reserved: 0, mode: 'test' });
  });

  it('rejects missing, wrong and public keys', async () => {
    assert.equal((await http.get('/v1/balance').expect(401)).body.error.code, 'missing_api_key');
    assert.equal((await http.get('/v1/balance').set('Authorization', 'Bearer sk_test_nope').expect(401)).body.error.code, 'invalid_api_key');
    assert.equal((await http.get('/v1/balance').set('Authorization', `Bearer ${publicKey}`).expect(403)).body.error.code, 'public_key_not_allowed');
  });

  it('rolling keys revokes the old secret at once', async () => {
    const res = await http.post('/dashboard/keys/test/roll').set('Authorization', `Bearer ${token}`).expect(200);
    const fresh = res.body.secret_key;
    assert.notEqual(fresh, secret);
    assert.equal((await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(401)).body.error.code, 'key_revoked');
    await http.get('/v1/balance').set('Authorization', `Bearer ${fresh}`).expect(200);
    secret = fresh;
  });

  it('refuses live keys while PayLab is in simulation', async () => {
    const res = await http.post('/dashboard/keys/live/roll').set('Authorization', `Bearer ${token}`).expect(403);
    assert.equal(res.body.error.code, 'live_mode_not_enabled');
  });

  it('enforces the IP allowlist', async () => {
    await http.put('/dashboard/keys/test/ip-allowlist').set('Authorization', `Bearer ${token}`).send({ ips: ['10.9.8.7'] }).expect(200);
    assert.equal((await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(403)).body.error.code, 'ip_not_allowed');
    await http.put('/dashboard/keys/test/ip-allowlist').set('Authorization', `Bearer ${token}`).send({ ips: [] }).expect(200);
    await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(200);
  });

  it('logs API requests for the dashboard', async () => {
    const res = await http.get('/dashboard/logs/test').set('Authorization', `Bearer ${token}`).expect(200);
    assert.ok(res.body.data.some((l: { path: string }) => l.path === '/v1/balance'));
  });

  it('turns on two-factor sign-in and requires it at login', async () => {
    const setup = await http.post('/dashboard/2fa/setup').set('Authorization', `Bearer ${token}`).expect(200);
    assert.match(setup.body.otpauth_url, /^otpauth:\/\/totp\/PayLab/);
    await http.post('/dashboard/2fa/enable').set('Authorization', `Bearer ${token}`).send({ code: '000000' }).expect(400);
    await http.post('/dashboard/2fa/enable').set('Authorization', `Bearer ${token}`).send({ code: totpCode(setup.body.secret) }).expect(200);

    const login = await http.post('/auth/login').send({ email: signup.email, password: signup.password }).expect(200);
    assert.equal(login.body.two_factor_required, true);
    assert.equal(login.body.token, undefined);
    // The challenge token cannot be used as a session.
    await http.get('/dashboard/me').set('Authorization', `Bearer ${login.body.challenge_token}`).expect(401);
    await http.post('/auth/login/2fa').send({ challenge_token: login.body.challenge_token, code: '123456' }).expect(401);
    const done = await http.post('/auth/login/2fa').send({ challenge_token: login.body.challenge_token, code: totpCode(setup.body.secret) }).expect(200);
    const me = await http.get('/dashboard/me').set('Authorization', `Bearer ${done.body.token}`).expect(200);
    assert.equal(me.body.user.two_factor_enabled, true);
    assert.equal(me.body.user.role, 'owner');
  });

  it('locks the account after 5 wrong passwords', async () => {
    for (let i = 0; i < 5; i++) await http.post('/auth/login').send({ email: signup.email, password: 'wrong password!!' }).expect(401);
    const res = await http.post('/auth/login').send({ email: signup.email, password: signup.password }).expect(403);
    assert.equal(res.body.error.code, 'account_locked');
  });

  it('writes a tamper-evident audit chain', async () => {
    const { DbService } = await import('../db/db.service');
    const rows = await app.get(DbService).query<{ prev_hash: string; hash: string }>('SELECT prev_hash, hash FROM audit_logs ORDER BY id');
    assert.ok(rows.length >= 3);
    for (let i = 1; i < rows.length; i++) assert.equal(rows[i].prev_hash, rows[i - 1].hash);
  });
});
