import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { newId } from './ids';

export type Mode = 'test' | 'live';

/** Set by ApiKeyGuard on /v1 routes. */
export interface ApiContext {
  businessId: string;
  mode: Mode;
  keyId: string;
}

/** Set by SessionGuard on /dashboard routes. */
export interface SessionContext {
  userId: string;
  businessId: string;
  role: string;
}

export interface PayLabRequest extends Request {
  id: string;
  api?: ApiContext;
  session?: SessionContext;
}

export function requestId(req: Request, res: Response, next: NextFunction) {
  const id = newId('req');
  (req as PayLabRequest).id = id;
  res.setHeader('X-Request-Id', id);
  next();
}

export const Api = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<PayLabRequest>().api!);
export const Session = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<PayLabRequest>().session!);

export function clientIp(req: Request): string {
  return (req.headers['fly-client-ip'] as string) ?? req.ip ?? '';
}
