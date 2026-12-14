import { ApiTags } from '@nestjs/swagger';
import { Body, ConflictException, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { SPECIALTIES } from '../common/mechanics';
import * as bcrypt from 'bcryptjs';
import { CurrentUser, JwtUser, Roles, STAFF } from '../common/auth.decorators';
import { Role } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { USER_SELECT } from '../auth/auth.controller';

class CreateUserDto {
  @IsString() @MinLength(3) fullName: string;
  @IsEmail({}, { message: 'Email дұрыс емес' }) email: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsString() @MinLength(6, { message: 'Құпиясөз кемінде 6 таңба' }) password: string;
  @IsEnum(Role) role: Role;
  @IsOptional() @IsArray() @IsIn([...SPECIALTIES], { each: true }) specialties?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(7) @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) workDays?: number[];
}

class UpdateUserDto {
  @IsOptional() @IsString() @MinLength(3) fullName?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @MinLength(6, { message: 'Құпиясөз кемінде 6 таңба' }) password?: string;
  @IsOptional() @IsArray() @IsIn([...SPECIALTIES], { each: true }) specialties?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(7) @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) workDays?: number[];
}

/** Аккаунттарды басқару: әкімші барлығын, қабылдаушы тек көреді */
@ApiTags('Аккаунттар')
@Controller('users')
export class UsersController {
  constructor(private prisma: PrismaService) {}

  @Roles(...STAFF)
  @Get()
  list(@Query('role') role?: Role, @Query('q') q?: string) {
    return this.prisma.user.findMany({
      where: {
        role: role && Object.values(Role).includes(role) ? role : undefined,
        OR: q
          ? [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q } },
            ]
          : undefined,
      },
      select: {
        ...USER_SELECT,
        _count: { select: { cars: true, clientOrders: true, mechanicOrders: true } },
      },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    });
  }

  @Roles('ADMIN')
  @Post()
  async create(@Body() dto: CreateUserDto) {
    const email = dto.email.toLowerCase().trim();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Бұл email бос емес');
    return this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        phone: dto.phone?.trim() || null,
        role: dto.role,
        passwordHash: await bcrypt.hash(dto.password, 10),
        specialties: dto.role === 'MECHANIC' ? dto.specialties ?? [] : [],
        workDays: dto.workDays,
      },
      select: USER_SELECT,
    });
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(@CurrentUser() me: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    if (id === me.id && (dto.role && dto.role !== 'ADMIN' || dto.isActive === false)) {
      throw new ForbiddenException('Өз рөліңізді өзгерту немесе өзіңізді бұғаттау мүмкін емес');
    }
    return this.prisma.user.update({
      where: { id },
      data: {
        fullName: dto.fullName?.trim(),
        phone: dto.phone !== undefined ? dto.phone.trim() || null : undefined,
        role: dto.role,
        isActive: dto.isActive,
        passwordHash: dto.password ? await bcrypt.hash(dto.password, 10) : undefined,
        specialties: dto.specialties,
        workDays: dto.workDays,
      },
      select: USER_SELECT,
    });
  }
}
