import type { NextFunction, Request, Response } from 'express';

/** Inline styles are required by the supplied layout and animation custom properties.
 * Executable inline scripts, event handlers, remote scripts and embedded pages are blocked. */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "script-src 'self'",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-src https://www.google.com",
  "form-action 'self'",
].join('; ');

export function contentSecurityMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
  next();
}
