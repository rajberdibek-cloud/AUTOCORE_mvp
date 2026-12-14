import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from './common/auth.decorators';
import { PrismaService } from './prisma/prisma.service';

/** Клиенттердің пікірлері (басты бетте көрсетіледі) */
@ApiTags('Пікірлер')
@Controller('reviews')
export class ReviewsController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get()
  async list(@Query('take') take?: string) {
    const [rows, agg] = await Promise.all([
      this.prisma.review.findMany({
        include: {
          client: { select: { fullName: true } },
          workOrder: { select: { car: { select: { brand: true, model: true } }, mechanic: { select: { fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: Math.min(50, Number(take) || 12),
      }),
      this.prisma.review.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
    ]);
    return {
      average: Math.round((agg._avg.rating ?? 0) * 10) / 10,
      count: agg._count._all,
      items: rows.map((r) => ({
        id: r.id,
        rating: r.rating,
        text: r.text,
        createdAt: r.createdAt,
        // Жеке деректерді қорғау: тек аты және тегінің бірінші әрпі
        author: r.client.fullName.split(' ').map((w, i) => (i === 0 ? w : `${w[0]}.`)).join(' '),
        car: `${r.workOrder.car.brand} ${r.workOrder.car.model}`,
        mechanic: r.workOrder.mechanic?.fullName ?? null,
      })),
    };
  }
}
