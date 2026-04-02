import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(resolved = false) {
    return this.prisma.alert.findMany({
      where: { isResolved: resolved },
      include: { node: { select: { id: true, name: true, type: true } } },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async resolve(id: string) {
    const alert = await this.prisma.alert.findUnique({ where: { id } });
    if (!alert) throw new NotFoundException(`Alert ${id} not found`);

    return this.prisma.alert.update({
      where: { id },
      data: { isResolved: true, resolvedAt: new Date() },
    });
  }
}
