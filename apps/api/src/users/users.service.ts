import { Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

const USER_SELECT = {
  id: true, email: true, firstName: true, lastName: true,
  role: true, position: true, phone: true, avatar: true,
  isActive: true, lastLoginAt: true, createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({ select: USER_SELECT, orderBy: { createdAt: 'desc' } });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: USER_SELECT });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async update(id: string, data: { firstName?: string; lastName?: string; role?: UserRole; phone?: string; position?: string }) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return this.prisma.user.update({ where: { id }, data, select: USER_SELECT });
  }

  async deactivate(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return this.prisma.user.update({ where: { id }, data: { isActive: false }, select: USER_SELECT });
  }

  async updateMe(id: string, data: { firstName?: string; lastName?: string; phone?: string; position?: string }) {
    return this.prisma.user.update({ where: { id }, data, select: USER_SELECT });
  }
}
