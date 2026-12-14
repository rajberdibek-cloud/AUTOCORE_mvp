import { ApiTags } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { SPECIALTIES } from '../common/mechanics';
import { Public, Roles, STAFF } from '../common/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

class ServiceDto {
  @IsString() @MinLength(3) name: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsIn([...SPECIALTIES, 'GENERAL']) specialty?: string;
  @IsOptional() @IsString() description?: string;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsInt() @Min(15) @Max(600) durationMin?: number;
}

class UpdateServiceDto {
  @IsOptional() @IsString() @MinLength(3) name?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsIn([...SPECIALTIES, 'GENERAL']) specialty?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsNumber() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(15) @Max(600) durationMin?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

/** Орталық қызметтері мен бағалары (прайс-парақ) — барлығына ашық */
@ApiTags('Қызметтер мен бағалар')
@Controller('services')
export class ServicesController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get()
  list(@Query('all') all?: string) {
    return this.prisma.service.findMany({
      where: all === 'true' ? {} : { isActive: true },
      orderBy: [{ category: 'asc' }, { price: 'asc' }],
    });
  }

  @Roles(...STAFF)
  @Post()
  create(@Body() dto: ServiceDto) {
    return this.prisma.service.create({ data: { ...dto, category: dto.category || 'Жалпы' } });
  }

  @Roles(...STAFF)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateServiceDto) {
    return this.prisma.service.update({ where: { id }, data: dto });
  }
}
