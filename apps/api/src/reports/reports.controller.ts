import { Controller, Get, Query } from '@nestjs/common';
import { ReportsService } from './reports.service.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  summary(@Query('hours') hours = '24') {
    return this.reportsService.summary(parseInt(hours, 10) || 24);
  }
}
