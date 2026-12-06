"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.configure = configure;
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const common_1 = require("@nestjs/common");
const helmet_1 = __importDefault(require("helmet"));
const app_module_1 = require("./app.module");
const errors_1 = require("./common/errors");
const context_1 = require("./common/context");
const config_1 = require("./config");
/** Shared app setup, used by main() and by the tests. */
function configure(app) {
    const express = app.getHttpAdapter().getInstance();
    express.set('trust proxy', 1);
    express.disable('x-powered-by');
    app.use((0, helmet_1.default)());
    app.use(context_1.requestId);
    app.enableCors({
        origin: (origin, cb) => cb(null, !origin || config_1.config.corsOrigins.includes(origin)),
        allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
        exposedHeaders: ['X-Request-Id', 'Idempotent-Replayed'],
    });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errs) => {
            const first = errs[0];
            const msg = first?.constraints ? Object.values(first.constraints)[0] : 'Invalid request body.';
            return errors_1.errors.invalid(first?.constraints?.whitelistValidation ? 'unknown_param' : 'invalid_param', msg, first?.property);
        },
    }));
    app.useGlobalFilters(new errors_1.ApiErrorFilter());
    return app;
}
async function main() {
    const app = configure(await core_1.NestFactory.create(app_module_1.AppModule, { bodyParser: true }));
    app.enableShutdownHooks();
    await app.listen(config_1.config.port, '0.0.0.0');
    console.log(`PayLab API listening on :${config_1.config.port} (simulation mode)`);
}
if (require.main === module) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
//# sourceMappingURL=main.js.map