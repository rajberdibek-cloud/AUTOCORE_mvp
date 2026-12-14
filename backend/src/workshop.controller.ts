import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ALL_STAFF, Roles } from './common/auth.decorators';
import { BAY_STATUSES } from './common/mechanics';
import { dayRange, localDate, SCHEDULE } from './common/schedule';
import { PrismaService } from './prisma/prisma.service';
import { progressOf } from './work-orders/work-orders.service';

/**
 * «Цех» экраны: 6 бокста не жөнделіп жатыр, қай механик бос/бос емес,
 * бүгін қабылдауды күтетін жазылулар және алып кетуге дайын көліктер.
 */
@ApiTags('Цех')
@Controller('workshop')
export class WorkshopController {
  constructor(private prisma: PrismaService) {}

  @Roles(...ALL_STAFF)
  @Get()
  async board() {
    const today = localDate(new Date());
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const { from, to } = dayRange(today);
    const car = { select: { id: true, brand: true, model: true, plateNumber: true, bodyType: true } };

    const [active, mechanics, queue, ready] = await Promise.all([
      this.prisma.workOrder.findMany({
        where: { status: { in: [...BAY_STATUSES] } },
        include: {
          car,
          mechanic: { select: { id: true, fullName: true, specialties: true } },
          services: { select: { isDone: true } },
        },
        orderBy: { scheduledAt: 'asc' },
      }),
      this.prisma.user.findMany({
        where: { role: 'MECHANIC', isActive: true },
        select: { id: true, fullName: true, specialties: true, workDays: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.workOrder.findMany({
        where: { status: 'BOOKED', scheduledAt: { gte: from, lt: to } },
        include: { car, client: { select: { fullName: true, phone: true } } },
        orderBy: { scheduledAt: 'asc' },
      }),
      this.prisma.workOrder.findMany({
        where: { status: 'COMPLETED' },
        include: { car, client: { select: { fullName: true, phone: true } }, invoice: { select: { status: true } } },
        orderBy: { completedAt: 'desc' },
        take: 12,
      }),
    ]);

    const withProgress = active.map(({ services, ...o }) => ({ ...o, progress: progressOf(services), works: services.length, done: services.filter((s) => s.isDone).length }));
    const bays = Array.from({ length: SCHEDULE.bays }, (_, i) => ({
      bay: i + 1,
      order: withProgress.find((o) => o.bay === i + 1) ?? null,
    }));

    return {
      date: today,
      updatedAt: new Date().toISOString(),
      bays,
      unplaced: withProgress.filter((o) => !o.bay), // бокс берілмеген жұмыстар
      mechanics: mechanics.map((m) => {
        const jobs = withProgress.filter((o) => o.mechanicId === m.id);
        const off = !m.workDays.includes(weekday);
        return {
          id: m.id,
          fullName: m.fullName,
          specialties: m.specialties,
          workDays: m.workDays,
          status: jobs.length ? 'BUSY' : off ? 'OFF' : 'FREE',
          bays: jobs.map((j) => j.bay).filter(Boolean),
          jobs: jobs.length,
        };
      }),
      queue,
      ready,
      summary: {
        busyBays: bays.filter((b) => b.order).length,
        totalBays: SCHEDULE.bays,
        waiting: queue.length,
        ready: ready.length,
      },
    };
  }
}
