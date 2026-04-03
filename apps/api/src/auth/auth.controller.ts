import { Controller, Post, Get, Body, Request, HttpCode } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { Public } from './public.decorator.js';
import { Roles } from './roles.decorator.js';
import { UserRole } from '@prisma/client';

interface RequestWithUser {
  user: { id: string; email: string; role: UserRole };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() body: { email: string; password: string }) {
    return this.authService.login(body.email, body.password);
  }

  @Roles(UserRole.ADMIN)
  @Post('register')
  register(
    @Body()
    body: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      role?: UserRole;
    },
  ) {
    return this.authService.register(
      body.email,
      body.password,
      body.firstName,
      body.lastName,
      body.role,
    );
  }

  @Get('me')
  me(@Request() req: RequestWithUser) {
    return this.authService.me(req.user.id);
  }

  @HttpCode(200)
  @Post('change-password')
  changePassword(
    @Request() req: RequestWithUser,
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    return this.authService.changePassword(req.user.id, body.currentPassword, body.newPassword);
  }
}
