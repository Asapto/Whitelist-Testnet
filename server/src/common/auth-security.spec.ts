import type { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { createHash } from 'crypto';
import { AuthGuard, AdminGuard, isAdminUser, JWT_AUDIENCE, JWT_ISSUER } from './auth';
import { WebSessionsService, readSessionCookie, requireWebOrigin, SESSION_COOKIE } from './web-sessions';
import { PrismaService } from '../prisma/prisma.service';

const SECRET = 'local-test-secret-only-0123456789-abcdefgh';
const user = { id: '550e8400-e29b-41d4-a716-446655440000', email: 'admin@example.test', isAdmin: false, name: 'Test' };
const request = (method = 'GET', headers: Record<string, string> = {}) => ({
  method, headers, get(name: string) { return this.headers[name.toLowerCase()]; },
}) as unknown as Request;
const context = (req: Request) => ({ switchToHttp: () => ({ getRequest: () => req }) }) as ExecutionContext;

function fixture() {
  const rows = new Map<string, { id: string; userId: string; expiresAt: Date; user: typeof user }>();
  const db = {
    user: { findUnique: jest.fn(async () => user) },
    webSession: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => rows.get(where.id) || null),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: { data: { id: string; userId: string; expiresAt: Date } }) => { rows.set(data.id, { ...data, user }); return data; }),
      deleteMany: jest.fn(async ({ where }: { where: { id?: string; expiresAt?: { lte: Date } } }) => {
        if (typeof where.id === 'string') rows.delete(where.id);
        if (where.expiresAt) for (const [id, row] of rows) if (row.expiresAt <= where.expiresAt.lte) rows.delete(id);
        return { count: 1 };
      }),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(db),
  };
  const sessions = new WebSessionsService(db as unknown as PrismaService);
  const jwt = new JwtService({ secret: SECRET });
  const guard = new AuthGuard(jwt, db as unknown as PrismaService, sessions);
  const signed = (claims: object = {}, options: object = {}) => jwt.sign({ sub: user.id, ...claims }, { algorithm: 'HS256', issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: '1h', ...options });
  return { rows, db, sessions, guard, signed };
}

