import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NodeStatus, AlertSeverity, NodeType } from '@prisma/client';
import { TelemetryGateway } from './telemetry.gateway';

@Injectable()
export class TelemetryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: TelemetryGateway,
  ) {}

  async getHistory(nodeId: string, hours = 24) {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    return this.prisma.telemetry.findMany({
      where: { nodeId, timestamp: { gte: since } },
      orderBy: { timestamp: 'asc' },
    });
  }

  async recordTelemetry(nodeId: string, temperature: number, pressure: number, load: number) {
    const [record, node] = await Promise.all([
      this.prisma.telemetry.create({
        data: { nodeId, temperature, pressure, load },
      }),
      this.prisma.node.findUnique({ where: { id: nodeId } }),
    ]);

    if (!node) return record;

    const { newStatus, statusChanged, createdAlerts } = await this.runAlertRules(
      nodeId,
      node.type,
      temperature,
      load,
      node.status,
    );

    this.gateway.emitTelemetryUpdate({
      nodeId,
      temperature,
      pressure,
      load,
      timestamp: record.timestamp.toISOString(),
    });

    if (statusChanged) {
      this.gateway.emitNodeStatus({
        nodeId,
        status: newStatus,
        previousStatus: node.status,
      });
    }

    for (const alert of createdAlerts) {
      this.gateway.emitAlertNew({
        id: alert.id,
        nodeId,
        severity: alert.severity,
        message: alert.message,
      });
    }

    return record;
  }

  async runAlertRules(
    nodeId: string,
    nodeType: NodeType,
    temperature: number,
    load: number,
    currentStatus: NodeStatus,
  ) {
    let newStatus: NodeStatus = NodeStatus.NORMAL;
    const alerts: { severity: AlertSeverity; message: string }[] = [];

    if (nodeType === NodeType.BOILER) {
      if (temperature < 40) {
        newStatus = NodeStatus.CRITICAL;
        alerts.push({ severity: AlertSeverity.CRITICAL, message: 'Критичне падіння температури' });
      } else if (temperature < 55) {
        newStatus = NodeStatus.RISK;
        alerts.push({ severity: AlertSeverity.WARNING, message: 'Температура нижче норми' });
      }
    }

    if (nodeType === NodeType.BUILDING && temperature < 16) {
      newStatus = NodeStatus.CRITICAL;
      alerts.push({ severity: AlertSeverity.CRITICAL, message: 'Втрата теплопостачання' });
    }

    if (load > 95) {
      newStatus = NodeStatus.CRITICAL;
      alerts.push({ severity: AlertSeverity.CRITICAL, message: 'Критичне перевантаження' });
    } else if (load > 90 && newStatus !== NodeStatus.CRITICAL) {
      newStatus = NodeStatus.RISK;
      alerts.push({ severity: AlertSeverity.WARNING, message: 'Перевантаження системи' });
    }

    const statusChanged = newStatus !== currentStatus;
    if (statusChanged) {
      await this.prisma.node.update({ where: { id: nodeId }, data: { status: newStatus } });
    }

    let createdAlerts: { id: string; severity: AlertSeverity; message: string }[] = [];
    if (alerts.length > 0) {
      // createMany doesn't return records; create individually to get IDs
      const created = await Promise.all(
        alerts.map((a) => this.prisma.alert.create({ data: { nodeId, ...a } })),
      );
      createdAlerts = created;
    }

    return { newStatus, statusChanged, createdAlerts };
  }
}
