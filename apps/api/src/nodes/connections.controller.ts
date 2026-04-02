import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('connections')
export class ConnectionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.connection.findMany({
      include: {
        fromNode: { select: { id: true, name: true, type: true, status: true, lat: true, lng: true } },
        toNode: { select: { id: true, name: true, type: true, status: true, lat: true, lng: true } },
      },
    });
  }
}
