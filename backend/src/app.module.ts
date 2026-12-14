import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth/auth.controller';
import { BookingController } from './booking/booking.controller';
import { BookingService } from './booking/booking.service';
import { CarsController } from './cars/cars.controller';
import { ServicesController } from './catalog/services.controller';
import { AuthGuard } from './common/auth.guard';
import { CrmController } from './crm/crm.controller';
import { HealthController } from './health.controller';
import { InvoicesController } from './invoices/invoices.controller';
import { PrismaModule } from './prisma/prisma.service';
import { ReviewsController } from './reviews.controller';
import { WorkshopController } from './workshop.controller';
import { SparePartsController } from './spare-parts/spare-parts.controller';
import { StatsController } from './stats/stats.controller';
import { TrackingController } from './tracking/tracking.controller';
import { UsersController } from './users/users.controller';
import { WorkOrdersController } from './work-orders/work-orders.controller';
import { WorkOrdersService } from './work-orders/work-orders.service';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'autocore-dev-secret',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [
    HealthController,
    AuthController,
    UsersController,
    CarsController,
    ServicesController,
    SparePartsController,
    BookingController,
    WorkOrdersController,
    InvoicesController,
    TrackingController,
    StatsController,
    CrmController,
    ReviewsController,
    WorkshopController,
  ],
  providers: [BookingService, WorkOrdersService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
