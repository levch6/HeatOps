import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelemetryGateway } from '../telemetry/telemetry.gateway';
import { NodeStatus, AlertSeverity, NodeType } from '@prisma/client';

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

@Injectable()
export class SimulatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: TelemetryGateway,
  ) {}

  async triggerAccident(boilerId: string) {
    const boiler = await this.prisma.node.findUnique({
      where: { id: boilerId },
      include: { connectionsFrom: { include: { toNode: true } } },
    });

    if (!boiler) throw new NotFoundException(`Boiler ${boilerId} not found`);
    if (boiler.type !== NodeType.BOILER) throw new NotFoundException(`Node ${boilerId} is not a boiler`);

    const affectedBuildings = boiler.connectionsFrom.map((c) => c.toNode);
    const affectedNodeIds = affectedBuildings.map((b) => b.id);

    // 1. Set boiler CRITICAL with crashed telemetry
    await this.prisma.node.update({
      where: { id: boilerId },
      data: { status: NodeStatus.CRITICAL },
    });
    await this.prisma.telemetry.create({
      data: { nodeId: boilerId, temperature: 15, pressure: 1, load: 0 },
    });

    // 2. Set all connected buildings CRITICAL
    await this.prisma.node.updateMany({
      where: { id: { in: affectedNodeIds } },
      data: { status: NodeStatus.CRITICAL },
    });
    await Promise.all(
      affectedNodeIds.map((nodeId) =>
        this.prisma.telemetry.create({
          data: { nodeId, temperature: 12, pressure: 1, load: 0 },
        }),
      ),
    );

    // 3. Create alerts
    const boilerAlert = await this.prisma.alert.create({
      data: {
        nodeId: boilerId,
        severity: AlertSeverity.CRITICAL,
        message: 'Критичне падіння температури',
      },
    });

    const buildingAlerts = await Promise.all(
      affectedNodeIds.map((nodeId) =>
        this.prisma.alert.create({
          data: {
            nodeId,
            severity: AlertSeverity.CRITICAL,
            message: 'Втрата теплопостачання',
          },
        }),
      ),
    );

    // 4. Emit WebSocket events
    this.gateway.emitNodeStatus({ nodeId: boilerId, status: NodeStatus.CRITICAL, previousStatus: boiler.status });
    for (const building of affectedBuildings) {
      this.gateway.emitNodeStatus({ nodeId: building.id, status: NodeStatus.CRITICAL, previousStatus: building.status });
    }

    this.gateway.emitAlertNew({ id: boilerAlert.id, nodeId: boilerId, severity: boilerAlert.severity, message: boilerAlert.message });
    for (const alert of buildingAlerts) {
      this.gateway.emitAlertNew({ id: alert.id, nodeId: alert.nodeId, severity: alert.severity, message: alert.message });
    }

    this.gateway.emitSimulatorAccident(boilerId, affectedNodeIds);

    return {
      boilerId,
      affectedNodes: affectedNodeIds,
      alertsCreated: 1 + buildingAlerts.length,
    };
  }

  async reset() {
    // 1. Reset all nodes to NORMAL
    await this.prisma.node.updateMany({ data: { status: NodeStatus.NORMAL } });

    // 2. Resolve all active alerts
    await this.prisma.alert.updateMany({
      where: { isResolved: false },
      data: { isResolved: true, resolvedAt: new Date() },
    });

    // 3. Restore normal telemetry for all nodes
    const nodes = await this.prisma.node.findMany();
    await Promise.all(
      nodes.map((node) => {
        const isBoiler = node.type === NodeType.BOILER;
        return this.prisma.telemetry.create({
          data: {
            nodeId: node.id,
            temperature: isBoiler ? rand(70, 85) : rand(20, 24),
            pressure: isBoiler ? rand(4, 6) : rand(2, 3),
            load: isBoiler ? rand(60, 80) : rand(40, 60),
          },
        });
      }),
    );

    // 4. Emit reset event
    this.gateway.emitSimulatorReset();

    return { reset: true };
  }
}
