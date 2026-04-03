import { Controller, Get, Patch, Param, Query } from '@nestjs/common';
import { AlertsService } from './alerts.service.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '@prisma/client';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  findAll(@Query('resolved') resolved?: string) {
    return this.alertsService.findAll(resolved === 'true');
  }

  @Roles(UserRole.ADMIN, UserRole.ENGINEER, UserRole.OPERATOR)
  @Patch(':id/resolve')
  resolve(@Param('id') id: string) {
    return this.alertsService.resolve(id);
  }
}
