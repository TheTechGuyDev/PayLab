"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const supertest_1 = __importDefault(require("supertest"));
const helpers_1 = require("./helpers");
const crypto_1 = require("../common/crypto");
(0, node_test_1.describe)('auth, API keys and v1', () => {
    let app;
    let http;
    let token;
    let secret;
    let publicKey;
    const signup = {
        first_name: 'Temidayo',
        last_name: 'Hassan',
        business_name: 'Ade Stores Ltd',
        industry: 'ecommerce',
        email: 'owner@adestores.example',
        password: 'correct horse battery staple',
    };
    (0, node_test_1.before)(async () => {
        await (0, helpers_1.resetDb)();
        app = await (0, helpers_1.createApp)();
        http = (0, supertest_1.default)(app.getHttpServer());
    });
    (0, node_test_1.after)(() => app.close());
    (0, node_test_1.it)('health check works', async () => {
        const res = await http.get('/health').expect(200);
        strict_1.default.equal(res.body.status, 'ok');
    });
    (0, node_test_1.it)('signs up a business and returns test keys once', async () => {
        const res = await http.post('/auth/signup').send(signup).expect(201);
        strict_1.default.match(res.body.token, /^ey/);
        strict_1.default.match(res.body.keys.secret_key, /^sk_test_[0-9a-f]{48}$/);
        strict_1.default.match(res.body.keys.public_key, /^pk_test_[0-9a-f]{32}$/);
        token = res.body.token;
        secret = res.body.keys.secret_key;
        publicKey = res.body.keys.public_key;
    });
    (0, node_test_1.it)('rejects a duplicate email and weak input', async () => {
        const dup = await http.post('/auth/signup').send({ ...signup, email: 'OWNER@adestores.example' }).expect(409);
        strict_1.default.equal(dup.body.error.code, 'email_taken');
        const weak = await http.post('/auth/signup').send({ ...signup, email: 'b@x.example', password: 'short' }).expect(400);
        strict_1.default.equal(weak.body.error.type, 'invalid_request');
        strict_1.default.equal(weak.body.error.param, 'password');
        strict_1.default.match(weak.body.error.request_id, /^req_/);
    });
    (0, node_test_1.it)('rejects unknown fields', async () => {
        const res = await http.post('/auth/signup').send({ ...signup, email: 'c@x.example', is_admin: true }).expect(400);
        strict_1.default.equal(res.body.error.code, 'unknown_param');
    });
    (0, node_test_1.it)('never stores keys in plain text', async () => {
        const res = await http.get('/dashboard/keys').set('Authorization', `Bearer ${token}`).expect(200);
        strict_1.default.equal(res.body.data.length, 2);
        for (const k of res.body.data) {
            strict_1.default.ok(!JSON.stringify(k).includes(secret));
            strict_1.default.match(k.display, /\.\.\./);
        }
    });
    (0, node_test_1.it)('serves the balance with a secret key', async () => {
        const res = await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(200);
        strict_1.default.deepEqual(res.body, { currency: 'NGN', available: 0, pending: 0, reserved: 0, mode: 'test' });
    });
    (0, node_test_1.it)('rejects missing, wrong and public keys', async () => {
        strict_1.default.equal((await http.get('/v1/balance').expect(401)).body.error.code, 'missing_api_key');
        strict_1.default.equal((await http.get('/v1/balance').set('Authorization', 'Bearer sk_test_nope').expect(401)).body.error.code, 'invalid_api_key');
        strict_1.default.equal((await http.get('/v1/balance').set('Authorization', `Bearer ${publicKey}`).expect(403)).body.error.code, 'public_key_not_allowed');
    });
    (0, node_test_1.it)('rolling keys revokes the old secret at once', async () => {
        const res = await http.post('/dashboard/keys/test/roll').set('Authorization', `Bearer ${token}`).expect(200);
        const fresh = res.body.secret_key;
        strict_1.default.notEqual(fresh, secret);
        strict_1.default.equal((await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(401)).body.error.code, 'key_revoked');
        await http.get('/v1/balance').set('Authorization', `Bearer ${fresh}`).expect(200);
        secret = fresh;
    });
    (0, node_test_1.it)('refuses live keys while PayLab is in simulation', async () => {
        const res = await http.post('/dashboard/keys/live/roll').set('Authorization', `Bearer ${token}`).expect(403);
        strict_1.default.equal(res.body.error.code, 'live_mode_not_enabled');
    });
    (0, node_test_1.it)('enforces the IP allowlist', async () => {
        await http.put('/dashboard/keys/test/ip-allowlist').set('Authorization', `Bearer ${token}`).send({ ips: ['10.9.8.7'] }).expect(200);
        strict_1.default.equal((await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(403)).body.error.code, 'ip_not_allowed');
        await http.put('/dashboard/keys/test/ip-allowlist').set('Authorization', `Bearer ${token}`).send({ ips: [] }).expect(200);
        await http.get('/v1/balance').set('Authorization', `Bearer ${secret}`).expect(200);
    });
    (0, node_test_1.it)('logs API requests for the dashboard', async () => {
        const res = await http.get('/dashboard/logs/test').set('Authorization', `Bearer ${token}`).expect(200);
        strict_1.default.ok(res.body.data.some((l) => l.path === '/v1/balance'));
    });
    (0, node_test_1.it)('turns on two-factor sign-in and requires it at login', async () => {
        const setup = await http.post('/dashboard/2fa/setup').set('Authorization', `Bearer ${token}`).expect(200);
        strict_1.default.match(setup.body.otpauth_url, /^otpauth:\/\/totp\/PayLab/);
        await http.post('/dashboard/2fa/enable').set('Authorization', `Bearer ${token}`).send({ code: '000000' }).expect(400);
        await http.post('/dashboard/2fa/enable').set('Authorization', `Bearer ${token}`).send({ code: (0, crypto_1.totpCode)(setup.body.secret) }).expect(200);
        const login = await http.post('/auth/login').send({ email: signup.email, password: signup.password }).expect(200);
        strict_1.default.equal(login.body.two_factor_required, true);
        strict_1.default.equal(login.body.token, undefined);
        // The challenge token cannot be used as a session.
        await http.get('/dashboard/me').set('Authorization', `Bearer ${login.body.challenge_token}`).expect(401);
        await http.post('/auth/login/2fa').send({ challenge_token: login.body.challenge_token, code: '123456' }).expect(401);
        const done = await http.post('/auth/login/2fa').send({ challenge_token: login.body.challenge_token, code: (0, crypto_1.totpCode)(setup.body.secret) }).expect(200);
        const me = await http.get('/dashboard/me').set('Authorization', `Bearer ${done.body.token}`).expect(200);
        strict_1.default.equal(me.body.user.two_factor_enabled, true);
        strict_1.default.equal(me.body.user.role, 'owner');
    });
    (0, node_test_1.it)('locks the account after 5 wrong passwords', async () => {
        for (let i = 0; i < 5; i++)
            await http.post('/auth/login').send({ email: signup.email, password: 'wrong password!!' }).expect(401);
        const res = await http.post('/auth/login').send({ email: signup.email, password: signup.password }).expect(403);
        strict_1.default.equal(res.body.error.code, 'account_locked');
    });
    (0, node_test_1.it)('writes a tamper-evident audit chain', async () => {
        const { DbService } = await Promise.resolve().then(() => __importStar(require('../db/db.service')));
        const rows = await app.get(DbService).query('SELECT prev_hash, hash FROM audit_logs ORDER BY id');
        strict_1.default.ok(rows.length >= 3);
        for (let i = 1; i < rows.length; i++)
            strict_1.default.equal(rows[i].prev_hash, rows[i - 1].hash);
    });
});
//# sourceMappingURL=api.test.js.map