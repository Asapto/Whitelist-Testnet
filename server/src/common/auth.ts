import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException, createParamDecorator } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { WebSessionsService, readSessionCookie, requireWebOrigin } from './web-sessions';

export const JWT_ISSUER = 'ocadre-api';
export const JWT_AUDIENCE = 'ocadre-mobile';

export function isAdminUser(u: { email: string; isAdmin: boolean }): boolean {
  // An unverified signup email must never grant restaurant privileges.
  return u.isAdmin === true;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private prisma: PrismaService, private sessions: WebSessionsService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: unknown; webSessionId?: string; csrfToken?: string }>();
    const h = req.headers.authorization;
    if (!h && readSessionCookie(req)) {
      requireWebOrigin(req);
      const session = await this.sessions.resolve(req);
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) this.sessions.requireCsrf(req, session.csrfToken);
      req.user = session.user;
      req.webSessionId = session.id;
      req.csrfToken = session.csrfToken;
      return true;
    }
    if (typeof h !== 'string' || !/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(h)) throw new UnauthorizedException('Veuillez vous connecter.');
    try {
      const p = await this.jwt.verifyAsync<{ sub: string }>(h.slice(7), { algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
      if (typeof p.sub !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(p.sub)) throw new Error();
      const user = await this.prisma.user.findUnique({ where: { id: p.sub } });
      if (!user) throw new Error();
      req.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter.');
    }
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const u = ctx.switchToHttp().getRequest().user;
    if (!u || !isAdminUser(u)) throw new ForbiddenException('Accès réservé au restaurant.');
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);
