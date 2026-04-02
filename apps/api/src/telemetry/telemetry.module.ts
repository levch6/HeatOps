import { Module } from '@nestjs/common';
import { TelemetryController } from './telemetry.controller';
import { TelemetryService } from './telemetry.service';
import { TelemetryGateway } from './telemetry.gateway';
import { TelemetrySimulatorService } from './telemetry-simulator.service';

@Module({
  controllers: [TelemetryController],
  providers: [TelemetryService, TelemetryGateway, TelemetrySimulatorService],
  exports: [TelemetryService, TelemetryGateway],
})
export class TelemetryModule {}
