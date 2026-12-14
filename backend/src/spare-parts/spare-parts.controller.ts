import { ApiTags } from '@nestjs/swagger';
import { Body, ConflictException, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { ALL_STAFF, CurrentUser, JwtUser, Public, Roles, STAFF } from '../common/auth.decorators';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

class PartDto {
  @IsString() @MinLength(2) sku: string;
  @IsString() @MinLength(2) name: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() carBrands?: string;
  @IsOptional() @IsString() unit?: string;
  @IsNumber() @Min(0) price: number;
  @IsOptional() @IsInt() @Min(0) stockQty?: number;
  @IsOptional() @IsInt() @Min(0) minQty?: number;
}

class UpdatePartDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() carBrands?: string;
  @IsOptional() @IsNumber() @Min(0) price?: number;
  @IsOptional() @IsInt() @Min(0) minQty?: number;
}

class RestockDto {
  @IsInt() @Min(1, { message: 'Саны кемінде 1' }) quantity: number;
  @IsOptional() @IsString() comment?: string;
}

/** Қосалқы бөлшектер каталогы (ашық) + қойма (қызметкерлер) */
@ApiTags('Қосалқы бөлшектер / қойма')
@Controller('spare-parts')
export class SparePartsController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get()
  async list(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('carBrand') carBrand?: string,
    @Query('lowStock') lowStock?: string,
    @Query('inStock') inStock?: string,
  ) {
    const where: Prisma.SparePartWhereInput = {
      category: category || undefined,
      carBrands: carBrand ? { contains: carBrand, mode: 'insensitive' } : undefined,
      stockQty: inStock === 'true' ? { gt: 0 } : undefined,
      OR: q
        ? [
            { name: { contains: q, mode: 'insensitive' } },
            { sku: { contains: q, mode: 'insensitive' } },
            { brand: { contains: q, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const parts = await this.prisma.sparePart.findMany({ where, orderBy: [{ category: 'asc' }, { name: 'asc' }] });
    return lowStock === 'true' ? parts.filter((p) => p.stockQty <= p.minQty) : parts;
  }

  @Public()
  @Get('categories')
  async categories() {
    const rows = await this.prisma.sparePart.groupBy({ by: ['category'], _count: { _all: true }, orderBy: { category: 'asc' } });
    return rows.map((r) => ({ name: r.category, count: r._count._all }));
  }

  @Roles(...ALL_STAFF)
  @Get('movements')
  movements(@Query('partId') partId?: string) {
    return this.prisma.stockMovement.findMany({
      where: partId ? { sparePartId: Number(partId) } : {},
      include: {
        sparePart: { select: { id: true, name: true, sku: true, unit: true } },
        user: { select: { fullName: true, role: true } },
        workOrder: { select: { id: true, trackingCode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Roles(...STAFF)
  @Post()
  async create(@CurrentUser() u: JwtUser, @Body() dto: PartDto) {
    const sku = dto.sku.trim().toUpperCase();
    if (await this.prisma.sparePart.findUnique({ where: { sku } })) throw new ConflictException('Бұл артикул бар');
    return this.prisma.$transaction(async (tx) => {
      const part = await tx.sparePart.create({ data: { ...dto, sku, category: dto.category || 'Жалпы' } });
      if (part.stockQty > 0) {
        await tx.stockMovement.create({
          data: { sparePartId: part.id, type: 'IN', quantity: part.stockQty, comment: 'Бастапқы қалдық', userId: u.id },
        });
      }
      return part;
    });
  }

  @Roles(...STAFF)
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePartDto) {
    return this.prisma.sparePart.update({ where: { id }, data: dto });
  }

  /** Қоймаға кіріс */
  @Roles(...STAFF)
  @Post(':id/restock')
  restock(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: RestockDto) {
    return this.prisma.$transaction(async (tx) => {
      await tx.stockMovement.create({
        data: { sparePartId: id, type: 'IN', quantity: dto.quantity, comment: dto.comment || 'Кіріс', userId: u.id },
      });
      return tx.sparePart.update({ where: { id }, data: { stockQty: { increment: dto.quantity } } });
    });
  }
}
