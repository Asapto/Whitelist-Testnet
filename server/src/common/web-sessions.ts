import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export const SESSION_COOKIE = 'ocadre_session';
const SESSION_MS = 2 * 60 * 60 * 1000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export function appOrigin(): string {
  return new URL(process.env.APP_ORIGIN || 'http://localhost:3000').origin;
}

export function requireWebOrigin(req: Request): void {
  if (req.get('X-Ocadre-Web') !== '1') throw new ForbiddenException('Requête web refusée.');
  const origin = req.get('Origin');
  const referer = req.get('Referer');
  const site = req.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') throw new ForbiddenException('Origine non autorisée.');
  try {
    if (origin && new URL(origin).origin === appOrigin()) return;
    if (!origin && referer && new URL(referer).origin === appOrigin()) return;
    if (!origin && !referer && site === 'same-origin') return;
    // Test clients and local development may omit browser-origin headers.
    if (process.env.NODE_ENV !== 'production' && !origin && !referer && !site) return;
  } catch { /* malformed or opaque origins fail closed */ }
  throw new ForbiddenException('Origine non autorisée.');
}

export function readSessionCookie(req: Request): string | null {
  const cookie = req.headers.cookie;
  if (typeof cookie !== 'string' || cookie.length > 8192) return null;
  const values = cookie.split(';').map((part) => part.trim()).filter((part) => part.startsWith(SESSION_COOKIE + '='));
  if (values.length !== 1) return null;
  const token = values[0].slice(SESSION_COOKIE.length + 1);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

@Injectable()
export class WebSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  private csrf(token: string): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) throw new Error('Secret de session non configuré.');
    return createHmac('sha256', secret).update('ocadre-web-csrf\0').update(token).digest('base64url');
  }

  private cookieOptions() {
    return { httpOnly: true, secure: process.env.NODE_ENV === 'production' || appOrigin().startsWith('https:'), sameSite: 'strict' as const, path: '/api', maxAge: SESSION_MS };
  }

  async create(userId: string, req: Request, res: Response): Promise<string> {
    const old = readSessionCookie(req);
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      if (old) await tx.webSession.deleteMany({ where: { id: digest(old) } });
      await tx.webSession.deleteMany({ where: { expiresAt: { lte: now } } });
      // Bound the number of active sessions per account without signing other devices out.
      const existing = await tx.webSession.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { id: true }, skip: 9 });
      if (existing.length) await tx.webSession.deleteMany({ where: { id: { in: existing.map((s) => s.id) } } });
      await tx.webSession.create({ data: { id: digest(token), userId, expiresAt: new Date(now.getTime() + SESSION_MS) } });
    });
    res.cookie(SESSION_COOKIE, token, this.cookieOptions());
    return this.csrf(token);
  }

  async resolve(req: Request) {
    const token = readSessionCookie(req);
    if (!token) throw new UnauthorizedException('Veuillez vous connecter.');
    const session = await this.prisma.webSession.findUnique({ where: { id: digest(token) }, include: { user: true } });
    if (!session || session.expiresAt.getTime() <= Date.now()) throw new UnauthorizedException('Session expirée, veuillez vous reconnecter.');
    return { id: session.id, user: session.user, csrfToken: this.csrf(token) };
  }

  requireCsrf(req: Request, expected: string): void {
    const actual = req.get('X-CSRF-Token');
    if (!actual || !/^[A-Za-z0-9_-]{43}$/.test(actual) || actual.length !== expected.length || !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) throw new ForbiddenException('Session de formulaire invalide. Rechargez la page.');
  }

  async revoke(req: Request, res: Response): Promise<void> {
    const token = readSessionCookie(req);
    if (token) await this.prisma.webSession.deleteMany({ where: { id: digest(token) } });
    res.clearCookie(SESSION_COOKIE, { ...this.cookieOptions(), maxAge: undefined });
  }
}
