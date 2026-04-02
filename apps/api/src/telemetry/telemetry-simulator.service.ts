import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { TelemetryService } from './telemetry.service';
import { NodeType, NodeStatus } from '@prisma/client';

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

@Injectable()
export class TelemetrySimulatorService {
  private readonly logger = new Logger(TelemetrySimulatorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telemetryService: TelemetryService,
  ) {}

  @Cron('*/5 * * * * *')
  async generateTelemetry() {
    const nodes = await this.prisma.node.findMany();

    await Promise.all(
      nodes.map((node) => {
        // Skip nodes in CRITICAL/RISK from accident — simulator doesn't override them
        if (node.status !== NodeStatus.NORMAL) return Promise.resolve();

        let temperature: number;
        let pressure: number;
        let load: number;

        if (node.type === NodeType.BOILER) {
          temperature = rand(70, 85);
          pressure = rand(4, 6);
          load = rand(60, 80);
        } else {
          temperature = rand(20, 24);
          pressure = rand(2, 3);
          load = rand(40, 60);
        }

        return this.telemetryService.recordTelemetry(node.id, temperature, pressure, load);
      }),
    );
  }
}
