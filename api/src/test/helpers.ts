import 'reflect-metadata';
import { Client } from 'pg';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';

process.env.NODE_ENV = 'test';
process.env.ALLOW_PRIVATE_WEBHOOKS = 'true';
process.env.DATABASE_URL ??= 'postgres://paylab:paylab@localhost:5432/paylab_test';
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-test-secret';
process.env.ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString('base64');

/** Wipe the test database and apply all migrations. */
export async function resetDb() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await c.end();
  const { migrate } = await import('../db/migrate');
  await migrate(process.env.DATABASE_URL, () => undefined);
}

export async function createApp(): Promise<INestApplication> {
  const { AppModule } = await import('../app.module');
  const { configure } = await import('../main');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = configure(moduleRef.createNestApplication({ logger: false }));
  await app.init();
  return app;
}
