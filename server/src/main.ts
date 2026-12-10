import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { join } from 'path';
import { existsSync } from 'fs';
import { json } from 'express';
import { AppModule } from './app.module';
import { createRateLimiter, SafeHttpExceptionFilter, securityHeaders } from './common/http-security';
import { contentSecurityMiddleware } from './common/content-security';

export function configureHttpApp(app: NestExpressApplication) {
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
  if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 3) throw new Error('TRUST_PROXY_HOPS doit être un entier de 0 à 3.');
  express.set('trust proxy', proxyHops);
  app.use(securityHeaders);
  app.use(contentSecurityMiddleware);
  app.use(createRateLimiter());
  app.use('/api/webhooks/stripe', json({ limit: '512kb', verify: (req, _res, buffer) => { (req as typeof req & { rawBody?: Buffer }).rawBody = buffer; } }));
  app.useBodyParser('json', { limit: '64kb' });
  app.useBodyParser('urlencoded', { extended: false, limit: '32kb' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true, transform: true,
    transformOptions: { enableImplicitConversion: false }, validationError: { target: false, value: false } }));
  app.useGlobalFilters(new SafeHttpExceptionFilter());
}

export async function bootstrap() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('Définissez JWT_SECRET avec au moins 32 caractères dans server/.env.');
  }
  const origin = new URL(process.env.APP_ORIGIN || 'http://localhost:3000');
  if (process.env.NODE_ENV === 'production' && (origin.protocol !== 'https:' || !process.env.APP_ORIGIN)) throw new Error('APP_ORIGIN doit être l’origine HTTPS de production.');
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/') throw new Error('APP_ORIGIN doit être une origine HTTP(S), sans chemin ni identifiants.');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, bodyParser: false });
  configureHttpApp(app);
  const staticDir = [join(__dirname, '..', '..', 'public', 'static'), join(__dirname, '..', 'public', 'static'), join(process.cwd(), 'public', 'static')].find((d) => existsSync(d));
  if (staticDir) app.useStaticAssets(staticDir, { prefix: '/static/' });
  const webDir = [join(process.cwd(), '..', 'web'), join(__dirname, '..', '..', '..', 'web')].find((d) => existsSync(join(d, 'index.html')));
  if (webDir) app.useStaticAssets(webDir);
  if (process.env.NODE_ENV !== 'production' && process.env.ENABLE_SWAGGER !== 'false') {
    const doc = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle("O'Cadre API").addBearerAuth().build());
    SwaggerModule.setup('api-docs', app, doc);
  }
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000, process.env.HOST || '127.0.0.1');
}
if (require.main === module) bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
