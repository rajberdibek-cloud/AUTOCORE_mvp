import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import {
  addDays, dayRange, isClosedDay, isDateStr, localDate, localTime, pad, SCHEDULE, SLOT_HOURS, slotStart,
} from '../common/schedule';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 3600 * 1000;

export interface Slot {
  time: string; // "09:00"
  end: string; // "11:00" — жұмыс ұзақтығын ескергенде
  start: string; // ISO
  capacity: number;
  booked: number;
  free: number;
  past: boolean;
  tooLate: boolean; // жұмыс күн соңына дейін бітпейді
  available: boolean;
}

/** Қызмет ұзақтығы (мин) → неше сағаттық слот керек */
export const slotsFor = (minutes: number) =>
  Math.min(SLOT_HOURS.length, Math.max(1, Math.ceil((minutes || 60) / 60)));

@Injectable()
export class BookingService {
  constructor(private prisma: PrismaService) {}

  /**
   * Әр сағаттағы бос емес бокстар саны: hourMs → count.
   * Ұзақ жұмыс (мысалы 3 сағат) қатарынан 3 слотты алады.
   */
  async occupancy(from: Date, to: Date, excludeId?: number, db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const rows = await db.workOrder.findMany({
      where: {
        scheduledAt: { gte: new Date(from.getTime() - SLOT_HOURS.length * HOUR), lt: to },
        status: { not: 'CANCELLED' },
        id: excludeId ? { not: excludeId } : undefined,
      },
      select: { scheduledAt: true, slots: true },
    });
    const map = new Map<number, number>();
    for (const r of rows) {
      for (let k = 0; k < r.slots; k++) {
        const t = r.scheduledAt.getTime() + k * HOUR;
        map.set(t, (map.get(t) ?? 0) + 1);
      }
    }
    return map;
  }

  private buildSlots(date: string, occ: Map<number, number>, need: number): Slot[] {
    const now = Date.now();
    return SLOT_HOURS.map((h) => {
      const start = slotStart(date, h);
      const tooLate = h + need > SCHEDULE.closeHour;
      let free = SCHEDULE.bays;
      for (let k = 0; k < need && h + k < SCHEDULE.closeHour; k++) {
        free = Math.min(free, SCHEDULE.bays - (occ.get(start.getTime() + k * HOUR) ?? 0));
      }
      free = Math.max(0, free);
      const past = start.getTime() <= now;
      return {
        time: `${pad(h)}:00`,
        end: `${pad(Math.min(h + need, SCHEDULE.closeHour))}:00`,
        start: start.toISOString(),
        capacity: SCHEDULE.bays,
        booked: occ.get(start.getTime()) ?? 0,
        free,
        past,
        tooLate,
        available: !past && !tooLate && free > 0,
      };
    });
  }

  async slots(date: string, need = 1, excludeId?: number) {
    if (!isDateStr(date)) throw new BadRequestException('Күн форматы: YYYY-MM-DD');
    if (isClosedDay(date)) return { date, closed: true, need, slots: [] as Slot[] };
    const { from, to } = dayRange(date);
    const occ = await this.occupancy(from, to, excludeId);
    return { date, closed: false, need, slots: this.buildSlots(date, occ, need) };
  }

  /** Ай күнтізбесі: әр күнде қанша бос орын бар (жұмыс ұзақтығын ескеріп) */
  async calendar(month: string, need = 1, excludeId?: number) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException('Ай форматы: YYYY-MM');
    const first = `${month}-01`;
    const [y, m] = month.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const occ = await this.occupancy(dayRange(first).from, dayRange(addDays(first, daysInMonth)).from, excludeId);
    const today = localDate(new Date());
    const limit = addDays(today, SCHEDULE.maxDaysAhead);

    const days = [];
    for (let i = 0; i < daysInMonth; i++) {
      const date = addDays(first, i);
      const closed = isClosedDay(date);
      let free = 0;
      let total = 0;
      if (!closed) {
        for (const s of this.buildSlots(date, occ, need)) {
          if (s.past || s.tooLate) continue;
          total += SCHEDULE.bays;
          free += s.free;
        }
      }
      const past = date < today || (!closed && total === 0);
      days.push({ date, closed, past, tooFar: date > limit, total, free, full: !closed && !past && free === 0 });
    }
    return { month, need, bays: SCHEDULE.bays, hours: SLOT_HOURS.map((h) => `${pad(h)}:00`), days };
  }

  /** Жазылу уақытын тексеру (слотқа сәйкес, болашақта, жұмыс күні, күн соңына дейін бітеді) */
  validateSlot(at: Date, need = 1) {
    if (Number.isNaN(at.getTime())) throw new BadRequestException('Уақыт дұрыс емес');
    const date = localDate(at);
    const { hour, minute } = localTime(at);
    if (isClosedDay(date)) throw new BadRequestException('Жексенбі — демалыс күні. Басқа күнді таңдаңыз');
    if (minute !== 0 || at.getUTCSeconds() !== 0 || !SLOT_HOURS.includes(hour)) {
      throw new BadRequestException(`Жазылу ${pad(SLOT_HOURS[0])}:00–${pad(SLOT_HOURS[SLOT_HOURS.length - 1])}:00 аралығында, сағаттың басында`);
    }
    if (hour + need > SCHEDULE.closeHour) {
      throw new BadRequestException(`Жұмыс ~${need} сағатқа созылады — ${pad(SCHEDULE.closeHour)}:00-ге дейін үлгермейді. Ертерек уақытты таңдаңыз`);
    }
    if (at.getTime() <= Date.now()) throw new BadRequestException('Өткен уақытқа жазылуға болмайды');
    if (date > addDays(localDate(new Date()), SCHEDULE.maxDaysAhead)) {
      throw new BadRequestException(`Жазылу ${SCHEDULE.maxDaysAhead} күн алдын ала ғана`);
    }
  }

  /** Транзакция ішінде: күнді құлыптап, барлық қажетті сағаттарда орын бар-жоғын тексеру */
  async assertFree(tx: Prisma.TransactionClient, at: Date, need: number, excludeId?: number) {
    const day = localDate(at);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${Number(day.replace(/-/g, ''))}::bigint)`;
    const occ = await this.occupancy(at, new Date(at.getTime() + need * HOUR), excludeId, tx);
    for (let k = 0; k < need; k++) {
      if ((occ.get(at.getTime() + k * HOUR) ?? 0) >= SCHEDULE.bays) {
        const { hour } = localTime(new Date(at.getTime() + k * HOUR));
        throw new ConflictException(`${pad(hour)}:00 уақытында бос орын жоқ. Басқа уақытты таңдаңыз`);
      }
    }
  }
}
