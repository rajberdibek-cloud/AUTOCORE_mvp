import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC, ROLES } from './auth.decorators';

/**
 * Жаһандық guard: JWT тексеру + рөлдер.
 * @Public() маршруттарда токен міндетті емес (бірақ болса — user анықталады).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService, private prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets);
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    const req = ctx.switchToHttp().getRequest();

    const header: string | undefined = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

    if (token) {
      try {
        const payload = await this.jwt.verifyAsync<{ sub: number }>(token);
        const user = await this.prisma.user.findUnique({
          where: { id: payload.sub },
          select: { id: true, role: true, fullName: true, email: true, isActive: true },
        });
        if (user?.isActive) req.user = user;
      } catch {
        /* жарамсыз токен */
      }
    }

    if (isPublic) return true;
    if (!req.user) throw new UnauthorizedException('Жүйеге кіріңіз');
    if (roles?.length && !roles.includes(req.user.role)) {
      throw new ForbiddenException('Бұл әрекетке рұқсатыңыз жоқ');
    }
    return true;
  }
}
