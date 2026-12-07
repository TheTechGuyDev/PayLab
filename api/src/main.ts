import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ApiErrorFilter, errors } from './common/errors';
import { requestId } from './common/context';
import { config } from './config';

/** Shared app setup, used by main() and by the tests. */
export function configure(app: INestApplication) {
  const express = app.getHttpAdapter().getInstance();
  express.set('trust proxy', 1);
  express.disable('x-powered-by');
  app.use(helmet());
  app.use(requestId);
  app.enableCors({
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => cb(null, !origin || config.corsOrigins.includes(origin)),
    allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-Id', 'Idempotent-Replayed'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errs) => {
        const first = errs[0];
        const msg = first?.constraints ? Object.values(first.constraints)[0] : 'Invalid request body.';
        return errors.invalid(first?.constraints?.whitelistValidation ? 'unknown_param' : 'invalid_param', msg, first?.property);
      },
    }),
  );
  app.useGlobalFilters(new ApiErrorFilter());
  return app;
}

async function main() {
  // Fail at boot, not mid-request, if a secret is missing or malformed.
  void config.databaseUrl;
  void config.jwtSecret;
  void config.encryptionKey;
  const app = configure(await NestFactory.create(AppModule, { bodyParser: true }));
  app.enableShutdownHooks();
  await app.listen(config.port, '0.0.0.0');
  console.log(`PayLab API listening on :${config.port} (simulation mode)`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
