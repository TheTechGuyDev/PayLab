"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.migrate = migrate;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const pg_1 = require("pg");
const config_1 = require("../config");
const DIR = (0, node_path_1.join)(__dirname, '..', '..', 'migrations');
/** Apply every migrations/*.sql file not yet applied, in name order, each in its own transaction. */
async function migrate(databaseUrl = config_1.config.databaseUrl, log = console.log) {
    const client = new pg_1.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
        await client.query('SELECT pg_advisory_lock(727274)'); // one migrator at a time
        await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
        const done = new Set((await client.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
        for (const file of (0, node_fs_1.readdirSync)(DIR).filter((f) => f.endsWith('.sql')).sort()) {
            if (done.has(file))
                continue;
            log(`applying ${file}`);
            await client.query('BEGIN');
            try {
                await client.query((0, node_fs_1.readFileSync)((0, node_path_1.join)(DIR, file), 'utf8'));
                await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
                await client.query('COMMIT');
            }
            catch (err) {
                await client.query('ROLLBACK');
                throw err;
            }
        }
    }
    finally {
        await client.query('SELECT pg_advisory_unlock(727274)').catch(() => undefined);
        await client.end();
    }
}
if (require.main === module) {
    migrate()
        .then(() => console.log('migrations up to date'))
        .catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
//# sourceMappingURL=migrate.js.map