import { CanActivate, ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { KeysService } from '../keys/keys.service';
import { DbService } from '../db/db.service';
import { errors } from './errors';
import { clientIp, type PayLabRequest } from './context';

function bearer(req: PayLabRequest): string | null {
  const h = req.headers.authorization;
  if (!h) return null;
  const [scheme, token] = h.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token.trim() : null;
}

/** /v1 routes: secret API key. Sets req.api. */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly keys: KeysService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<PayLabRequest>();
    const token = bearer(req);
    if (!token) throw errors.auth('missing_api_key', 'Add your secret key: Authorization: Bearer sk_test_...');
    const key = await this.keys.authenticate(token, clientIp(req));
    if (key.kind !== 'secret') throw errors.forbidden('public_key_not_allowed', 'Public keys can only open checkout. Use your secret key on your server.');
    req.api = { businessId: key.businessId, mode: key.mode, keyId: key.keyId };
    return true;
  }
}

export const ROLES = 'roles';
/** Restrict a dashboard route to certain roles. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES, roles);

export interface SessionClaims {
  sub: string;
  bid: string;
  purpose: 'session' | '2fa';
}

/** /dashboard routes: signed session token from /auth/login. Sets req.session. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly db: DbService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<PayLabRequest>();
    const token = bearer(req);
    if (!token) throw errors.auth('not_signed_in', 'Sign in to continue.');
    let claims: SessionClaims;
    try {
      claims = await this.jwt.verifyAsync<SessionClaims>(token);
    } catch {
      throw errors.auth('session_expired', 'Your session has expired. Sign in again.');
    }
    if (claims.purpose !== 'session') throw errors.auth('not_signed_in', 'Finish two-factor sign-in first.');
    const m = await this.db.one<{ role: string }>('SELECT role FROM memberships WHERE user_id = $1 AND business_id = $2', [claims.sub, claims.bid]);
    if (!m) throw errors.auth('not_signed_in', 'You no longer have access to this business.');
    const allowed = this.reflector.getAllAndOverride<string[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (allowed && !allowed.includes(m.role)) throw errors.forbidden('role_not_allowed', `Your role (${m.role}) cannot do this.`);
    req.session = { userId: claims.sub, businessId: claims.bid, role: m.role };
    return true;
  }
}
