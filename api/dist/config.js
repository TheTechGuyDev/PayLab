"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** Load a local .env file (development only). Real deployments use platform secrets. */
function loadDotEnv() {
    const file = (0, node_path_1.join)(process.cwd(), '.env');
    if (!(0, node_fs_1.existsSync)(file))
        return;
    for (const line of (0, node_fs_1.readFileSync)(file, 'utf8').split('\n')) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m && process.env[m[1]] === undefined)
            process.env[m[1]] = m[2];
    }
}
loadDotEnv();
function required(name) {
    const v = process.env[name];
    if (!v)
        throw new Error(`Missing required environment variable ${name}`);
    return v;
}
exports.config = {
    get port() {
        return Number(process.env.PORT ?? 8080);
    },
    get databaseUrl() {
        return required('DATABASE_URL');
    },
    get jwtSecret() {
        const s = required('JWT_SECRET');
        if (s.length < 32)
            throw new Error('JWT_SECRET must be at least 32 characters');
        return s;
    },
    get encryptionKey() {
        const key = Buffer.from(required('ENCRYPTION_KEY'), 'base64');
        if (key.length !== 32)
            throw new Error('ENCRYPTION_KEY must be 32 bytes, base64 encoded');
        return key;
    },
    get corsOrigins() {
        return (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    },
    /** PayLab is simulation-only until CBN authorisation. Live mode stays off. */
    liveModeEnabled: false,
};
//# sourceMappingURL=config.js.map