import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { NodesService } from './nodes.service.js';
import { Roles } from '../auth/roles.decorator.js';

@Controller('nodes')
export class NodesController {
  constructor(private readonly nodesService: NodesService) {}

  @Get()
  findAll() {
    return this.nodesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.nodesService.findOne(id);
  }

  @Roles(UserRole.ADMIN, UserRole.ENGINEER)
  @Post()
  create(@Body() body: { name: string; type: 'BOILER' | 'BUILDING'; lat: number; lng: number; address?: string; capacity?: number }) {
    return this.nodesService.create(body);
  }

  @Roles(UserRole.ADMIN, UserRole.ENGINEER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: { name?: string; lat?: number; lng?: number; address?: string; capacity?: number }) {
    return this.nodesService.update(id, body);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.nodesService.remove(id);
  }
}
