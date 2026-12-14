import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { BookingService, slotsFor } from '../booking/booking.service';
import { JwtUser } from '../common/auth.decorators';
import { localDate, localTime, pad, SCHEDULE } from '../common/schedule';
import { BAY_STATUSES, HEAVY_BODIES, MechanicScore, scoreMechanic } from '../common/mechanics';
import { D, num, trackingCode } from '../common/util';
import { OrderStatus, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

const PERSON = { select: { id: true, fullName: true, phone: true, email: true, specialties: true } } as const;

export const DETAIL_INCLUDE = {
  car: true,
  client: PERSON,
  receiver: PERSON,
  mechanic: PERSON,
  services: { include: { service: true }, orderBy: { id: 'asc' } },
  parts: { include: { sparePart: true }, orderBy: { id: 'asc' } },
  statusLogs: { include: { changedBy: { select: { fullName: true, role: true } } }, orderBy: { createdAt: 'asc' } },
  invoice: true,
  review: true,
} satisfies Prisma.WorkOrderInclude;

/** Жергілікті "05.12 14:00" */
const fmt = (d: Date) => {
  const [, m, day] = localDate(d).split('-');
  return `${day}.${m} ${pad(localTime(d).hour)}:00`;
};

/** Смета өзгертуге болатын статустар */
export const EDITABLE: OrderStatus[] = ['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'];
const CLIENT_CANCELLABLE: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED'];
const STAFF_CANCELLABLE: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'];

export const progressOf = (services: { isDone: boolean }[]) =>
  services.length ? Math.round((services.filter((s) => s.isDone).length * 100) / services.length) : 0;

@Injectable()
export class WorkOrdersService {
  constructor(private prisma: PrismaService, private booking: BookingService) {}

  /* ============================ Оқу ============================ */

  async list(u: JwtUser, q: { status?: string; from?: string; to?: string; clientId?: string }) {
    const where: Prisma.WorkOrderWhereInput = {};
    if (u.role === 'CLIENT') where.clientId = u.id;
    if (u.role === 'MECHANIC') where.mechanicId = u.id;
    if (q.clientId && u.role !== 'CLIENT') where.clientId = Number(q.clientId);
    if (q.status && Object.values(OrderStatus).includes(q.status as OrderStatus)) where.status = q.status as OrderStatus;
    if (q.from || q.to) where.scheduledAt = { gte: q.from ? new Date(q.from) : undefined, lt: q.to ? new Date(q.to) : undefined };

    const rows = await this.prisma.workOrder.findMany({
      where,
      include: {
        car: true,
        client: PERSON,
        mechanic: PERSON,
        services: { select: { isDone: true } },
        invoice: { select: { id: true, number: true, status: true, total: true } },
        review: { select: { id: true, rating: true } },
      },
      orderBy: [{ scheduledAt: 'desc' }],
    });
    return rows.map((o) => ({ ...o, progress: progressOf(o.services) }));
  }

  async findOne(u: JwtUser, id: number) {
    const o = await this.prisma.workOrder.findUnique({ where: { id }, include: DETAIL_INCLUDE });
    if (!o) throw new NotFoundException('Наряд табылмады');
    if (u.role === 'CLIENT' && o.clientId !== u.id) throw new ForbiddenException();
    if (u.role === 'MECHANIC' && o.mechanicId !== u.id) throw new ForbiddenException('Бұл наряд сізге тағайындалмаған');
    return { ...o, progress: progressOf(o.services) };
  }

  /* ============================ Жазылу ============================ */

  async book(u: JwtUser, dto: { carId: number; complaint: string; scheduledAt: string; serviceIds?: number[] }) {
    const at = new Date(dto.scheduledAt);

    const car = await this.prisma.car.findUnique({ where: { id: dto.carId } });
    if (!car) throw new NotFoundException('Көлік табылмады');
    if (u.role === 'CLIENT' && car.ownerId !== u.id) throw new ForbiddenException('Бұл сіздің көлігіңіз емес');

    const services = dto.serviceIds?.length
      ? await this.prisma.service.findMany({ where: { id: { in: dto.serviceIds }, isActive: true } })
      : [];
    // Жұмыс ұзақтығы бойынша неше сағат керек (таңдалмаса — 1 сағат диагностика)
    const need = slotsFor(services.reduce((s, x) => s + x.durationMin, 0));
    this.booking.validateSlot(at, need);

    const order = await this.prisma.$transaction(async (tx) => {
      // Бір уақытқа бір мезетте екі адам жазылмауы үшін күн құлыпталады
      await this.booking.assertFree(tx, at, need);
      const dup = await tx.workOrder.count({
        where: { carId: car.id, status: { in: ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'] } },
      });
      if (dup) throw new ConflictException('Бұл көлік үшін белсенді жазылу бар. Жаңа жазылу үшін алдыңғысын болдырмаңыз немесе ауыстырыңыз');

      const who = u.role === 'CLIENT' ? 'Онлайн жазылу' : `Қабылдаушы жазды (${u.fullName})`;
      const created = await tx.workOrder.create({
        data: {
          trackingCode: await this.uniqueCode(tx),
          carId: car.id,
          clientId: car.ownerId,
          receiverId: u.role === 'CLIENT' ? null : u.id,
          complaint: dto.complaint.trim(),
          scheduledAt: at,
          slots: need,
          services: { create: services.map((s) => ({ serviceId: s.id, price: s.price, quantity: 1 })) },
          statusLogs: {
            create: {
              status: 'BOOKED',
              changedById: u.id,
              comment: services.length ? `${who}. Таңдалған қызметтер: ${services.map((s) => s.name).join(', ')}` : `${who} (диагностика)`,
            },
          },
        },
      });
      await this.recalc(tx, created.id);
      return created;
    });
    return this.findOne(u, order.id);
  }

  /** Жазылуды басқа уақытқа ауыстыру (тек "Жазылды" күйінде) */
  async reschedule(u: JwtUser, id: number, scheduledAt: string) {
    const at = new Date(scheduledAt);
    await this.prisma.$transaction(async (tx) => {
      const o = await this.load(id, tx);
      if (u.role === 'CLIENT' && o.clientId !== u.id) throw new ForbiddenException();
      if (u.role === 'MECHANIC') throw new ForbiddenException();
      this.expect(o.status, ['BOOKED'], 'Ауыстыру');
      if (at.getTime() === o.scheduledAt.getTime()) throw new BadRequestException('Жаңа уақыт бұрынғымен бірдей');
      this.booking.validateSlot(at, o.slots);
      await this.booking.assertFree(tx, at, o.slots, id);
      await tx.workOrder.update({ where: { id }, data: { scheduledAt: at } });
      await this.log(tx, id, 'BOOKED', u.id, `Жазылу ауыстырылды: ${fmt(o.scheduledAt)} → ${fmt(at)}`);
    });
    return this.findOne(u, id);
  }

  private async uniqueCode(tx: Tx) {
    for (;;) {
      const code = trackingCode();
      if (!(await tx.workOrder.findUnique({ where: { trackingCode: code } }))) return code;
    }
  }

  /* ============================ Статустар ============================ */

  private async load(id: number, tx: Tx | PrismaService = this.prisma) {
    const o = await tx.workOrder.findUnique({ where: { id }, include: { services: true, parts: { include: { sparePart: true } } } });
    if (!o) throw new NotFoundException('Наряд табылмады');
    return o;
  }

  private expect(status: OrderStatus, allowed: OrderStatus[], action: string) {
    if (!allowed.includes(status)) throw new BadRequestException(`"${action}" әрекеті бұл статуста мүмкін емес`);
  }

  private log(tx: Tx, workOrderId: number, status: OrderStatus, userId: number, comment?: string) {
    return tx.statusLog.create({ data: { workOrderId, status, changedById: userId, comment } });
  }

  /* ============================ Бокстар және механиктер ============================ */

  /** Бос бокстар (1..6) */
  async freeBays(db: Tx | PrismaService = this.prisma, excludeId?: number) {
    const busy = await db.workOrder.findMany({
      where: { status: { in: [...BAY_STATUSES] }, bay: { not: null }, id: excludeId ? { not: excludeId } : undefined },
      select: { bay: true },
    });
    const taken = new Set(busy.map((b) => b.bay));
    return Array.from({ length: SCHEDULE.bays }, (_, i) => i + 1).filter((b) => !taken.has(b));
  }

  /** Нарядқа ең қолайлы механиктер: мамандығы, көлік түрі, жүктемесі, жұмыс күні бойынша */
  async suggestions(id: number) {
    const o = await this.prisma.workOrder.findUnique({
      where: { id },
      include: { car: true, services: { include: { service: true } } },
    });
    if (!o) throw new NotFoundException('Наряд табылмады');
    const need = [...new Set(o.services.map((s) => s.service.specialty).filter((s) => s !== 'GENERAL'))];
    if (!need.length) need.push('DIAGNOSTICS'); // қызмет таңдалмаса — диагностика
    const heavy = HEAVY_BODIES.includes(o.car.bodyType ?? '');
    const weekday = new Date(`${localDate(o.scheduledAt)}T00:00:00Z`).getUTCDay();

    const [mechanics, loads] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: 'MECHANIC', isActive: true },
        select: { id: true, fullName: true, specialties: true, workDays: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.workOrder.groupBy({
        by: ['mechanicId'],
        where: { status: { in: [...BAY_STATUSES] }, mechanicId: { not: null }, id: { not: id } },
        _count: { _all: true },
      }),
    ]);
    const loadOf = new Map(loads.map((l) => [l.mechanicId, l._count._all]));
    const list: MechanicScore[] = mechanics
      .map((m) => scoreMechanic(m, need, heavy, weekday, loadOf.get(m.id) ?? 0))
      .sort((a, b) => b.score - a.score);
    if (list[0] && list[0].worksToday) list[0].recommended = true;
    return { need, heavy, bodyType: o.car.bodyType, mechanics: list, freeBays: await this.freeBays(this.prisma, id), bay: o.bay };
  }

  /** Шебер-қабылдаушы көлікті қабылдап, механик пен бокс тағайындайды → Диагностика */
  async accept(u: JwtUser, id: number, mechanicId: number, bay?: number) {
    const o = await this.load(id);
    this.expect(o.status, ['BOOKED'], 'Қабылдау');
    await this.checkMechanic(mechanicId);
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(777)`;
      const free = await this.freeBays(tx);
      if (!free.length) throw new ConflictException('Барлық бокстар бос емес. Бір көлікті тұраққа шығарыңыз немесе кейінірек қабылдаңыз');
      if (bay !== undefined && !free.includes(bay)) throw new ConflictException(`${bay}-бокс бос емес. Бос бокстар: ${free.join(', ')}`);
      const b = bay ?? free[0];
      const m = await tx.user.findUniqueOrThrow({ where: { id: mechanicId } });
      await tx.workOrder.update({ where: { id }, data: { status: 'DIAGNOSING', receiverId: u.id, mechanicId, bay: b } });
      await this.log(tx, id, 'DIAGNOSING', u.id, `Көлік қабылданды: ${b}-бокс, механик ${m.fullName}. Диагностика басталды`);
    });
    return this.findOne(u, id);
  }

  async estimate(u: JwtUser, id: number) {
    const o = await this.load(id);
    this.expect(o.status, ['DIAGNOSING'], 'Сметаны бекіту');
    if (!o.services.length) throw new BadRequestException('Сметаға кемінде бір қызмет қосыңыз');
    await this.prisma.$transaction(async (tx) => {
      const t = await this.recalc(tx, id);
      await tx.workOrder.update({ where: { id }, data: { status: 'ESTIMATED', approval: 'PENDING', approvedAt: null } });
      await this.log(tx, id, 'ESTIMATED', u.id, `Смета дайын: ${num(t.total).toLocaleString('ru-RU')} ₸. Клиенттің келісімін күтуде`);
    });
    return this.findOne(u, id);
  }

  /** Жөндеуді бастау: бөлшектер қоймадан есептен шығарылады */
  async start(u: JwtUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const o = await this.load(id, tx);
      this.expect(o.status, ['ESTIMATED'], 'Жөндеуді бастау');
      if (o.approval !== 'APPROVED') {
        throw new BadRequestException(
          o.approval === 'REJECTED'
            ? 'Клиент сметадан бас тартты — сметаны өзгертіңіз немесе нарядты болдырмаңыз'
            : 'Клиент сметаны әлі мақұлдаған жоқ. Клиент кабинетте мақұлдауы керек (немесе телефонмен келісілсе — «Клиент атынан мақұлдау»)',
        );
      }
      for (const p of o.parts.filter((x) => !x.writtenOff)) await this.writeOff(tx, u, id, p.id);
      await tx.workOrder.update({ where: { id }, data: { status: 'IN_PROGRESS', startedAt: new Date() } });
      await this.log(tx, id, 'IN_PROGRESS', u.id, 'Жөндеу басталды, бөлшектер қоймадан есептен шығарылды');
    });
    return this.findOne(u, id);
  }

  async complete(u: JwtUser, id: number) {
    const o = await this.load(id);
    this.expect(o.status, ['IN_PROGRESS'], 'Аяқтау');
    if (u.role === 'MECHANIC' && o.mechanicId !== u.id) throw new ForbiddenException();
    if (o.services.some((s) => !s.isDone)) throw new BadRequestException('Барлық жұмыстар орындалмаған');
    await this.prisma.$transaction(async (tx) => {
      // Дайын көлік тұраққа шығарылады — бокс босайды
      await tx.workOrder.update({ where: { id }, data: { status: 'COMPLETED', completedAt: new Date(), bay: null } });
      await this.log(tx, id, 'COMPLETED', u.id, 'Жөндеу аяқталды. Көлікті алып кетуге болады');
    });
    return this.findOne(u, id);
  }

  /** Жазылуды / нарядты болдырмау. Клиент өз жазылуын жөндеу басталғанға дейін болдырмай алады */
  async cancel(u: JwtUser, id: number, reason?: string) {
    await this.prisma.$transaction(async (tx) => {
      const o = await this.load(id, tx);
      if (u.role === 'CLIENT') {
        if (o.clientId !== u.id) throw new ForbiddenException();
        this.expect(o.status, CLIENT_CANCELLABLE, 'Болдырмау');
      } else if (u.role === 'MECHANIC') {
        throw new ForbiddenException('Механик жазылуды болдырмай алмайды');
      } else {
        this.expect(o.status, STAFF_CANCELLABLE, 'Болдырмау');
      }
      // Есептен шығарылған бөлшектерді қоймаға қайтару
      for (const p of o.parts.filter((x) => x.writtenOff)) {
        await tx.sparePart.update({ where: { id: p.sparePartId }, data: { stockQty: { increment: p.quantity } } });
        await tx.stockMovement.create({
          data: { sparePartId: p.sparePartId, type: 'RETURN', quantity: p.quantity, workOrderId: id, userId: u.id, comment: `Наряд #${id} болдырылмады` },
        });
        await tx.workOrderPart.update({ where: { id: p.id }, data: { writtenOff: false, writtenOffAt: null } });
      }
      const text = reason?.trim() || (u.role === 'CLIENT' ? 'Клиент жазылуды болдырмады' : 'Қызметкер болдырмады');
      await tx.workOrder.update({ where: { id }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: text, bay: null } });
      await this.log(tx, id, 'CANCELLED', u.id, text);
    });
    return this.findOne(u, id);
  }

  /** Клиент сметаны мақұлдайды (немесе қабылдаушы клиент атынан — телефонмен келісілгенде) */
  async approve(u: JwtUser, id: number) {
    const o = await this.load(id);
    if (u.role === 'CLIENT' && o.clientId !== u.id) throw new ForbiddenException();
    if (u.role === 'MECHANIC') throw new ForbiddenException();
    this.expect(o.status, ['ESTIMATED'], 'Сметаны мақұлдау');
    if (o.approval === 'APPROVED') throw new BadRequestException('Смета бұрын мақұлданған');
    await this.prisma.$transaction(async (tx) => {
      await tx.workOrder.update({ where: { id }, data: { approval: 'APPROVED', approvedAt: new Date() } });
      await this.log(tx, id, 'ESTIMATED', u.id, u.role === 'CLIENT'
        ? `Клиент сметаны мақұлдады (${num(o.total).toLocaleString('ru-RU')} ₸)`
        : `Клиент телефон арқылы келісті — қабылдаушы атынан мақұлданды (${num(o.total).toLocaleString('ru-RU')} ₸)`);
    });
    return this.findOne(u, id);
  }

  /** Клиент сметадан бас тартады — қабылдаушы сметаны өзгертеді немесе нарядты болдырмайды */
  async reject(u: JwtUser, id: number, reason?: string) {
    const o = await this.load(id);
    if (o.clientId !== u.id) throw new ForbiddenException();
    this.expect(o.status, ['ESTIMATED'], 'Сметадан бас тарту');
    await this.prisma.$transaction(async (tx) => {
      await tx.workOrder.update({ where: { id }, data: { approval: 'REJECTED', approvedAt: null } });
      await this.log(tx, id, 'ESTIMATED', u.id, `Клиент сметадан бас тартты${reason?.trim() ? `: ${reason.trim()}` : ''}`);
    });
    return this.findOne(u, id);
  }

  /** Жөндеу аяқталғаннан кейін клиент пікір қалдырады */
  async review(u: JwtUser, id: number, rating: number, text?: string) {
    const o = await this.prisma.workOrder.findUnique({ where: { id }, include: { review: true } });
    if (!o) throw new NotFoundException();
    if (o.clientId !== u.id) throw new ForbiddenException();
    if (!['COMPLETED', 'CLOSED'].includes(o.status)) throw new BadRequestException('Пікірді жөндеу аяқталғаннан кейін қалдыруға болады');
    if (o.review) throw new BadRequestException('Пікір бұрын қалдырылған');
    await this.prisma.review.create({ data: { workOrderId: id, clientId: u.id, rating, text: text?.trim() || null } });
    return this.findOne(u, id);
  }

  /** Смета өзгерсе — клиент қайта мақұлдауы керек */
  private async resetApproval(tx: Tx, id: number, status: OrderStatus, userId: number) {
    if (status !== 'ESTIMATED') return;
    await tx.workOrder.update({ where: { id }, data: { approval: 'PENDING', approvedAt: null } });
    await this.log(tx, id, 'ESTIMATED', userId, 'Смета өзгертілді — клиенттің қайта келісімі керек');
  }

  /** Механик/қабылдаушы клиентке көрінетін түсініктеме қалдырады */
  async comment(u: JwtUser, id: number, text: string) {
    const o = await this.load(id);
    if (u.role === 'MECHANIC' && o.mechanicId !== u.id) throw new ForbiddenException();
    if (['CLOSED', 'CANCELLED'].includes(o.status)) throw new BadRequestException('Наряд жабылған');
    await this.prisma.statusLog.create({ data: { workOrderId: id, status: o.status, changedById: u.id, comment: text.trim() } });
    return this.findOne(u, id);
  }

  async update(u: JwtUser, id: number, dto: { diagnosis?: string; mechanicId?: number; bay?: number }) {
    const o = await this.load(id);
    if (['CLOSED', 'CANCELLED'].includes(o.status)) throw new BadRequestException('Наряд жабылған');
    if (u.role === 'MECHANIC') {
      if (o.mechanicId !== u.id) throw new ForbiddenException();
      if (dto.mechanicId !== undefined) throw new ForbiddenException('Механикті тек қабылдаушы ауыстырады');
    }
    if (dto.mechanicId !== undefined) await this.checkMechanic(dto.mechanicId);
    if (dto.bay !== undefined) {
      if (u.role === 'MECHANIC') throw new ForbiddenException('Боксты тек қабылдаушы ауыстырады');
      if (!(BAY_STATUSES as readonly string[]).includes(o.status)) throw new BadRequestException('Бокс тек жұмыстағы көлікке беріледі');
      const free = await this.freeBays(this.prisma, id);
      if (!free.includes(dto.bay)) throw new ConflictException(`${dto.bay}-бокс бос емес`);
    }
    await this.prisma.workOrder.update({ where: { id }, data: { diagnosis: dto.diagnosis, mechanicId: dto.mechanicId, bay: dto.bay } });
    return this.findOne(u, id);
  }

  private async checkMechanic(id: number) {
    const m = await this.prisma.user.findUnique({ where: { id } });
    if (!m || m.role !== 'MECHANIC' || !m.isActive) throw new BadRequestException('Механик табылмады');
  }

  /* ============================ Смета: қызметтер ============================ */

  async addService(u: JwtUser, id: number, serviceId: number, quantity: number) {
    const o = await this.load(id);
    this.expect(o.status, EDITABLE, 'Қызмет қосу');
    const s = await this.prisma.service.findUnique({ where: { id: serviceId } });
    if (!s || !s.isActive) throw new NotFoundException('Қызмет табылмады');
    await this.prisma.$transaction(async (tx) => {
      await tx.workOrderService.create({ data: { workOrderId: id, serviceId, quantity, price: s.price } });
      await this.recalc(tx, id);
      await this.resetApproval(tx, id, o.status, u.id);
    });
    return this.findOne(u, id);
  }

  async removeService(u: JwtUser, id: number, itemId: number) {
    const o = await this.load(id);
    this.expect(o.status, EDITABLE, 'Қызметті өшіру');
    const item = o.services.find((s) => s.id === itemId);
    if (!item) throw new NotFoundException();
    if (item.isDone) throw new BadRequestException('Орындалған жұмысты өшіруге болмайды');
    await this.prisma.$transaction(async (tx) => {
      await tx.workOrderService.delete({ where: { id: itemId } });
      await this.recalc(tx, id);
      await this.resetApproval(tx, id, o.status, u.id);
    });
    return this.findOne(u, id);
  }

  /** Механик жұмысты орындалды деп белгілейді — клиенттің прогресі жаңарады */
  async toggleService(u: JwtUser, id: number, itemId: number, isDone: boolean) {
    const o = await this.load(id);
    this.expect(o.status, ['IN_PROGRESS'], 'Жұмысты белгілеу');
    if (u.role === 'MECHANIC' && o.mechanicId !== u.id) throw new ForbiddenException();
    const item = o.services.find((s) => s.id === itemId);
    if (!item) throw new NotFoundException();
    await this.prisma.workOrderService.update({ where: { id: itemId }, data: { isDone, doneAt: isDone ? new Date() : null } });
    return this.findOne(u, id);
  }

  /* ============================ Смета: бөлшектер ============================ */

  async addPart(u: JwtUser, id: number, sparePartId: number, quantity: number) {
    await this.prisma.$transaction(async (tx) => {
      const o = await this.load(id, tx);
      this.expect(o.status, EDITABLE, 'Бөлшек қосу');
      const p = await tx.sparePart.findUnique({ where: { id: sparePartId } });
      if (!p) throw new NotFoundException('Бөлшек табылмады');
      const reserved = await this.reserved(tx, sparePartId);
      if (p.stockQty - reserved < quantity) {
        throw new BadRequestException(`Қоймада жеткіліксіз: қолжетімді ${p.stockQty - reserved} ${p.unit}`);
      }
      const item = await tx.workOrderPart.create({ data: { workOrderId: id, sparePartId, quantity, price: p.price } });
      // Жөндеу жүріп жатса — бірден есептен шығару
      if (o.status === 'IN_PROGRESS') await this.writeOff(tx, u, id, item.id);
      await this.recalc(tx, id);
      await this.resetApproval(tx, id, o.status, u.id);
    });
    return this.findOne(u, id);
  }

  async removePart(u: JwtUser, id: number, itemId: number) {
    await this.prisma.$transaction(async (tx) => {
      const o = await this.load(id, tx);
      this.expect(o.status, EDITABLE, 'Бөлшекті өшіру');
      const item = o.parts.find((p) => p.id === itemId);
      if (!item) throw new NotFoundException();
      if (item.writtenOff) {
        await tx.sparePart.update({ where: { id: item.sparePartId }, data: { stockQty: { increment: item.quantity } } });
        await tx.stockMovement.create({
          data: { sparePartId: item.sparePartId, type: 'RETURN', quantity: item.quantity, workOrderId: id, userId: u.id, comment: `Наряд #${id}: сметадан алынды` },
        });
      }
      await tx.workOrderPart.delete({ where: { id: itemId } });
      await this.recalc(tx, id);
      await this.resetApproval(tx, id, o.status, u.id);
    });
    return this.findOne(u, id);
  }

  /** Әлі жөндеуге шықпаған нарядтардағы резерв */
  private async reserved(tx: Tx, sparePartId: number) {
    const r = await tx.workOrderPart.aggregate({
      where: { sparePartId, writtenOff: false, workOrder: { status: { in: ['DIAGNOSING', 'ESTIMATED'] } } },
      _sum: { quantity: true },
    });
    return r._sum.quantity ?? 0;
  }

  private async writeOff(tx: Tx, u: JwtUser, orderId: number, itemId: number) {
    const item = await tx.workOrderPart.findUniqueOrThrow({ where: { id: itemId }, include: { sparePart: true } });
    if (item.sparePart.stockQty < item.quantity) {
      throw new BadRequestException(`"${item.sparePart.name}" қоймада жеткіліксіз (қалдық ${item.sparePart.stockQty})`);
    }
    await tx.sparePart.update({ where: { id: item.sparePartId }, data: { stockQty: { decrement: item.quantity } } });
    await tx.workOrderPart.update({ where: { id: itemId }, data: { writtenOff: true, writtenOffAt: new Date() } });
    await tx.stockMovement.create({
      data: { sparePartId: item.sparePartId, type: 'OUT', quantity: item.quantity, workOrderId: orderId, userId: u.id, comment: `Наряд #${orderId}` },
    });
  }

  /** Сметаны қайта есептеу */
  async recalc(tx: Tx, id: number) {
    const [svc, parts] = await Promise.all([
      tx.workOrderService.findMany({ where: { workOrderId: id } }),
      tx.workOrderPart.findMany({ where: { workOrderId: id } }),
    ]);
    const laborTotal = svc.reduce((s, x) => s.plus(D(x.price).times(x.quantity)), D(0));
    const partsTotal = parts.reduce((s, x) => s.plus(D(x.price).times(x.quantity)), D(0));
    return tx.workOrder.update({ where: { id }, data: { laborTotal, partsTotal, total: laborTotal.plus(partsTotal) } });
  }
}
