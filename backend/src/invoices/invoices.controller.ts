import { ApiTags } from '@nestjs/swagger';
import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseIntPipe, Post } from '@nestjs/common';
import { IsEnum, IsInt } from 'class-validator';
import { CurrentUser, JwtUser, Roles, STAFF } from '../common/auth.decorators';
import { PaymentMethod } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

class CreateInvoiceDto { @IsInt() workOrderId: number }
class PayDto { @IsEnum(PaymentMethod, { message: 'Төлем тәсілін таңдаңыз' }) paymentMethod: PaymentMethod }

/** Шот-фактуралар және төлем */
@ApiTags('Шоттар')
@Controller('invoices')
export class InvoicesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() u: JwtUser) {
    if (u.role === 'MECHANIC') throw new ForbiddenException();
    return this.prisma.invoice.findMany({
      where: u.role === 'CLIENT' ? { workOrder: { clientId: u.id } } : {},
      include: {
        workOrder: {
          include: { car: true, client: { select: { id: true, fullName: true, phone: true } } },
        },
      },
      orderBy: { issuedAt: 'desc' },
    });
  }

  @Roles(...STAFF)
  @Post()
  async create(@Body() dto: CreateInvoiceDto) {
    const o = await this.prisma.workOrder.findUnique({ where: { id: dto.workOrderId }, include: { invoice: true } });
    if (!o) throw new NotFoundException('Наряд табылмады');
    if (o.status !== 'COMPLETED') throw new BadRequestException('Шот тек дайын нарядқа шығарылады');
    if (o.invoice) throw new BadRequestException('Шот бұрын шығарылған');
    const year = new Date().getFullYear();
    return this.prisma.invoice.create({
      data: {
        number: `INV-${year}-${String(o.id).padStart(5, '0')}`,
        workOrderId: o.id,
        laborTotal: o.laborTotal,
        partsTotal: o.partsTotal,
        total: o.total,
      },
    });
  }

  /** Төлемді тіркеу → наряд жабылады */
  @Roles(...STAFF)
  @Post(':id/pay')
  async pay(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: PayDto) {
    const inv = await this.prisma.invoice.findUnique({ where: { id } });
    if (!inv) throw new NotFoundException();
    if (inv.status === 'PAID') throw new BadRequestException('Шот бұрын төленген');
    return this.prisma.$transaction(async (tx) => {
      const paid = await tx.invoice.update({
        where: { id },
        data: { status: 'PAID', paymentMethod: dto.paymentMethod, paidAt: new Date() },
      });
      await tx.workOrder.update({ where: { id: inv.workOrderId }, data: { status: 'CLOSED' } });
      await tx.statusLog.create({
        data: { workOrderId: inv.workOrderId, status: 'CLOSED', changedById: u.id, comment: `Шот ${inv.number} төленді. Рахмет!` },
      });
      return paid;
    });
  }
}
