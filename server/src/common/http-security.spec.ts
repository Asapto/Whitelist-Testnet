import type { Request, Response } from 'express';
import { createRateLimiter, securityHeaders } from './http-security';

describe('Protections HTTP', () => {
  it('limite les tentatives de login et récupère après la fenêtre', () => {
    let stamp = 0;
    const limit = createRateLimiter(() => stamp), next = jest.fn(), setHeader = jest.fn(), json = jest.fn();
    const res = { setHeader, status: jest.fn().mockReturnThis(), json } as unknown as Response;
    const req = { path: '/api/auth/web/login', method: 'POST', ip: '127.0.0.1', socket: {} } as Request;
    for (let i = 0; i < 10; i++) limit(req, res, next);
    expect(next).toHaveBeenCalledTimes(10);
    limit({ ...req, path: '/API/AUTH/WEB/LOGIN/' } as Request, res, next);
    expect(res.status).toHaveBeenCalledWith(429); expect(setHeader).toHaveBeenCalledWith('Retry-After', '600');
    stamp = 600001; limit(req, res, next); expect(next).toHaveBeenCalledTimes(11);
  });

  it('le cache des réponses API est désactivé et les headers défensifs sont présents', () => {
    const setHeader = jest.fn(), next = jest.fn();
    securityHeaders({ path: '/api/auth/web/session' } as Request, { setHeader } as unknown as Response, next);
    expect(setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
    expect(setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
