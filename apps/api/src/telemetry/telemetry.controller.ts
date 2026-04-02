import { Controller, Get, Param, Query } from '@nestjs/common';
import { TelemetryService } from './telemetry.service';

@Controller('nodes')
export class TelemetryController {
  constructor(private readonly telemetryService: TelemetryService) {}

  @Get(':id/telemetry')
  getHistory(
    @Param('id') id: string,
    @Query('hours') hours?: string,
  ) {
    return this.telemetryService.getHistory(id, hours ? parseInt(hours, 10) : 24);
  }
}
