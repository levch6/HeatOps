import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

function groupByHour(data: { value: number; timestamp: Date }[]) {
  const groups = new Map<string, number[]>();
  for (const { value, timestamp } of data) {
    const hour = new Date(timestamp).toISOString().slice(0, 13) + ':00';
    const arr = groups.get(hour) ?? [];
    arr.push(value);
    groups.set(hour, arr);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([hour, values]) => ({
      hour,
      avg: Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10,
    }));
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(hours: number) {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    // ── Alerts ──────────────────────────────────────────────
    const alerts = await this.prisma.alert.findMany({
      where: { createdAt: { gte: since } },
      include: { node: { select: { id: true, name: true } } },
    });

    const nodeAlertCounts = new Map<string, { name: string; count: number }>();
    for (const a of alerts) {
      const entry = nodeAlertCounts.get(a.nodeId) ?? { name: a.node.name, count: 0 };
      entry.count++;
      nodeAlertCounts.set(a.nodeId, entry);
    }
    const topNodes = [...nodeAlertCounts.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5)
      .map(([id, { name, count }]) => ({ id, name, count }));

    // ── Boiler temperature ──────────────────────────────────
    const boilerTelemetry = await this.prisma.telemetry.findMany({
      where: { timestamp: { gte: since }, node: { type: 'BOILER' } },
      select: { temperature: true, timestamp: true },
      orderBy: { timestamp: 'asc' },
    });

    const temps = boilerTelemetry.map((t) => t.temperature);
    const avgTemp = temps.length ? temps.reduce((s, v) => s + v, 0) / temps.length : 0;

    // ── All-node load ───────────────────────────────────────
    const allTelemetry = await this.prisma.telemetry.findMany({
      where: { timestamp: { gte: since } },
      select: { load: true, timestamp: true },
      orderBy: { timestamp: 'asc' },
    });

    const loads = allTelemetry.map((t) => t.load);
    const avgLoad = loads.length ? loads.reduce((s, v) => s + v, 0) / loads.length : 0;
    const peakEntry = allTelemetry.reduce(
      (peak, t) => (t.load > peak.load ? t : peak),
      { load: 0, timestamp: new Date() },
    );

    return {
      alerts: {
        total: alerts.length,
        bySeverity: {
          CRITICAL: alerts.filter((a) => a.severity === 'CRITICAL').length,
          WARNING: alerts.filter((a) => a.severity === 'WARNING').length,
          INFO: alerts.filter((a) => a.severity === 'INFO').length,
        },
        topNodes,
      },
      temperature: {
        avg: Math.round(avgTemp * 10) / 10,
        min: temps.length ? Math.round(Math.min(...temps) * 10) / 10 : 0,
        max: temps.length ? Math.round(Math.max(...temps) * 10) / 10 : 0,
        byHour: groupByHour(boilerTelemetry.map((t) => ({ value: t.temperature, timestamp: t.timestamp }))),
      },
      load: {
        avg: Math.round(avgLoad * 10) / 10,
        peak: { value: Math.round(peakEntry.load * 10) / 10, timestamp: peakEntry.timestamp },
        byHour: groupByHour(allTelemetry.map((t) => ({ value: t.load, timestamp: t.timestamp }))),
      },
    };
  }
}
