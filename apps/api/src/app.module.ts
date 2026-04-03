import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { NodesModule } from './nodes/nodes.module.js';
import { TelemetryModule } from './telemetry/telemetry.module.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { SimulatorModule } from './simulator/simulator.module.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { ReportsModule } from './reports/reports.module.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    NodesModule,
    TelemetryModule,
    AlertsModule,
    SimulatorModule,
    UsersModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
