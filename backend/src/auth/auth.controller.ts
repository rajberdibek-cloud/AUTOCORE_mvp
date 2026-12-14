import { Body, ConflictException, Controller, Get, HttpException, HttpStatus, Patch, Post, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { CurrentUser, JwtUser, Public } from '../common/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';

export const USER_SELECT = { id: true, fullName: true, email: true, phone: true, role: true, isActive: true, createdAt: true, specialties: true, workDays: true } as const;

/** Құпиясөзді таңдап табуға қарсы: 10 минутта 5 қате әрекет */
const attempts = new Map<string, { n: number; until: number }>();
const LIMIT = 5;
const WINDOW = 10 * 60 * 1000;

@ApiTags('Авторизация')
@Controller('auth')
export class AuthController {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  private async issue(userId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: USER_SELECT });
    return { accessToken: await this.jwt.signAsync({ sub: user.id, role: user.role }), user };
  }

  /** Клиент (автокөлік иесі) ретінде тіркелу */
  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Бұл email бойынша аккаунт бар');
    }
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        phone: dto.phone?.trim() || null,
        passwordHash: await bcrypt.hash(dto.password, 10),
        role: 'CLIENT',
      },
    });
    return this.issue(user.id);
  }

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto) {
    const key = dto.email.toLowerCase().trim();
    const a = attempts.get(key);
    if (a && a.n >= LIMIT && a.until > Date.now()) {
      const min = Math.ceil((a.until - Date.now()) / 60000);
      throw new HttpException(`Тым көп қате әрекет. ${min} минуттан кейін қайталаңыз`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.prisma.user.findUnique({ where: { email: key } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      const cur = a && a.until > Date.now() ? a : { n: 0, until: Date.now() + WINDOW };
      attempts.set(key, { n: cur.n + 1, until: cur.until });
      throw new UnauthorizedException('Email немесе құпиясөз қате');
    }
    attempts.delete(key);
    if (!user.isActive) throw new UnauthorizedException('Аккаунт бұғатталған. Әкімшіге хабарласыңыз');
    return this.issue(user.id);
  }

  @Get('me')
  me(@CurrentUser() u: JwtUser) {
    return this.prisma.user.findUniqueOrThrow({ where: { id: u.id }, select: USER_SELECT });
  }

  @Patch('me')
  async updateMe(@CurrentUser() u: JwtUser, @Body() dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: u.id },
      data: {
        fullName: dto.fullName?.trim(),
        phone: dto.phone !== undefined ? dto.phone.trim() || null : undefined,
        passwordHash: dto.password ? await bcrypt.hash(dto.password, 10) : undefined,
      },
      select: USER_SELECT,
    });
  }
}
