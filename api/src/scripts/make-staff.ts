/**
 * Give an existing PayLab user access to the admin console.
 * Usage: node dist/scripts/make-staff.js <email> [super_admin|compliance|operations|support]
 * On Fly: fly ssh console -C "node dist/scripts/make-staff.js you@example.com super_admin"
 */
import { Client } from 'pg';
import { config } from '../config';

async function main() {
  const [email, role = 'super_admin'] = process.argv.slice(2);
  if (!email) throw new Error('Usage: make-staff <email> [role]');
  if (!['super_admin', 'compliance', 'operations', 'support'].includes(role)) throw new Error(`Unknown role ${role}`);
  const c = new Client({ connectionString: config.databaseUrl });
  await c.connect();
  const r = await c.query('UPDATE users SET staff_role = $2 WHERE lower(email) = lower($1) RETURNING id', [email, role]);
  await c.end();
  if (!r.rowCount) throw new Error(`No user with email ${email}. Sign up on the website first.`);
  console.log(`${email} is now ${role}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
