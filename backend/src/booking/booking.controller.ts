import { ApiTags } from '@nestjs/swagger';
import { Controller, Get, Query } from '@nestjs/common';
import { Public, Roles, ALL_STAFF } from '../common/auth.decorators';
import { dayRange, isDateStr, localDate, SCHEDULE } from '../common/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { BookingService, slotsFor } from './booking.service';

@ApiTags('Жазылу кестесі')
@Controller('booking')
export class BookingController {
  constructor(private booking: BookingService, private prisma: PrismaService) {}

  /** Жұмыс кестесі туралы ақпарат */
  @Public()
  @Get('config')
  config() {
    return { ...SCHEDULE, today: localDate(new Date()) };
  }

  /** Күн бойынша бос уақыттар */
  @Public()
  @Get('slots')
  slots(@Query('date') date: string, @Query('duration') duration?: string, @Query('exclude') exclude?: string) {
    return this.booking.slots(date, slotsFor(Number(duration) || 60), exclude ? Number(exclude) : undefined);
  }

  /** Ай бойынша күнтізбе (толық/бос күндер) */
  @Public()
  @Get('calendar')
  calendar(@Query('month') month: string, @Query('duration') duration?: string, @Query('exclude') exclude?: string) {
    return this.booking.calendar(month, slotsFor(Number(duration) || 60), exclude ? Number(exclude) : undefined);
  }

  /** Қызметкерлерге: күндік кесте — слоттар және жазылулар */
  @Roles(...ALL_STAFF)
  @Get('schedule')
  async schedule(@Query('date') date?: string) {
    const d = isDateStr(date) ? date : localDate(new Date());
    const { slots, closed } = await this.booking.slots(d);
    const { from, to } = dayRange(d);
    const orders = await this.prisma.workOrder.findMany({
      where: { scheduledAt: { gte: from, lt: to } },
      include: {
        car: true,
        client: { select: { id: true, fullName: true, phone: true } },
        mechanic: { select: { id: true, fullName: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });
    return {
      date: d,
      closed,
      slots: slots.map((s) => ({
        ...s,
        orders: orders.filter((o) => o.scheduledAt.toISOString() === s.start),
      })),
      cancelled: orders.filter((o) => o.status === 'CANCELLED').length,
    };
  }
}
