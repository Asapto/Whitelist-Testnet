import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { StripeCheckoutModule } from './stripe-checkout/stripe-checkout.module';
import { AccountController, AdminController, AuthController, CatalogController, OrdersController } from './controllers';
import { OrdersService } from './orders.service';
import { AdminGuard, AuthGuard, JWT_AUDIENCE, JWT_ISSUER } from './common/auth';
import { WebSessionsService } from './common/web-sessions';

@Module({
  imports: [
    PrismaModule,
    StripeCheckoutModule,
    JwtModule.register({ global: true, secret: process.env.JWT_SECRET,
      signOptions: { algorithm: 'HS256', issuer: JWT_ISSUER, audience: JWT_AUDIENCE, expiresIn: '7d' },
      verifyOptions: { algorithms: ['HS256'], issuer: JWT_ISSUER, audience: JWT_AUDIENCE } }),
  ],
  controllers: [AppController, AuthController, CatalogController, AccountController, OrdersController, AdminController],
  providers: [AppService, OrdersService, WebSessionsService, AuthGuard, AdminGuard],
})
export class AppModule {}
