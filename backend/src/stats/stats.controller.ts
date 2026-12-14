import { ApiTags } from '@nestjs/swagger';
import { Controller, Get } from '@nestjs/common';
import { Roles, STAFF } from '../common/auth.decorators';
import { addDays, localDate, SCHEDULE, SLOT_HOURS, dayRange } from '../common/schedule';
import { num } from '../common/util';
import { OrderStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const ACTIVE: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS', 'COMPLETED'];

/** Статистика / аналитика (әкімші және қабылдаушы) */
@ApiTags('Статистика')
@Controller('stats')
export class StatsController {
  constructor(private prisma: PrismaService) {}

  @Roles(...STAFF)
  @Get()
  async overview() {
    const today = localDate(new Date());
    const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00${SCHEDULE.tzOffset}`);

    const reviews = await this.prisma.review.findMany({ select: { rating: true, workOrder: { select: { mechanicId: true } } } });
    const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
    const [orders, invoices, clients, carBrands, mechanics, parts, services] = await Promise.all([
      this.prisma.workOrder.findMany({ select: { id: true, status: true, scheduledAt: true, total: true, mechanicId: true, createdAt: true } }),
      this.prisma.invoice.findMany({ where: { status: 'PAID' }, select: { total: true, paidAt: true } }),
      this.prisma.user.count({ where: { role: 'CLIENT' } }),
      this.prisma.car.groupBy({ by: ['brand'], _count: { _all: true }, orderBy: { _count: { brand: 'desc' } }, take: 8 }),
      this.prisma.user.findMany({ where: { role: 'MECHANIC' }, select: { id: true, fullName: true, isActive: true, specialties: true } }),
      this.prisma.sparePart.findMany({ select: { id: true, name: true, sku: true, stockQty: true, minQty: true, unit: true, price: true } }),
      this.prisma.workOrderService.groupBy({
        by: ['serviceId'],
        where: { workOrder: { status: { not: 'CANCELLED' } } },
        _count: { _all: true },
        _sum: { quantity: true },
        orderBy: { _count: { serviceId: 'desc' } },
        take: 6,
      }),
    ]);

    const serviceNames = await this.prisma.service.findMany({
      where: { id: { in: services.map((s) => s.serviceId) } },
      select: { id: true, name: true, price: true },
    });

    const revenue = invoices.reduce((s, i) => s + num(i.total), 0);
    const revenueMonth = invoices.filter((i) => i.paidAt && i.paidAt >= monthStart).reduce((s, i) => s + num(i.total), 0);
    const cancelled = orders.filter((o) => o.status === 'CANCELLED').length;

    // Соңғы 6 ай бойынша табыс
    const months: { month: string; revenue: number; orders: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(`${today.slice(0, 7)}-15T00:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() - i);
      months.push({ month: d.toISOString().slice(0, 7), revenue: 0, orders: 0 });
    }
    for (const inv of invoices) {
      const m = months.find((x) => inv.paidAt && localDate(inv.paidAt).startsWith(x.month));
      if (m) m.revenue += num(inv.total);
    }
    for (const o of orders) {
      const m = months.find((x) => localDate(o.scheduledAt).startsWith(x.month));
      if (m && o.status !== 'CANCELLED') m.orders += 1;
    }

    // Алдағы 14 күндегі жазылулар жүктемесі
    const upcoming = [];
    const capacity = SLOT_HOURS.length * SCHEDULE.bays;
    for (let i = 0; i < 14; i++) {
      const date = addDays(today, i);
      const { from, to } = dayRange(date);
      const count = orders.filter((o) => o.status !== 'CANCELLED' && o.scheduledAt >= from && o.scheduledAt < to).length;
      upcoming.push({ date, count, capacity: new Date(`${date}T00:00:00Z`).getUTCDay() === 0 ? 0 : capacity });
    }

    const byStatus = Object.values(OrderStatus).map((s) => ({ status: s, count: orders.filter((o) => o.status === s).length }));

    return {
      kpi: {
        revenue,
        revenueMonth,
        ordersTotal: orders.length,
        activeOrders: orders.filter((o) => ACTIVE.includes(o.status)).length,
        todayBookings: upcoming[0].count,
        clients,
        avgCheck: invoices.length ? Math.round(revenue / invoices.length) : 0,
        cancelRate: orders.length ? Math.round((cancelled * 100) / orders.length) : 0,
        lowStock: parts.filter((p) => p.stockQty <= p.minQty).length,
        rating: avg(reviews.map((r) => r.rating)),
        reviews: reviews.length,
      },
      byStatus,
      months,
      upcoming,
      topServices: services.map((s) => {
        const info = serviceNames.find((n) => n.id === s.serviceId);
        return { name: info?.name ?? '—', count: s._count._all, revenue: num(info?.price) * (s._sum.quantity ?? 0) };
      }),
      mechanics: mechanics.map((m) => ({
        id: m.id,
        fullName: m.fullName,
        isActive: m.isActive,
        specialties: m.specialties,
        active: orders.filter((o) => o.mechanicId === m.id && ['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'].includes(o.status)).length,
        done: orders.filter((o) => o.mechanicId === m.id && ['COMPLETED', 'CLOSED'].includes(o.status)).length,
        rating: avg(reviews.filter((r) => r.workOrder.mechanicId === m.id).map((r) => r.rating)),
      })),
      carBrands: carBrands.map((b) => ({ brand: b.brand, count: b._count._all })),
      lowStock: parts.filter((p) => p.stockQty <= p.minQty),
    };
  }
}
