import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '../generated/prisma/client';

export interface JwtUser {
  id: number;
  role: Role;
  fullName: string;
  email: string;
}

export const IS_PUBLIC = 'isPublic';
/** Токенсіз қолжетімді маршрут (қонақтар үшін) */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES = 'roles';
/** Тек көрсетілген рөлдерге рұқсат */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** Ағымдағы пайдаланушы (JWT-дан) */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): JwtUser => {
  return ctx.switchToHttp().getRequest().user;
});

export const STAFF: Role[] = ['ADMIN', 'RECEIVER'];
export const ALL_STAFF: Role[] = ['ADMIN', 'RECEIVER', 'MECHANIC'];
