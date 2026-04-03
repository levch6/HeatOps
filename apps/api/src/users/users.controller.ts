import { Controller, Get, Patch, Delete, Param, Body, Request } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { UsersService } from './users.service.js';
import { Roles } from '../auth/roles.decorator.js';

interface RequestWithUser {
  user: { id: string; email: string; role: UserRole };
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Any authenticated user — updates only their own profile
  @Patch('me')
  updateMe(
    @Request() req: RequestWithUser,
    @Body() body: { firstName?: string; lastName?: string; phone?: string; position?: string },
  ) {
    return this.usersService.updateMe(req.user.id, body);
  }

  @Roles(UserRole.ADMIN)
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @Roles(UserRole.ADMIN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Roles(UserRole.ADMIN)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { firstName?: string; lastName?: string; role?: UserRole; phone?: string; position?: string },
  ) {
    return this.usersService.update(id, body);
  }

  @Roles(UserRole.ADMIN)
  @Delete(':id')
  deactivate(@Param('id') id: string) {
    return this.usersService.deactivate(id);
  }
}
