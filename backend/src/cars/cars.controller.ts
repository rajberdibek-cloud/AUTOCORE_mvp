import { ApiTags } from '@nestjs/swagger';
import { Body, ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { IsEnum, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, MinLength } from 'class-validator';
import { BodyType } from '../generated/prisma/client';
import { CurrentUser, JwtUser } from '../common/auth.decorators';
import { normPlate } from '../common/util';
import { PrismaService } from '../prisma/prisma.service';

class CarDto {
  @IsString() @MinLength(2) @MaxLength(40) brand: string;
  @IsString() @MinLength(1) @MaxLength(40) model: string;
  @IsString() @MinLength(4, { message: 'Мемлекеттік нөмір тым қысқа' }) @MaxLength(15) plateNumber: string;
  @IsOptional() @IsInt() @Min(1950) @Max(2100) year?: number;
  @IsOptional() @IsString() @Length(17, 17, { message: 'VIN 17 таңбадан тұрады' }) vin?: string;
  @IsOptional() @IsInt() @Min(0) mileage?: number;
  @IsOptional() @IsEnum(BodyType, { message: 'Кузов түрін таңдаңыз' }) bodyType?: BodyType;
  /** Қабылдаушы клиент атынан көлік қосқанда */
  @IsOptional() @IsInt() ownerId?: number;
}

class UpdateCarDto {
  @IsOptional() @IsInt() @Min(0) mileage?: number;
  @IsOptional() @IsEnum(BodyType) bodyType?: BodyType;
  @IsOptional() @IsString() @Length(17, 17) vin?: string;
  @IsOptional() @IsInt() @Min(1950) @Max(2100) year?: number;
}

@ApiTags('Көліктер')
@Controller('cars')
export class CarsController {
  constructor(private prisma: PrismaService) {}

  /** Клиент — өз көліктері; қызметкер — барлығы (ownerId бойынша сүзу) */
  @Get()
  list(@CurrentUser() u: JwtUser, @Query('ownerId') ownerId?: string) {
    const where = u.role === 'CLIENT' ? { ownerId: u.id } : ownerId ? { ownerId: Number(ownerId) } : {};
    return this.prisma.car.findMany({
      where,
      include: {
        owner: { select: { id: true, fullName: true, phone: true } },
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  async create(@CurrentUser() u: JwtUser, @Body() dto: CarDto) {
    const ownerId = u.role === 'CLIENT' ? u.id : dto.ownerId;
    if (!ownerId) throw new ForbiddenException('Көлік иесін көрсетіңіз');
    const plateNumber = normPlate(dto.plateNumber);
    if (await this.prisma.car.findUnique({ where: { plateNumber } })) {
      throw new ConflictException('Бұл мемлекеттік нөмірмен көлік тіркелген');
    }
    return this.prisma.car.create({
      data: {
        ownerId,
        brand: dto.brand.trim(),
        model: dto.model.trim(),
        plateNumber,
        year: dto.year,
        vin: dto.vin?.toUpperCase(),
        mileage: dto.mileage,
        bodyType: dto.bodyType,
      },
    });
  }

  private async own(u: JwtUser, id: number) {
    const car = await this.prisma.car.findUnique({ where: { id } });
    if (!car) throw new NotFoundException('Көлік табылмады');
    if (u.role === 'CLIENT' && car.ownerId !== u.id) throw new ForbiddenException();
    return car;
  }

  /**
   * Көлік тарихы: барлық нарядтар (жаңасынан ескісіне қарай) — орындалған қызметтер,
   * ауыстырылған бөлшектер (саны, бағасы), сомасы. Клиент тек өз көлігін көреді.
   */
  @Get(':id/history')
  async history(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    await this.own(u, id);
    const car = await this.prisma.car.findUnique({
      where: { id },
      include: { owner: { select: { id: true, fullName: true, phone: true } } },
    });
    const orders = await this.prisma.workOrder.findMany({
      where: { carId: id },
      orderBy: { scheduledAt: 'desc' },
      select: {
        id: true,
        trackingCode: true,
        status: true,
        complaint: true,
        diagnosis: true,
        scheduledAt: true,
        startedAt: true,
        completedAt: true,
        cancelledAt: true,
        cancelReason: true,
        laborTotal: true,
        partsTotal: true,
        total: true,
        mechanic: { select: { id: true, fullName: true } },
        services: {
          select: { id: true, quantity: true, price: true, isDone: true, doneAt: true, service: { select: { id: true, name: true, category: true } } },
          orderBy: { id: 'asc' },
        },
        parts: {
          select: { id: true, quantity: true, price: true, writtenOff: true, sparePart: { select: { id: true, sku: true, name: true, unit: true } } },
          orderBy: { id: 'asc' },
        },
      },
    });
    const done = orders.filter((o) => o.status === 'COMPLETED' || o.status === 'CLOSED');
    return {
      car,
      orders,
      summary: {
        orders: orders.length,
        completed: done.length,
        spent: done.reduce((s, o) => s + Number(o.total), 0),
        partsReplaced: done.reduce((s, o) => s + o.parts.reduce((p, x) => p + x.quantity, 0), 0),
        lastVisit: done[0]?.completedAt ?? done[0]?.scheduledAt ?? null,
      },
    };
  }

  @Patch(':id')
  async update(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCarDto) {
    await this.own(u, id);
    return this.prisma.car.update({ where: { id }, data: { ...dto, vin: dto.vin?.toUpperCase() } });
  }

  @Delete(':id')
  async remove(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    await this.own(u, id);
    const active = await this.prisma.workOrder.count({
      where: { carId: id, status: { notIn: ['CLOSED', 'CANCELLED'] } },
    });
    if (active) throw new ConflictException('Көлікте белсенді жазылу/наряд бар — алдымен оны аяқтаңыз немесе болдырмаңыз');
    await this.prisma.car.delete({ where: { id } });
    return { ok: true };
  }
}
