import { ApiTags } from '@nestjs/swagger';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, JwtUser, Roles, STAFF } from '../common/auth.decorators';
import { num } from '../common/util';
import { PrismaService } from '../prisma/prisma.service';
import { progressOf } from '../work-orders/work-orders.service';

class NoteDto { @IsString() @MinLength(2) @MaxLength(1000) text: string }
class NewClientDto {
  @IsString() @MinLength(3, { message: 'Аты-жөні кемінде 3 таңба' }) fullName: string;
  @IsString() @MinLength(6, { message: 'Телефонды енгізіңіз' }) @MaxLength(30) phone: string;
  @IsOptional() @IsEmail({}, { message: 'Email дұрыс емес' }) email?: string;
}

/** CRM: клиенттер базасы, тарих, жазбалар */
@ApiTags('CRM')
@Controller('crm')
@Roles(...STAFF)
export class CrmController {
  constructor(private prisma: PrismaService) {}

  @Get('clients')
  async clients(@Query('q') q?: string) {
    const users = await this.prisma.user.findMany({
      where: {
        role: 'CLIENT',
        OR: q
          ? [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q } },
              { cars: { some: { plateNumber: { contains: q.replace(/\s+/g, ''), mode: 'insensitive' } } } },
            ]
          : undefined,
      },
      include: {
        cars: { select: { id: true, brand: true, model: true, plateNumber: true } },
        clientOrders: { select: { id: true, status: true, scheduledAt: true, invoice: { select: { status: true, total: true } } } },
        _count: { select: { notesAboutMe: true } },
      },
      orderBy: { fullName: 'asc' },
    });
    const now = new Date();
    return users.map((u) => {
      const visits = u.clientOrders.filter((o) => o.status !== 'CANCELLED');
      const spent = u.clientOrders.reduce((s, o) => s + (o.invoice?.status === 'PAID' ? num(o.invoice.total) : 0), 0);
      const past = visits.filter((o) => o.scheduledAt <= now).sort((a, b) => +b.scheduledAt - +a.scheduledAt);
      const next = visits.filter((o) => o.scheduledAt > now).sort((a, b) => +a.scheduledAt - +b.scheduledAt);
      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        isActive: u.isActive,
        createdAt: u.createdAt,
        cars: u.cars,
        visits: visits.length,
        cancelled: u.clientOrders.length - visits.length,
        active: u.clientOrders.filter((o) => ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS', 'COMPLETED'].includes(o.status)).length,
        spent,
        lastVisit: past[0]?.scheduledAt ?? null,
        nextVisit: next[0]?.scheduledAt ?? null,
        notes: u._count.notesAboutMe,
        segment: spent >= 150000 || visits.length >= 4 ? 'VIP' : visits.length >= 2 ? 'Тұрақты' : 'Жаңа',
      };
    });
  }

  /** Телефонмен хабарласқан / тікелей келген клиентті тіркеу (қабылдаушы) */
  @Post('clients')
  async createClient(@Body() dto: NewClientDto) {
    const email = dto.email?.toLowerCase().trim() || `client${Date.now()}@walkin.autocore.kz`;
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Бұл email бойынша клиент бар');
    const samePhone = await this.prisma.user.findFirst({ where: { role: 'CLIENT', phone: dto.phone.trim() } });
    if (samePhone) throw new ConflictException(`Бұл телефонмен клиент бар: ${samePhone.fullName}`);
    return this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        phone: dto.phone.trim(),
        email,
        role: 'CLIENT',
        // Клиент кейін «құпиясөзді қалпына келтіру» арқылы немесе әкімшіден құпиясөз алып кіре алады
        passwordHash: await bcrypt.hash(randomBytes(12).toString('hex'), 10),
      },
      select: { id: true, fullName: true, email: true, phone: true, role: true },
    });
  }

  @Get('clients/:id')
  async client(@Param('id', ParseIntPipe) id: number) {
    const u = await this.prisma.user.findFirst({
      where: { id, role: 'CLIENT' },
      select: {
        id: true, fullName: true, email: true, phone: true, isActive: true, createdAt: true,
        cars: { orderBy: { createdAt: 'desc' } },
        clientOrders: {
          include: {
            car: true,
            mechanic: { select: { fullName: true } },
            services: { select: { isDone: true } },
            invoice: { select: { number: true, status: true, total: true } },
          },
          orderBy: { scheduledAt: 'desc' },
        },
        notesAboutMe: { include: { author: { select: { fullName: true, role: true } } }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!u) throw new NotFoundException('Клиент табылмады');
    const { clientOrders, notesAboutMe, ...rest } = u;
    return {
      ...rest,
      orders: clientOrders.map((o) => ({ ...o, progress: progressOf(o.services) })),
      notes: notesAboutMe,
      spent: clientOrders.reduce((s, o) => s + (o.invoice?.status === 'PAID' ? num(o.invoice.total) : 0), 0),
    };
  }

  @Post('clients/:id/notes')
  async note(@CurrentUser() me: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: NoteDto) {
    const c = await this.prisma.user.findFirst({ where: { id, role: 'CLIENT' } });
    if (!c) throw new NotFoundException('Клиент табылмады');
    return this.prisma.clientNote.create({
      data: { clientId: id, authorId: me.id, text: dto.text.trim() },
      include: { author: { select: { fullName: true, role: true } } },
    });
  }
}
