"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newTotpSecret = exports.randomHex = exports.sha256 = void 0;
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
exports.safeEqual = safeEqual;
exports.encrypt = encrypt;
exports.decrypt = decrypt;
exports.base32Encode = base32Encode;
exports.base32Decode = base32Decode;
exports.totpCode = totpCode;
exports.verifyTotp = verifyTotp;
const node_crypto_1 = require("node:crypto");
const config_1 = require("../config");
/* ---------- Passwords (scrypt, memory-hard) ---------- */
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };
function scryptAsync(password, salt, N, r, p, keylen) {
    return new Promise((resolve, reject) => (0, node_crypto_1.scrypt)(password, salt, keylen, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));
}
async function hashPassword(password) {
    const salt = (0, node_crypto_1.randomBytes)(16);
    const key = await scryptAsync(password, salt, SCRYPT.N, SCRYPT.r, SCRYPT.p, SCRYPT.keylen);
    return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function verifyPassword(password, stored) {
    const [alg, N, r, p, salt, hash] = stored.split('$');
    if (alg !== 'scrypt')
        return false;
    const expected = Buffer.from(hash, 'base64');
    const key = await scryptAsync(password, Buffer.from(salt, 'base64'), Number(N), Number(r), Number(p), expected.length);
    return (0, node_crypto_1.timingSafeEqual)(key, expected);
}
/* ---------- Hashing and tokens ---------- */
const sha256 = (s) => (0, node_crypto_1.createHash)('sha256').update(s).digest('hex');
exports.sha256 = sha256;
const randomHex = (bytes) => (0, node_crypto_1.randomBytes)(bytes).toString('hex');
exports.randomHex = randomHex;
function safeEqual(a, b) {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && (0, node_crypto_1.timingSafeEqual)(x, y);
}
/* ---------- Field encryption (AES-256-GCM) for secrets stored in the DB ---------- */
function encrypt(plain) {
    const iv = (0, node_crypto_1.randomBytes)(12);
    const cipher = (0, node_crypto_1.createCipheriv)('aes-256-gcm', config_1.config.encryptionKey, iv);
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), data.toString('base64')].join('.');
}
function decrypt(token) {
    const [v, iv, tag, data] = token.split('.');
    if (v !== 'v1')
        throw new Error('unknown ciphertext version');
    const decipher = (0, node_crypto_1.createDecipheriv)('aes-256-gcm', config_1.config.encryptionKey, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}
/* ---------- TOTP (RFC 6238), works with any authenticator app ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
    let bits = 0;
    let value = 0;
    let out = '';
    for (const byte of buf) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += B32[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0)
        out += B32[(value << (5 - bits)) & 31];
    return out;
}
function base32Decode(s) {
    let bits = 0;
    let value = 0;
    const out = [];
    for (const ch of s.replace(/=+$/, '').toUpperCase()) {
        const idx = B32.indexOf(ch);
        if (idx < 0)
            continue;
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return Buffer.from(out);
}
const newTotpSecret = () => base32Encode((0, node_crypto_1.randomBytes)(20));
exports.newTotpSecret = newTotpSecret;
function totpCode(secret, time = Date.now(), step = 30) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(time / 1000 / step)));
    const h = (0, node_crypto_1.createHmac)('sha1', base32Decode(secret)).update(counter).digest();
    const offset = h[h.length - 1] & 0xf;
    const bin = ((h[offset] & 0x7f) << 24) | (h[offset + 1] << 16) | (h[offset + 2] << 8) | h[offset + 3];
    return String(bin % 1_000_000).padStart(6, '0');
}
/** Accepts the current code and one step either side for clock drift. */
function verifyTotp(secret, code, time = Date.now()) {
    if (!/^\d{6}$/.test(code))
        return false;
    return [-1, 0, 1].some((w) => safeEqual(totpCode(secret, time + w * 30_000), code));
}
//# sourceMappingURL=crypto.js.map