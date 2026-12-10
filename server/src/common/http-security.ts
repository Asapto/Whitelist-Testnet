import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  const path = req.path.toLowerCase().replace(/\/+$/, '');
  if (path === '/api' || path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
}

/** Local-instance limiter. Multi-instance deployments need the same policy in a shared gateway/store. */
export function createRateLimiter(now: () => number = Date.now) {
  const buckets = new Map<string, { count: number; until: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    // Express routes are case-insensitive and accept a trailing slash by default.
    const path = req.path.toLowerCase().replace(/\/+$/, '');
    if (!path.startsWith('/api/') || path === '/api/webhooks/stripe') { next(); return; }
    const stamp = now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const signup = req.method === 'POST' && ['/api/signup', '/api/auth/web/signup'].includes(path);
    const login = req.method === 'POST' && ['/api/auth/login', '/api/auth/web/login'].includes(path);
    const group = signup ? 'signup' : login ? 'login' : ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? 'read' : 'write';
    const windowMs = signup ? 3600000 : login ? 600000 : 60000;
    const limit = signup ? 5 : login ? 10 : group === 'read' ? 300 : 60;
    const key = `${group}:${ip}`;
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= stamp) { bucket = { count: 0, until: stamp + windowMs }; buckets.set(key, bucket); }
    bucket.count++;
    // Keep an untrusted-IP flood from growing the process indefinitely.
    if (buckets.size > 20000) {
      for (const [k, item] of buckets) if (item.until <= stamp) buckets.delete(k);
      while (buckets.size > 20000) buckets.delete(buckets.keys().next().value!);
    }
    if (bucket.count > limit) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.until - stamp) / 1000))));
      res.status(429).json({ statusCode: 429, message: 'Trop de tentatives. Réessayez plus tard.' });
      return;
    }
    next();
  };
}

@Catch()
export class SafeHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');
  catch(error: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;
    if (error instanceof HttpException && error.getStatus() < 500) {
      const body = error.getResponse();
      res.status(error.getStatus()).json(typeof body === 'string' ? { statusCode: error.getStatus(), message: body } : body);
      return;
    }
    const parser = error as { type?: string; status?: number };
    if (parser?.type === 'entity.too.large') { res.status(413).json({ statusCode: 413, message: 'La requête est trop volumineuse.' }); return; }
    if (parser?.type === 'entity.parse.failed') { res.status(400).json({ statusCode: 400, message: 'Le contenu JSON est invalide.' }); return; }
    this.logger.error('Échec interne de la requête.');
    const status = error instanceof HttpException ? error.getStatus() : 500;
    res.status(status).json({ statusCode: status, message: 'Le service est momentanément indisponible.' });
  }
}
