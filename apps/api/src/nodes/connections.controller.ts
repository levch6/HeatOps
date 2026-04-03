import { Controller, Get, Post, Delete, Param, Body, ConflictException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { Roles } from '../auth/roles.decorator.js';

const NODE_SELECT = { id: true, name: true, type: true, status: true, lat: true, lng: true } as const;

@Controller('connections')
export class ConnectionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  findAll() {
    return this.prisma.connection.findMany({
      include: { fromNode: { select: NODE_SELECT }, toNode: { select: NODE_SELECT } },
    });
  }

  @Roles(UserRole.ADMIN, UserRole.ENGINEER)
  @Post()
  async create(@Body() body: { fromNodeId: string; toNodeId: string }) {
    if (body.fromNodeId === body.toNodeId) {
      throw new ConflictException('Cannot connect a node to itself');
    }
    const existing = await this.prisma.connection.findFirst({
      where: { fromNodeId: body.fromNodeId, toNodeId: body.toNodeId },
    });
    if (existing) throw new ConflictException('Connection already exists');
    return this.prisma.connection.create({
      data: body,
      include: { fromNode: { select: NODE_SELECT }, toNode: { select: NODE_SELECT } },
    });
  }

  @Roles(UserRole.ADMIN, UserRole.ENGINEER)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.connection.delete({ where: { id } });
  }
}
