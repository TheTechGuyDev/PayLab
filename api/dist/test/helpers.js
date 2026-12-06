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
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetDb = resetDb;
exports.createApp = createApp;
require("reflect-metadata");
const pg_1 = require("pg");
const testing_1 = require("@nestjs/testing");
process.env.DATABASE_URL ??= 'postgres://paylab:paylab@localhost:5432/paylab_test';
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-test-secret';
process.env.ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString('base64');
/** Wipe the test database and apply all migrations. */
async function resetDb() {
    const c = new pg_1.Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await c.end();
    const { migrate } = await Promise.resolve().then(() => __importStar(require('../db/migrate')));
    await migrate(process.env.DATABASE_URL, () => undefined);
}
async function createApp() {
    const { AppModule } = await Promise.resolve().then(() => __importStar(require('../app.module')));
    const { configure } = await Promise.resolve().then(() => __importStar(require('../main')));
    const moduleRef = await testing_1.Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = configure(moduleRef.createNestApplication({ logger: false }));
    await app.init();
    return app;
}
//# sourceMappingURL=helpers.js.map