import { ApiTags } from '@nestjs/swagger';
import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Public } from '../common/auth.decorators';
import { normPlate } from '../common/util';
import { PrismaService } from '../prisma/prisma.service';
import { progressOf } from '../work-orders/work-orders.service';

/**
 * Онлайн бақылау — тіркелусіз: бақылау коды + мемлекеттік нөмір.
 * Жеке деректер (телефон, email) көрсетілмейді.
 */
@ApiTags('Онлайн бақылау')
@Controller('tracking')
export class TrackingController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get(':code')
  async track(@Param('code') code: string, @Query('plate') plate?: string) {
    const o = await this.prisma.workOrder.findUnique({
      where: { trackingCode: code.trim().toUpperCase() },
      include: {
        car: true,
        mechanic: { select: { fullName: true } },
        services: { include: { service: { select: { name: true } } }, orderBy: { id: 'asc' } },
        parts: { include: { sparePart: { select: { name: true, unit: true } } }, orderBy: { id: 'asc' } },
        statusLogs: { orderBy: { createdAt: 'asc' }, include: { changedBy: { select: { role: true } } } },
        invoice: { select: { number: true, status: true, total: true, paidAt: true } },
      },
    });
    if (!o || !plate || normPlate(plate) !== o.car.plateNumber) {
      throw new NotFoundException('Наряд табылмады. Код пен мемлекеттік нөмірді тексеріңіз');
    }
    return {
      id: o.id,
      trackingCode: o.trackingCode,
      status: o.status,
      approval: o.approval,
      scheduledAt: o.scheduledAt,
      startedAt: o.startedAt,
      completedAt: o.completedAt,
      complaint: o.complaint,
      diagnosis: o.diagnosis,
      car: { brand: o.car.brand, model: o.car.model, year: o.car.year, plateNumber: o.car.plateNumber },
      mechanic: o.mechanic?.fullName ?? null,
      services: o.services.map((s) => ({ id: s.id, name: s.service.name, quantity: s.quantity, price: s.price, isDone: s.isDone, doneAt: s.doneAt })),
      parts: o.parts.map((p) => ({ id: p.id, name: p.sparePart.name, unit: p.sparePart.unit, quantity: p.quantity, price: p.price })),
      laborTotal: o.laborTotal,
      partsTotal: o.partsTotal,
      total: o.total,
      progress: progressOf(o.services),
      invoice: o.invoice,
      statusLogs: o.statusLogs.map((l) => ({
        id: l.id, status: l.status, comment: l.comment, createdAt: l.createdAt,
        changedBy: l.changedBy ? { fullName: '', role: l.changedBy.role } : null,
      })),
    };
  }
}
