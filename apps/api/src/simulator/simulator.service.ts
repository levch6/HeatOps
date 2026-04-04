import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelemetryGateway } from '../telemetry/telemetry.gateway';
import { NodeStatus, AlertSeverity, NodeType } from '@prisma/client';

function rand(min: number, max: number) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(1));
}

// Pick n random items from arr without repetition
function sample<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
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

    const allBuildings = boiler.connectionsFrom.map((c) => c.toNode);
    const allBuildingIds = allBuildings.map((b) => b.id);

    // Split buildings: ~60% fully critical (no heat), ~40% risk (degraded pressure/temp)
    const criticalCount = Math.max(1, Math.ceil(allBuildings.length * 0.6));
    const criticalBuildings = sample(allBuildings, criticalCount);
    const riskBuildings = allBuildings.filter((b) => !criticalBuildings.find((c) => c.id === b.id));

    const criticalIds = criticalBuildings.map((b) => b.id);
    const riskIds = riskBuildings.map((b) => b.id);

    // ── 1. Update node statuses ─────────────────────────────────────────────
    await this.prisma.node.update({
      where: { id: boilerId },
      data: { status: NodeStatus.CRITICAL },
    });
    if (criticalIds.length) {
      await this.prisma.node.updateMany({
        where: { id: { in: criticalIds } },
        data: { status: NodeStatus.CRITICAL },
      });
    }
    if (riskIds.length) {
      await this.prisma.node.updateMany({
        where: { id: { in: riskIds } },
        data: { status: NodeStatus.RISK },
      });
    }

    // ── 2. Write telemetry ──────────────────────────────────────────────────
    // Boiler: temperature collapsed, pressure spiked briefly then dropped, load 0
    await this.prisma.telemetry.create({
      data: { nodeId: boilerId, temperature: rand(12, 18), pressure: rand(0.5, 1.2), load: 0 },
    });
    // Critical buildings: no heat, very low pressure
    await Promise.all(
      criticalIds.map((nodeId) =>
        this.prisma.telemetry.create({
          data: { nodeId, temperature: rand(10, 14), pressure: rand(0.3, 0.8), load: 0 },
        }),
      ),
    );
    // Risk buildings: degraded — low temp, low-ish pressure, reduced load
    await Promise.all(
      riskIds.map((nodeId) =>
        this.prisma.telemetry.create({
          data: { nodeId, temperature: rand(15, 19), pressure: rand(1.0, 1.8), load: rand(5, 20) },
        }),
      ),
    );

    // ── 3. Create alerts ────────────────────────────────────────────────────

    // Boiler gets multiple alerts — the full failure sequence
    const boilerAlerts = await Promise.all([
      this.prisma.alert.create({
        data: { nodeId: boilerId, severity: AlertSeverity.CRITICAL, message: 'Критичне падіння температури теплоносія' },
      }),
      this.prisma.alert.create({
        data: { nodeId: boilerId, severity: AlertSeverity.CRITICAL, message: 'Аварійне відключення насосного агрегату' },
      }),
      this.prisma.alert.create({
        data: { nodeId: boilerId, severity: AlertSeverity.WARNING, message: 'Тиск у подавальному трубопроводі нижче норми' },
      }),
      this.prisma.alert.create({
        data: { nodeId: boilerId, severity: AlertSeverity.WARNING, message: 'Перевищення допустимого часу розпалювання пальника' },
      }),
    ]);

    // Critical buildings — heat loss
    const criticalBuildingAlertMessages = [
      'Втрата теплопостачання',
      'Температура в системі опалення нижче допустимої',
      'Відсутнє гаряче водопостачання',
    ];
    const criticalBuildingAlerts = await Promise.all(
      criticalIds.map((nodeId, i) =>
        this.prisma.alert.create({
          data: {
            nodeId,
            severity: AlertSeverity.CRITICAL,
            message: criticalBuildingAlertMessages[i % criticalBuildingAlertMessages.length],
          },
        }),
      ),
    );

    // Risk buildings — pressure/temperature degradation warnings
    const riskMessages = [
      'Знижений тиск у зворотному трубопроводі',
      'Температура теплоносія нижче розрахункової',
      'Витік теплоносія в системі розподілу',
      'Недостатній перепад тиску на введенні',
    ];
    const riskBuildingAlerts = await Promise.all(
      riskIds.map((nodeId, i) =>
        this.prisma.alert.create({
          data: {
            nodeId,
            severity: AlertSeverity.WARNING,
            message: riskMessages[i % riskMessages.length],
          },
        }),
      ),
    );

    // ── 4. Emit WebSocket events ────────────────────────────────────────────
    this.gateway.emitNodeStatus({ nodeId: boilerId, status: NodeStatus.CRITICAL, previousStatus: boiler.status });

    for (const b of criticalBuildings) {
      this.gateway.emitNodeStatus({ nodeId: b.id, status: NodeStatus.CRITICAL, previousStatus: b.status });
    }
    for (const b of riskBuildings) {
      this.gateway.emitNodeStatus({ nodeId: b.id, status: NodeStatus.RISK, previousStatus: b.status });
    }

    for (const alert of boilerAlerts) {
      this.gateway.emitAlertNew({ id: alert.id, nodeId: boilerId, severity: alert.severity, message: alert.message });
    }
    for (const alert of criticalBuildingAlerts) {
      this.gateway.emitAlertNew({ id: alert.id, nodeId: alert.nodeId, severity: alert.severity, message: alert.message });
    }
    for (const alert of riskBuildingAlerts) {
      this.gateway.emitAlertNew({ id: alert.id, nodeId: alert.nodeId, severity: alert.severity, message: alert.message });
    }

    this.gateway.emitSimulatorAccident(boilerId, allBuildingIds);

    return {
      boilerId,
      affectedNodes: allBuildingIds,
      alertsCreated: boilerAlerts.length + criticalBuildingAlerts.length + riskBuildingAlerts.length,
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
