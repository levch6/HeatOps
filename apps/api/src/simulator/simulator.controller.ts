import { Controller, Post, Body } from '@nestjs/common';
import { SimulatorService } from './simulator.service';

@Controller('simulator')
export class SimulatorController {
  constructor(private readonly simulatorService: SimulatorService) {}

  @Post('trigger')
  trigger(@Body() body: { boilerId: string }) {
    return this.simulatorService.triggerAccident(body.boilerId);
  }

  @Post('reset')
  reset() {
    return this.simulatorService.reset();
  }
}
