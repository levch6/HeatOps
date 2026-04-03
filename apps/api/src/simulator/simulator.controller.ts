import { Controller, Post, Body } from '@nestjs/common';
import { SimulatorService } from './simulator.service.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '@prisma/client';

@Controller('simulator')
export class SimulatorController {
  constructor(private readonly simulatorService: SimulatorService) {}

  @Roles(UserRole.ADMIN, UserRole.ENGINEER)
  @Post('trigger')
  trigger(@Body() body: { boilerId: string }) {
    return this.simulatorService.triggerAccident(body.boilerId);
  }

  @Roles(UserRole.ADMIN, UserRole.ENGINEER)
  @Post('reset')
  reset() {
    return this.simulatorService.reset();
  }
}
