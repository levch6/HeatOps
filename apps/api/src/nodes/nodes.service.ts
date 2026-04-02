import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NodesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const nodes = await this.prisma.node.findMany({
      include: {
        telemetry: {
          orderBy: { timestamp: 'desc' },
          take: 1,
        },
        _count: {
          select: { alerts: { where: { isResolved: false } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    return nodes.map((node) => ({
      id: node.id,
      name: node.name,
      type: node.type,
      lat: node.lat,
      lng: node.lng,
      status: node.status,
      address: node.address,
      capacity: node.capacity,
      activeAlerts: node._count.alerts,
      latestTelemetry: node.telemetry[0] ?? null,
    }));
  }

  async findOne(id: string) {
    const node = await this.prisma.node.findUnique({
      where: { id },
      include: {
        telemetry: {
          orderBy: { timestamp: 'desc' },
          take: 1,
        },
        alerts: {
          where: { isResolved: false },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        connectionsFrom: { include: { toNode: true } },
        connectionsTo: { include: { fromNode: true } },
      },
    });

    if (!node) throw new NotFoundException(`Node ${id} not found`);

    return node;
  }
}