describe('Authentification, privilèges et sessions web', () => {
  const old = { ...process.env };
  beforeEach(() => { process.env.JWT_SECRET = SECRET; process.env.APP_ORIGIN = 'http://localhost:3000'; process.env.NODE_ENV = 'test'; });
  afterAll(() => { process.env = old; });

  it('une adresse ADMIN_EMAILS non vérifiée ne donne jamais des privilèges', () => {
    process.env.ADMIN_EMAILS = user.email;
    expect(isAdminUser(user)).toBe(false);
    expect(isAdminUser({ ...user, isAdmin: true })).toBe(true);
    expect(() => new AdminGuard().canActivate(context(Object.assign(request(), { user })))).toThrow('Accès réservé');
  });

  it('accepte uniquement le JWT natif signé pour cet émetteur et ce client', async () => {
    const f = fixture();
    const req = request('GET', { authorization: 'Bearer ' + f.signed() });
    await expect(f.guard.canActivate(context(req))).resolves.toBe(true);
    expect((req as Request & { user: unknown }).user).toEqual(user);
    for (const token of [f.signed({}, { issuer: 'other-api' }), f.signed({}, { audience: 'other-client' }), f.signed({}, { algorithm: 'HS384' }), f.signed({}, { expiresIn: -1 }), f.signed({ sub: null })]) {
      await expect(f.guard.canActivate(context(request('GET', { authorization: 'Bearer ' + token })))).rejects.toThrow('Session expirée');
    }
  });

  it('stocke seulement le hash du token opaque, avec cookie HttpOnly et expiration', async () => {
    const f = fixture();
    const cookie = jest.fn();
    const csrf = await f.sessions.create(user.id, request(), { cookie } as unknown as Response);
    const [name, raw, options] = cookie.mock.calls[0] as [string, string, { httpOnly: boolean; secure: boolean; sameSite: string; path: string; maxAge: number }];
    expect(name).toBe(SESSION_COOKIE); expect(raw).toMatch(/^[A-Za-z0-9_-]{43}$/); expect(csrf).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(options).toMatchObject({ httpOnly: true, sameSite: 'strict', path: '/api', maxAge: 7200000 });
    expect(f.rows.has(raw)).toBe(false);
    expect(f.rows.has(createHash('sha256').update(raw).digest('hex'))).toBe(true);
    const resolved = await new WebSessionsService(f.db as unknown as PrismaService).resolve(request('GET', { cookie: `${SESSION_COOKIE}=${raw}` }));
    expect(resolved.user).toEqual(user); expect(resolved.csrfToken).toBe(csrf);
    process.env.NODE_ENV = 'production'; process.env.APP_ORIGIN = 'https://restaurant.example.test';
    await f.sessions.create(user.id, request(), { cookie } as unknown as Response);
    expect(cookie.mock.calls[1][2].secure).toBe(true);
  });

  it('les mutations cookie exigent une origine connue et le CSRF lié à la session', async () => {
    const f = fixture(), cookie = jest.fn();
    const csrf = await f.sessions.create(user.id, request(), { cookie } as unknown as Response);
    const raw = cookie.mock.calls[0][1] as string;
    const headers = { cookie: `${SESSION_COOKIE}=${raw}`, 'x-ocadre-web': '1', origin: 'http://localhost:3000' };
    for (const wrong of [undefined, 'wrong', 'é'.repeat(43)]) {
      await expect(f.guard.canActivate(context(request('POST', { ...headers, ...(wrong ? { 'x-csrf-token': wrong } : {}) })))).rejects.toThrow('Session de formulaire invalide');
    }
    await expect(f.guard.canActivate(context(request('POST', { ...headers, 'x-csrf-token': csrf })))).resolves.toBe(true);
    await expect(f.guard.canActivate(context(request('GET', { ...headers, origin: 'https://evil.example.test' })))).rejects.toThrow('Origine non autorisée');
    await expect(f.guard.canActivate(context(request('GET', { cookie: headers.cookie })))).rejects.toThrow('Requête web refusée');
  });

  it('un logout révoque la session dans la base et un token expiré est refusé', async () => {
    const f = fixture(), cookie = jest.fn(), clearCookie = jest.fn();
    await f.sessions.create(user.id, request(), { cookie } as unknown as Response);
    const raw = cookie.mock.calls[0][1] as string, req = request('GET', { cookie: `${SESSION_COOKIE}=${raw}` });
    const row = Array.from(f.rows.values())[0]; row.expiresAt = new Date(Date.now() - 1);
    await expect(f.sessions.resolve(req)).rejects.toThrow('Session expirée');
    row.expiresAt = new Date(Date.now() + 10000);
    await f.sessions.revoke(req, { clearCookie } as unknown as Response);
    await expect(new WebSessionsService(f.db as unknown as PrismaService).resolve(req)).rejects.toThrow('Session expirée');
    expect(clearCookie).toHaveBeenCalledWith(SESSION_COOKIE, expect.objectContaining({ httpOnly: true, path: '/api' }));
  });

  it('refuse cookies ambigus, tokens invalides et origines opaques en production', () => {
    const token = 'a'.repeat(43);
    expect(readSessionCookie(request('GET', { cookie: `${SESSION_COOKIE}=${token}; ${SESSION_COOKIE}=${token}` }))).toBeNull();
    expect(readSessionCookie(request('GET', { cookie: `${SESSION_COOKIE}=javascript:bad` }))).toBeNull();
    process.env.NODE_ENV = 'production';
    expect(() => requireWebOrigin(request('POST', { 'x-ocadre-web': '1' }))).toThrow('Origine non autorisée');
    expect(() => requireWebOrigin(request('POST', { 'x-ocadre-web': '1', origin: 'null' }))).toThrow('Origine non autorisée');
    expect(() => requireWebOrigin(request('POST', { 'x-ocadre-web': '1', 'sec-fetch-site': 'cross-site', origin: 'http://localhost:3000' }))).toThrow('Origine non autorisée');
  });
});
