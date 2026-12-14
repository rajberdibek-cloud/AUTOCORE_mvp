/**
 * AUTOCORE — демо деректер.
 *   npm run seed            — база бос болса ғана толтырады
 *   npm run seed -- --force — барлығын өшіріп, қайта толтырады
 *
 * Барлық аккаунттардың құпиясөзі: password123
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import { OrderStatus, PaymentMethod, Prisma, PrismaClient } from './generated/prisma/client';
import { addDays, isClosedDay, localDate, SCHEDULE, SLOT_HOURS, slotStart } from './common/schedule';
import { slotsFor } from './booking/booking.service';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

/* Тұрақты кездейсоқ сандар (seed әр жолы бірдей нәтиже берсін) */
let seed = 20261204;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const H = 3600 * 1000;

const FIRST_M = ['Айдос', 'Ерлан', 'Нұрлан', 'Асқар', 'Бауыржан', 'Дархан', 'Ержан', 'Самат', 'Тимур', 'Арман', 'Мұрат', 'Ринат', 'Әлібек', 'Данияр', 'Қайрат', 'Олжас', 'Серік', 'Ақылбек', 'Максим', 'Дмитрий'];
const FIRST_F = ['Айгерім', 'Дана', 'Жанна', 'Әсел', 'Мадина', 'Гүлназ', 'Салтанат', 'Аружан', 'Динара', 'Камила', 'Ольга', 'Индира'];
const LAST = ['Сейітов', 'Жұмабаев', 'Омаров', 'Қасымов', 'Төлеуов', 'Ахметов', 'Бекжанов', 'Нұрғалиев', 'Мұқанов', 'Исаев', 'Сәрсенбаев', 'Әбішев', 'Ким', 'Иванов', 'Тажибаев'];
const CARS: [string, string[]][] = [
  ['Toyota', ['Camry', 'Corolla', 'RAV4', 'Land Cruiser Prado', 'Highlander']],
  ['Hyundai', ['Elantra', 'Tucson', 'Sonata', 'Accent', 'Santa Fe']],
  ['Kia', ['Rio', 'Sportage', 'K5', 'Cerato']],
  ['Lexus', ['RX 350', 'LX 570', 'ES 250']],
  ['Chevrolet', ['Cobalt', 'Nexia', 'Tracker', 'Malibu']],
  ['Volkswagen', ['Polo', 'Tiguan', 'Passat']],
  ['Nissan', ['Qashqai', 'X-Trail', 'Almera']],
  ['Mercedes-Benz', ['E 200', 'C 180', 'GLE 350']],
  ['BMW', ['520i', 'X5', '320i']],
  ['Haval', ['Jolion', 'H6', 'Dargo']],
  ['Lada', ['Vesta', 'Granta', 'Niva Travel']],
  ['Toyota', ['Land Cruiser Prado', 'Hilux']],
  ['Hyundai', ['Starex', 'Getz']],
];
const REGIONS = ['01', '02', '02', '02', '05', '17'];
const LETTERS = 'ABCDEHKMOPTXYZ';
const COMPLAINTS = [
  'Тежегенде сықырлайды, педаль жұмсақ',
  'Check Engine шамы жанып тұр',
  'Кезекті техникалық қызмет көрсету (ТО)',
  'Майды және сүзгілерді ауыстыру керек',
  'Кондиционер суық үрлемейді',
  'Жүріс бөлігінен тарсыл естіледі',
  'Қозғалтқыш тұрақсыз жұмыс істейді, дірілдейді',
  'Аккумулятор тез отырады, таңертең оталмайды',
  'Руль оңға тартады, развал-схождение керек',
  'Қысқы дөңгелектерге ауыстыру',
  'Салқындату сұйықтығы азаяды',
  'Көлікті сатып алар алдында толық диагностика',
];
const COMMENTS = [
  'Ескі бөлшектер клиентке көрсетілді',
  'Қосымша ақау табылды, клиентпен келісілді',
  'Жұмыс жоспар бойынша жүріп жатыр',
  'Тест-драйв жасалды, бәрі қалыпты',
];

/* ============================ Анықтамалықтар ============================ */

const SERVICES = [
  ['Диагностика', 'Компьютерлік диагностика', 'Сканер арқылы барлық блоктарды тексеру, қателерді оқу', 8000, 30],
  ['Диагностика', 'Жүріс бөлігінің диагностикасы', 'Аспалы жүйені көтергіште тексеру', 6000, 30],
  ['Диагностика', 'Сатып алар алдындағы толық тексеру', 'Кузов, қозғалтқыш, жүріс бөлігі, электрика', 20000, 90],
  ['Техникалық қызмет', 'Қозғалтқыш майын ауыстыру', 'Май + май сүзгісі (бөлшектер бөлек)', 7000, 30],
  ['Техникалық қызмет', 'Ауа сүзгісін ауыстыру', '', 3000, 15],
  ['Техникалық қызмет', 'Салон сүзгісін ауыстыру', '', 3500, 20],
  ['Техникалық қызмет', 'Оталдыру шамдарын ауыстыру', '4 цилиндр', 8000, 40],
  ['Тежегіш жүйесі', 'Тежегіш колодкаларын ауыстыру (1 ось)', '', 12000, 60],
  ['Тежегіш жүйесі', 'Тежегіш дискілерін ауыстыру (1 ось)', '', 18000, 90],
  ['Тежегіш жүйесі', 'Тежегіш сұйықтығын ауыстыру', '', 9000, 40],
  ['Жүріс бөлігі', 'Амортизаторды ауыстыру (1 дана)', '', 15000, 60],
  ['Жүріс бөлігі', 'Развал-схождение (теңестіру)', '3D стенд', 12000, 60],
  ['Жүріс бөлігі', 'Дөңгелектерді ауыстыру және теңгеру', '4 дөңгелек', 10000, 45],
  ['Қозғалтқыш', 'Белдікті (ремень ГРМ) ауыстыру', '', 45000, 180],
  ['Қозғалтқыш', 'Салқындату жүйесін жуу', 'Антифризді ауыстырумен', 15000, 60],
  ['Электрика', 'Аккумуляторды тексеру және ауыстыру', '', 4000, 20],
  ['Кондиционер', 'Кондиционерге фреон толтыру', 'Ағып кетуді тексерумен', 15000, 45],
] as const;

const PARTS = [
  // sku, name, brand, category, carBrands, unit, price, stock, min
  ['OIL-5W30-4L', 'Мотор майы 5W-30, 4 л', 'Mobil', 'Майлар', 'Барлық маркалар', 'дана', 22000, 24, 6],
  ['OIL-5W40-4L', 'Мотор майы 5W-40, 4 л', 'Shell', 'Майлар', 'Барлық маркалар', 'дана', 19500, 18, 6],
  ['OIL-0W20-4L', 'Мотор майы 0W-20, 4 л', 'Toyota', 'Майлар', 'Toyota, Lexus', 'дана', 26000, 4, 5],
  ['ATF-WS-1L', 'АҚҚ майы ATF WS, 1 л', 'Toyota', 'Майлар', 'Toyota, Lexus', 'л', 6500, 20, 8],
  ['FLT-OIL-TY', 'Май сүзгісі 90915-YZZE1', 'Toyota', 'Сүзгілер', 'Toyota, Lexus', 'дана', 3500, 30, 10],
  ['FLT-OIL-HK', 'Май сүзгісі 26300-35505', 'Hyundai/Kia', 'Сүзгілер', 'Hyundai, Kia', 'дана', 3200, 26, 10],
  ['FLT-OIL-MN', 'Май сүзгісі W 712/95', 'MANN', 'Сүзгілер', 'Volkswagen, Skoda, Audi', 'дана', 4200, 9, 6],
  ['FLT-AIR-CM', 'Ауа сүзгісі Camry 70', 'Toyota', 'Сүзгілер', 'Toyota', 'дана', 6800, 12, 5],
  ['FLT-AIR-HK', 'Ауа сүзгісі Elantra/Cerato', 'Hyundai/Kia', 'Сүзгілер', 'Hyundai, Kia', 'дана', 5200, 3, 5],
  ['FLT-CAB-01', 'Салон сүзгісі көмірлі', 'Bosch', 'Сүзгілер', 'Барлық маркалар', 'дана', 4500, 22, 8],
  ['BRK-PAD-TY-F', 'Алдыңғы тежегіш колодкалары Toyota', 'Brembo', 'Тежегіш жүйесі', 'Toyota, Lexus', 'жинақ', 24000, 10, 4],
  ['BRK-PAD-HK-F', 'Алдыңғы тежегіш колодкалары Hyundai/Kia', 'Sangsin', 'Тежегіш жүйесі', 'Hyundai, Kia', 'жинақ', 16500, 14, 4],
  ['BRK-PAD-UN-R', 'Артқы тежегіш колодкалары', 'TRW', 'Тежегіш жүйесі', 'Toyota, Hyundai, Kia, Nissan', 'жинақ', 14000, 8, 4],
  ['BRK-DSC-TY-F', 'Алдыңғы тежегіш дискі Camry', 'Brembo', 'Тежегіш жүйесі', 'Toyota', 'дана', 32000, 6, 2],
  ['BRK-DSC-HK-F', 'Алдыңғы тежегіш дискі Tucson', 'Hyundai/Kia', 'Тежегіш жүйесі', 'Hyundai, Kia', 'дана', 27000, 1, 2],
  ['BRK-FLD-DOT4', 'Тежегіш сұйықтығы DOT-4, 1 л', 'Bosch', 'Тежегіш жүйесі', 'Барлық маркалар', 'дана', 4800, 16, 5],
  ['SPK-NGK-IR', 'Оталдыру шамы иридий', 'NGK', 'Оталдыру', 'Барлық маркалар', 'дана', 7500, 40, 12],
  ['SPK-DNS-PT', 'Оталдыру шамы платина', 'Denso', 'Оталдыру', 'Toyota, Lexus, Nissan', 'дана', 6200, 8, 12],
  ['SUS-SHK-TY-F', 'Алдыңғы амортизатор Camry', 'KYB', 'Жүріс бөлігі', 'Toyota', 'дана', 38000, 6, 2],
  ['SUS-SHK-HK-F', 'Алдыңғы амортизатор Elantra', 'KYB', 'Жүріс бөлігі', 'Hyundai, Kia', 'дана', 29000, 4, 2],
  ['SUS-LNK-01', 'Тұрақтандырғыш тартқышы (стойка)', 'CTR', 'Жүріс бөлігі', 'Toyota, Hyundai, Kia', 'дана', 6500, 20, 6],
  ['SUS-BAL-01', 'Шаровая опора', 'CTR', 'Жүріс бөлігі', 'Toyota, Lexus', 'дана', 11000, 2, 4],
  ['ENG-BLT-TY', 'ГРМ белдігі жинағы', 'Gates', 'Қозғалтқыш', 'Toyota, Hyundai', 'жинақ', 68000, 3, 1],
  ['ENG-PMP-01', 'Су помпасы', 'Aisin', 'Қозғалтқыш', 'Toyota, Lexus', 'дана', 42000, 2, 1],
  ['ENG-ATF-G12', 'Антифриз G12, 5 л', 'Felix', 'Қозғалтқыш', 'Барлық маркалар', 'дана', 9800, 15, 5],
  ['ENG-TRM-01', 'Термостат', 'Gates', 'Қозғалтқыш', 'Hyundai, Kia', 'дана', 12500, 5, 2],
  ['ELC-BAT-60', 'Аккумулятор 60 Ah', 'Varta', 'Электрика', 'Барлық маркалар', 'дана', 48000, 5, 2],
  ['ELC-BAT-75', 'Аккумулятор 75 Ah', 'Bosch', 'Электрика', 'Барлық маркалар', 'дана', 62000, 3, 2],
  ['ELC-LMP-H7', 'Фара шамы H7', 'Philips', 'Электрика', 'Барлық маркалар', 'дана', 3500, 30, 10],
  ['AC-FRN-R134', 'Фреон R134a, 1 кг', 'Daikin', 'Кондиционер', 'Барлық маркалар', 'кг', 12000, 10, 3],
  ['AC-FLT-01', 'Кондиционер кептіргіші', 'Denso', 'Кондиционер', 'Toyota, Lexus', 'дана', 15500, 0, 2],
  ['WIP-BLD-60', 'Әйнек тазалағыш щеткасы 60 см', 'Bosch', 'Аксессуарлар', 'Барлық маркалар', 'дана', 5500, 25, 6],
] as const;

/** Қызмет → қажетті бөлшектер (артикулдар) */
const SERVICE_PARTS: Record<string, string[]> = {
  'Қозғалтқыш майын ауыстыру': ['OIL-5W30-4L', 'FLT-OIL-TY'],
  'Ауа сүзгісін ауыстыру': ['FLT-AIR-CM'],
  'Салон сүзгісін ауыстыру': ['FLT-CAB-01'],
  'Оталдыру шамдарын ауыстыру': ['SPK-NGK-IR'],
  'Тежегіш колодкаларын ауыстыру (1 ось)': ['BRK-PAD-TY-F'],
  'Тежегіш сұйықтығын ауыстыру': ['BRK-FLD-DOT4'],
  'Амортизаторды ауыстыру (1 дана)': ['SUS-SHK-TY-F'],
  'Салқындату жүйесін жуу': ['ENG-ATF-G12'],
  'Аккумуляторды тексеру және ауыстыру': ['ELC-BAT-60'],
  'Кондиционерге фреон толтыру': ['AC-FRN-R134'],
};

/** Қызмет → қай маман орындайды */
const SERVICE_SPECIALTY: Record<string, string> = {
  'Компьютерлік диагностика': 'DIAGNOSTICS',
  'Жүріс бөлігінің диагностикасы': 'CHASSIS',
  'Сатып алар алдындағы толық тексеру': 'DIAGNOSTICS',
  'Қозғалтқыш майын ауыстыру': 'MAINTENANCE',
  'Ауа сүзгісін ауыстыру': 'MAINTENANCE',
  'Салон сүзгісін ауыстыру': 'MAINTENANCE',
  'Оталдыру шамдарын ауыстыру': 'ENGINE',
  'Тежегіш колодкаларын ауыстыру (1 ось)': 'CHASSIS',
  'Тежегіш дискілерін ауыстыру (1 ось)': 'CHASSIS',
  'Тежегіш сұйықтығын ауыстыру': 'CHASSIS',
  'Амортизаторды ауыстыру (1 дана)': 'CHASSIS',
  'Развал-схождение (теңестіру)': 'TIRES',
  'Дөңгелектерді ауыстыру және теңгеру': 'TIRES',
  'Белдікті (ремень ГРМ) ауыстыру': 'ENGINE',
  'Салқындату жүйесін жуу': 'ENGINE',
  'Аккумуляторды тексеру және ауыстыру': 'ELECTRIC',
  'Кондиционерге фреон толтыру': 'AC',
};

/** Модель → кузов түрі */
const BODY: Record<string, 'SEDAN' | 'HATCHBACK' | 'CROSSOVER' | 'SUV' | 'MINIVAN' | 'PICKUP'> = {
  Camry: 'SEDAN', Corolla: 'SEDAN', RAV4: 'CROSSOVER', 'Land Cruiser Prado': 'SUV', Highlander: 'SUV',
  Elantra: 'SEDAN', Tucson: 'CROSSOVER', Sonata: 'SEDAN', Accent: 'SEDAN', 'Santa Fe': 'CROSSOVER',
  Rio: 'SEDAN', Sportage: 'CROSSOVER', K5: 'SEDAN', Cerato: 'SEDAN',
  'RX 350': 'CROSSOVER', 'LX 570': 'SUV', 'ES 250': 'SEDAN',
  Cobalt: 'SEDAN', Nexia: 'SEDAN', Tracker: 'CROSSOVER', Malibu: 'SEDAN',
  Polo: 'SEDAN', Tiguan: 'CROSSOVER', Passat: 'SEDAN',
  Qashqai: 'CROSSOVER', 'X-Trail': 'CROSSOVER', Almera: 'SEDAN',
  'E 200': 'SEDAN', 'C 180': 'SEDAN', 'GLE 350': 'SUV',
  '520i': 'SEDAN', X5: 'SUV', '320i': 'SEDAN',
  Jolion: 'CROSSOVER', H6: 'CROSSOVER', Dargo: 'SUV',
  Vesta: 'SEDAN', Granta: 'SEDAN', 'Niva Travel': 'SUV',
  'Hilux': 'PICKUP', 'Starex': 'MINIVAN', 'Getz': 'HATCHBACK',
};

/** Қысқа жұмыстар (≤ 1 сағат) — толық күндерді толтыру үшін */
const SHORT = [
  ['Компьютерлік диагностика'],
  ['Кондиционерге фреон толтыру'],
  ['Развал-схождение (теңестіру)'],
  ['Дөңгелектерді ауыстыру және теңгеру'],
  ['Аккумуляторды тексеру және ауыстыру'],
  ['Қозғалтқыш майын ауыстыру', 'Ауа сүзгісін ауыстыру'],
];

const REVIEWS: [number, string][] = [
  [5, 'Жылдам әрі сапалы жасады, смета алдын ала келісілді. Рахмет!'],
  [5, 'Онлайн бақылау өте ыңғайлы — қай кезеңде екенін көріп отырдым.'],
  [4, 'Жақсы жөндеді, бірақ сәл кешікті.'],
  [5, 'Механик ескі бөлшектерді көрсетті, бәрі ашық. Ұсынамын.'],
  [5, 'Отличный сервис, записался онлайн за минуту.'],
  [4, 'Бағасы орташа, сапасы жақсы.'],
  [3, 'Күтуге тура келді, бірақ нәтижеге ризамын.'],
  [5, 'Тежегіш колодкаларын тез ауыстырды. Кәсіби команда!'],
];

const BUNDLES = [
  ['Компьютерлік диагностика'],
  ['Қозғалтқыш майын ауыстыру', 'Ауа сүзгісін ауыстыру', 'Салон сүзгісін ауыстыру'],
  ['Жүріс бөлігінің диагностикасы', 'Тежегіш колодкаларын ауыстыру (1 ось)'],
  ['Компьютерлік диагностика', 'Оталдыру шамдарын ауыстыру'],
  ['Кондиционерге фреон толтыру'],
  ['Развал-схождение (теңестіру)'],
  ['Дөңгелектерді ауыстыру және теңгеру'],
  ['Жүріс бөлігінің диагностикасы', 'Амортизаторды ауыстыру (1 дана)', 'Развал-схождение (теңестіру)'],
  ['Аккумуляторды тексеру және ауыстыру'],
  ['Салқындату жүйесін жуу'],
  ['Тежегіш сұйықтығын ауыстыру', 'Тежегіш колодкаларын ауыстыру (1 ось)'],
];

/* ============================ Негізгі ============================ */

async function main() {
  const force = process.argv.includes('--force');
  const existing = await prisma.user.count();
  if (existing && !force) {
    console.log(`Базада деректер бар (${existing} пайдаланушы) — seed өткізілді. Қайта толтыру: npm run seed -- --force`);
    return;
  }
  if (force) {
    console.log('Ескі деректер өшірілуде...');
    await prisma.$executeRawUnsafe(
      'TRUNCATE "reviews","client_notes","stock_movements","invoices","status_logs","work_order_parts","work_order_services","work_orders","cars","spare_parts","services","users" RESTART IDENTITY CASCADE',
    );
  }

  const passwordHash = await bcrypt.hash('password123', 10);
  const mkUser = (fullName: string, email: string, role: 'ADMIN' | 'RECEIVER' | 'MECHANIC' | 'CLIENT', phone: string, createdAt?: Date) =>
    prisma.user.create({ data: { fullName, email, role, phone, passwordHash, createdAt } });

  /* ---------- Қызметкерлер ---------- */
  const admin = await mkUser('Райымбек Бердібек', 'admin@sto.kz', 'ADMIN', '+7 701 000 00 01');
  const receiver = await mkUser('Ержан Сапаров', 'receiver@sto.kz', 'RECEIVER', '+7 701 000 00 02');
  const receiver2 = await mkUser('Гүлназ Әбенова', 'receiver2@sto.kz', 'RECEIVER', '+7 701 000 00 03');
  // 8 механик: әрқайсысының өз мамандығы және жұмыс күндері (5/2 кесте, СТО Дс–Сб жұмыс істейді)
  const MECHANICS: [string, string, string[], number[]][] = [
    ['Дәурен Ахметов', 'mechanic@sto.kz', ['CHASSIS'], [1, 2, 3, 4, 5]],
    ['Асқар Жақыпов', 'mechanic2@sto.kz', ['SUV', 'CHASSIS', 'ENGINE'], [2, 3, 4, 5, 6]],
    ['Виктор Ли', 'mechanic3@sto.kz', ['ELECTRIC', 'DIAGNOSTICS'], [1, 2, 3, 5, 6]],
    ['Ринат Омаров', 'mechanic4@sto.kz', ['ENGINE'], [1, 2, 4, 5, 6]],
    ['Самат Исаев', 'mechanic5@sto.kz', ['MAINTENANCE'], [1, 3, 4, 5, 6]],
    ['Тимур Кәрімов', 'mechanic6@sto.kz', ['AC', 'ELECTRIC'], [1, 2, 3, 4, 6]],
    ['Арман Бекжанов', 'mechanic7@sto.kz', ['TIRES'], [2, 3, 4, 5, 6]],
    ['Ерлан Төлеуов', 'mechanic8@sto.kz', ['DIAGNOSTICS', 'MAINTENANCE'], [1, 2, 3, 4, 6]],
  ];
  const mechanics: { id: number; fullName: string; specialties: string[]; workDays: number[] }[] = [];
  for (const [i, [name, email, specialties, workDays]] of MECHANICS.entries()) {
    const m = await mkUser(name, email, 'MECHANIC', `+7 702 100 10 0${i + 1}`);
    mechanics.push(await prisma.user.update({ where: { id: m.id }, data: { specialties, workDays } }));
  }
  const receivers = [receiver, receiver2];

  /* ---------- Қызметтер мен бөлшектер ---------- */
  const services = [];
  for (const [category, name, description, price, durationMin] of SERVICES) {
    services.push(await prisma.service.create({ data: { category, name, description: description || null, price, durationMin, specialty: SERVICE_SPECIALTY[name] ?? 'GENERAL' } }));
  }
  const svcByName = new Map(services.map((s) => [s.name, s]));

  const parts = [];
  for (const [sku, name, brand, category, carBrands, unit, price, stockQty, minQty] of PARTS) {
    // Сатылғандарды ескеріп, бастапқы қалдықты үлкейтеміз (кейін есептен шығарылады)
    parts.push(await prisma.sparePart.create({ data: { sku, name, brand, category, carBrands, unit, price, stockQty: stockQty + 200, minQty } }));
  }
  const partBySku = new Map(parts.map((p) => [p.sku, p]));
  const seedStart = new Date(Date.now() - 170 * 24 * H);
  await prisma.stockMovement.createMany({
    data: parts.map((p) => ({ sparePartId: p.id, type: 'IN' as const, quantity: p.stockQty, comment: 'Бастапқы қалдық (жеткізуші)', userId: admin.id, createdAt: seedStart })),
  });

  /* ---------- Клиенттер және көліктер ---------- */
  const usedPlates = new Set<string>();
  const plate = () => {
    for (;;) {
      const p = `${int(100, 999)}${pick([...LETTERS])}${pick([...LETTERS])}${pick([...LETTERS])}${pick(REGIONS)}`;
      if (!usedPlates.has(p)) {
        usedPlates.add(p);
        return p;
      }
    }
  };
  const vin = () => Array.from({ length: 17 }, () => pick([...'ABCDEFGHJKLMNPRSTUVWXYZ0123456789'])).join('');
  const mkCar = (ownerId: number, brand?: string, model?: string) => {
    const [b, models] = brand ? [brand, [model!]] : pick(CARS);
    const md = model ?? pick(models);
    return prisma.car.create({
      data: { ownerId, brand: b, model: md, bodyType: BODY[md] ?? 'SEDAN', year: int(2008, 2024), plateNumber: plate(), vin: rnd() > 0.3 ? vin() : null, mileage: int(15, 260) * 1000 },
    });
  };

  // Демо клиент — 3 көлік
  const demo = await mkUser('Айгерім Нұрланқызы', 'client@sto.kz', 'CLIENT', '+7 705 555 12 34', new Date(Date.now() - 150 * 24 * H));
  const demoCars = [
    await prisma.car.create({ data: { ownerId: demo.id, brand: 'Toyota', model: 'Camry', bodyType: 'SEDAN', year: 2019, plateNumber: '777AAA02', vin: 'JTNB11HK103456789', mileage: 98000 } }),
    await prisma.car.create({ data: { ownerId: demo.id, brand: 'Hyundai', model: 'Tucson', bodyType: 'CROSSOVER', year: 2021, plateNumber: '345KZT02', mileage: 54000 } }),
    await prisma.car.create({ data: { ownerId: demo.id, brand: 'Kia', model: 'Rio', bodyType: 'SEDAN', year: 2017, plateNumber: '128BOS02', mileage: 143000 } }),
    await prisma.car.create({ data: { ownerId: demo.id, brand: 'Lexus', model: 'RX 350', bodyType: 'CROSSOVER', year: 2020, plateNumber: '050LEX02', mileage: 61000 } }),
  ];

  const clients = [demo];
  const cars = [...demoCars];
  const namedClients = [
    ['Нұрлан Сейітов', 'client2@sto.kz'],
    ['Дана Омарова', 'client3@sto.kz'],
    ['Тимур Ким', 'client4@sto.kz'],
    ['Мадина Қасымова', 'client5@sto.kz'],
    ['Арман Жұмабаев', 'client6@sto.kz'],
  ];
  for (const [name, email] of namedClients) {
    const c = await mkUser(name, email, 'CLIENT', `+7 7${int(0, 7)}${int(0, 9)} ${int(100, 999)} ${int(10, 99)} ${int(10, 99)}`, new Date(Date.now() - int(30, 160) * 24 * H));
    clients.push(c);
    cars.push(await mkCar(c.id));
    if (rnd() > 0.5) cars.push(await mkCar(c.id));
  }
  for (let i = 0; i < 220; i++) {
    const female = rnd() > 0.65;
    const last = pick(LAST);
    const name = `${pick(female ? FIRST_F : FIRST_M)} ${female && !/^(Ким|Ли)$/.test(last) ? last + 'а' : last}`;
    const c = await mkUser(name, `user${i + 7}@mail.kz`, 'CLIENT', `+7 7${int(0, 7)}${int(0, 9)} ${int(100, 999)} ${int(10, 99)} ${int(10, 99)}`, new Date(Date.now() - int(5, 165) * 24 * H));
    clients.push(c);
    cars.push(await mkCar(c.id));
    if (rnd() > 0.8) cars.push(await mkCar(c.id));
  }
  const otherCars = cars.filter((c) => c.ownerId !== demo.id);

  /* ---------- Нарядтар ---------- */
  const codes = new Set<string>();
  const code = () => {
    for (;;) {
      const c = `AC-${Array.from({ length: 6 }, () => pick([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join('')}`;
      if (!codes.has(c)) return codes.add(c), c;
    }
  };
  const stock = new Map(parts.map((p) => [p.id, p.stockQty]));

  interface Plan {
    car: (typeof cars)[number];
    at: Date;
    status: OrderStatus;
    bundle?: string[];
    doneCount?: number;
    complaint?: string;
    mechanicIdx?: number;
    approval?: 'PENDING' | 'APPROVED' | 'REJECTED';
    review?: boolean;
  }

  /** Мамандығы мен көлік түріне сәйкес, сол күні жұмыс істейтін механикті таңдау */
  function chooseMechanic(need: string[], body: string | null, at: Date) {
    const wd = new Date(`${localDate(at)}T00:00:00Z`).getUTCDay();
    const heavy = body === 'SUV' || body === 'PICKUP';
    const scored = mechanics
      .filter((m) => m.workDays.includes(wd))
      .map((m) => ({
        m,
        s: need.filter((x) => m.specialties.includes(x)).length * 10
          + (m.specialties.includes('SUV') ? (heavy ? 15 : -5) : heavy ? -6 : 0)
          - (jobs.get(m.id) ?? 0) * 0.4 + rnd() * 6,
      }))
      .sort((a, b) => b.s - a.s);
    const best = (scored[0] ?? { m: mechanics[0] }).m;
    jobs.set(best.id, (jobs.get(best.id) ?? 0) + 1);
    return best;
  }
  const jobs = new Map<number, number>();
  let nextBay = 1;

  async function createOrder(p: Plan) {
    const bundle = (p.bundle ?? pick(BUNDLES)).map((n) => svcByName.get(n)!);
    const status = p.status;
    const reached = (s: OrderStatus) => {
      const flow: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED'];
      return status !== 'CANCELLED' && flow.indexOf(status) >= flow.indexOf(s);
    };
    const rec = pick(receivers);
    const at = p.at;
    const mech = chooseMechanic(bundle.map((x) => x.specialty), p.car.bodyType, at);
    const booked = new Date(at.getTime() - int(1, 10) * 24 * H - int(1, 8) * H);
    const t = (h: number) => new Date(at.getTime() + h * H);

    const withServices = reached('DIAGNOSING') || status === 'BOOKED' || (status === 'CANCELLED' && rnd() > 0.5);
    const svcItems = withServices ? bundle : [];
    const partItems = reached('DIAGNOSING')
      ? bundle.flatMap((s) => (SERVICE_PARTS[s.name] ?? []).map((sku) => partBySku.get(sku)!))
      : [];
    // Марка бойынша май сүзгісін ауыстыру
    const fixedParts = partItems.map((pt) =>
      pt.sku === 'FLT-OIL-TY' && /Hyundai|Kia/.test(p.car.brand) ? partBySku.get('FLT-OIL-HK')! :
      pt.sku === 'BRK-PAD-TY-F' && /Hyundai|Kia/.test(p.car.brand) ? partBySku.get('BRK-PAD-HK-F')! :
      pt.sku === 'SUS-SHK-TY-F' && /Hyundai|Kia/.test(p.car.brand) ? partBySku.get('SUS-SHK-HK-F')! : pt);

    const done = p.doneCount ?? (reached('COMPLETED') ? svcItems.length : 0);
    const writtenOff = reached('IN_PROGRESS');
    const labor = svcItems.reduce((s, x) => s + Number(x.price), 0);
    const partsSum = fixedParts.reduce((s, x) => s + Number(x.price) * (x.unit === 'л' ? 4 : 1), 0);

    const logs: { status: OrderStatus; comment: string; changedById: number; createdAt: Date }[] = [
      { status: 'BOOKED', comment: svcItems.length ? `Онлайн жазылу. Таңдалған қызметтер: ${svcItems.map((s) => s.name).join(', ')}` : 'Онлайн жазылу (диагностика)', changedById: p.car.ownerId, createdAt: booked },
    ];
    if (reached('DIAGNOSING')) logs.push({ status: 'DIAGNOSING', comment: `Көлік қабылданды: ${['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'].includes(status) ? nextBay : int(1, 6)}-бокс, механик ${mech.fullName}. Диагностика басталды`, changedById: rec.id, createdAt: t(0.2) });
    if (reached('ESTIMATED')) logs.push({ status: 'ESTIMATED', comment: `Смета дайын: ${(labor + partsSum).toLocaleString('ru-RU')} ₸`, changedById: rec.id, createdAt: t(0.8) });
    if (reached('IN_PROGRESS') || p.approval === 'APPROVED') logs.push({ status: 'ESTIMATED', comment: `Клиент сметаны мақұлдады (${(labor + partsSum).toLocaleString('ru-RU')} ₸)`, changedById: p.car.ownerId, createdAt: t(0.9) });
    if (reached('IN_PROGRESS')) logs.push({ status: 'IN_PROGRESS', comment: 'Жөндеу басталды, бөлшектер қоймадан есептен шығарылды', changedById: rec.id, createdAt: t(1) });
    if (reached('IN_PROGRESS') && rnd() > 0.5) logs.push({ status: 'IN_PROGRESS', comment: pick(COMMENTS), changedById: mech.id, createdAt: t(1.6) });
    if (reached('COMPLETED')) logs.push({ status: 'COMPLETED', comment: 'Жөндеу аяқталды. Көлікті алып кетуге болады', changedById: mech.id, createdAt: t(2.5) });
    const paidAt = t(int(3, 26));
    if (reached('CLOSED')) logs.push({ status: 'CLOSED', comment: 'Шот төленді. Рахмет!', changedById: rec.id, createdAt: paidAt });
    if (status === 'CANCELLED') {
      logs.push({ status: 'CANCELLED', comment: pick(['Клиент жазылуды болдырмады', 'Жоспар өзгерді', 'Басқа уақытқа ауыстырамын']), changedById: p.car.ownerId, createdAt: new Date(booked.getTime() + 12 * H) });
    }

    const order = await prisma.workOrder.create({
      data: {
        trackingCode: code(),
        carId: p.car.id,
        clientId: p.car.ownerId,
        receiverId: reached('DIAGNOSING') ? rec.id : null,
        mechanicId: reached('DIAGNOSING') ? mech.id : null,
        bay: ['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'].includes(status) ? nextBay++ : null,
        status,
        complaint: p.complaint ?? pick(COMPLAINTS),
        diagnosis: reached('ESTIMATED') ? `Тексеру нәтижесі: ${bundle.map((s) => s.name.toLowerCase()).join(', ')} қажет.` : null,
        scheduledAt: at,
        slots: slotsFor(bundle.reduce((m, x) => m + x.durationMin, 0)),
        approval: reached('IN_PROGRESS') ? 'APPROVED' : status === 'ESTIMATED' ? (p.approval ?? 'PENDING') : null,
        approvedAt: reached('IN_PROGRESS') ? t(0.9) : status === 'ESTIMATED' && p.approval === 'APPROVED' ? t(0.9) : null,
        startedAt: reached('IN_PROGRESS') ? t(1) : null,
        completedAt: reached('COMPLETED') ? t(2.5) : null,
        cancelledAt: status === 'CANCELLED' ? logs[logs.length - 1].createdAt : null,
        cancelReason: status === 'CANCELLED' ? logs[logs.length - 1].comment : null,
        laborTotal: labor,
        partsTotal: partsSum,
        total: labor + partsSum,
        createdAt: booked,
        services: {
          create: svcItems.map((s, i) => ({ serviceId: s.id, price: s.price, quantity: 1, isDone: i < done, doneAt: i < done ? t(1.2 + i * 0.4) : null })),
        },
        parts: {
          create: fixedParts.map((pt) => ({ sparePartId: pt.id, price: pt.price, quantity: pt.unit === 'л' ? 4 : 1, writtenOff, writtenOffAt: writtenOff ? t(1) : null })),
        },
        statusLogs: { create: logs },
      },
    });
    if (status === 'CLOSED' && (p.review ?? rnd() < 0.35)) {
      const [rating, text] = pick(REVIEWS);
      await prisma.review.create({ data: { workOrderId: order.id, clientId: p.car.ownerId, rating, text, createdAt: new Date(paidAt.getTime() + int(1, 30) * H) } });
    }
    if (writtenOff) {
      for (const pt of fixedParts) {
        const q = pt.unit === 'л' ? 4 : 1;
        stock.set(pt.id, stock.get(pt.id)! - q);
        await prisma.stockMovement.create({ data: { sparePartId: pt.id, type: 'OUT', quantity: q, workOrderId: order.id, userId: rec.id, comment: `Наряд #${order.id}`, createdAt: t(1) } });
      }
    }
    if (reached('COMPLETED') && (status === 'CLOSED' || rnd() > 0.4)) {
      await prisma.invoice.create({
        data: {
          number: `INV-${at.getFullYear()}-${String(order.id).padStart(5, '0')}`,
          workOrderId: order.id,
          laborTotal: labor,
          partsTotal: partsSum,
          total: labor + partsSum,
          issuedAt: t(2.6),
          status: status === 'CLOSED' ? 'PAID' : 'UNPAID',
          paymentMethod: status === 'CLOSED' ? pick<PaymentMethod>(['CASH', 'CARD', 'CARD', 'TRANSFER']) : null,
          paidAt: status === 'CLOSED' ? paidAt : null,
        },
      });
    }
    return order;
  }

  const today = localDate(new Date());
  const now = Date.now();
  const workDays = (from: number, to: number) => {
    const res: string[] = [];
    for (let i = from; i <= to; i++) {
      const d = addDays(today, i);
      if (!isClosedDay(d)) res.push(d);
    }
    return res;
  };

  /* Өткен нарядтар: соңғы ~5 ай (статистика үшін) */
  for (const date of workDays(-150, -2)) {
    const n = int(0, 3);
    for (let k = 0; k < n; k++) {
      const at = slotStart(date, pick(SLOT_HOURS));
      await createOrder({ car: pick(otherCars), at, status: rnd() > 0.1 ? 'CLOSED' : 'CANCELLED' });
    }
  }
  // Демо клиенттің тарихы
  await createOrder({ car: demoCars[0], at: slotStart(workDays(-120, -110)[0], 10), status: 'CLOSED', bundle: BUNDLES[1], review: false });
  await createOrder({ car: demoCars[1], at: slotStart(workDays(-60, -50)[0], 14), status: 'CLOSED', bundle: BUNDLES[4], review: true });
  await createOrder({ car: demoCars[2], at: slotStart(workDays(-25, -20)[0], 11), status: 'CANCELLED' });

  /* Ағымдағы жұмыстар (кеше/бүгін) */
  const yday = workDays(-3, -1).pop()!;
  const todayOpen = !isClosedDay(today);
  const curDay = todayOpen ? today : yday;
  // Демо клиент: Camry жөндеуде — онлайн бақылауды көрсету үшін
  const demoActive = await createOrder({
    car: demoCars[0],
    at: slotStart(curDay, 9),
    status: 'IN_PROGRESS',
    bundle: ['Жүріс бөлігінің диагностикасы', 'Тежегіш колодкаларын ауыстыру (1 ось)', 'Тежегіш сұйықтығын ауыстыру'],
    doneCount: 1,
    complaint: 'Тежегенде сықырлайды, педаль жұмсақ',
  });
  // Демо клиент: Kia Rio — смета дайын, клиенттің келісімін күтуде
  await createOrder({
    car: demoCars[2],
    at: slotStart(curDay, 11),
    status: 'ESTIMATED',
    approval: 'PENDING',
    bundle: ['Компьютерлік диагностика', 'Оталдыру шамдарын ауыстыру'],
    complaint: 'Қозғалтқыш тұрақсыз жұмыс істейді, дірілдейді',
  });
  // Жол талғамайтын көлік — Асқарға (SUV маманы) барады
  const suvCar = otherCars.find((c) => c.bodyType === 'SUV')!;
  await createOrder({ car: otherCars[0], at: slotStart(curDay, 9), status: 'DIAGNOSING', bundle: ['Компьютерлік диагностика'] });
  await createOrder({ car: suvCar, at: slotStart(curDay, 10), status: 'IN_PROGRESS', doneCount: 1, bundle: BUNDLES[7] });
  await createOrder({ car: otherCars[3], at: slotStart(yday, 15), status: 'COMPLETED' });
  await createOrder({ car: otherCars[4], at: slotStart(yday, 12), status: 'COMPLETED' });
  // Бүгін әлі келмегендер (болашақ слоттарға)
  const busy = new Set([demoCars[0].id, demoCars[2].id, suvCar.id, ...otherCars.slice(0, 5).map((c) => c.id)]);
  // Болашақ слоттардың жүктемесі (ұзақ жұмыстар бірнеше сағат алады)
  const occ = new Map<number, number>();
  const fits = (at: Date, bundle: string[]) => {
    const need = slotsFor(bundle.reduce((m, n) => m + svcByName.get(n)!.durationMin, 0));
    const h0 = new Date(at.getTime() + SCHEDULE.tzOffsetMs).getUTCHours();
    if (h0 + need > SCHEDULE.closeHour) return false;
    for (let k = 0; k < need; k++) if ((occ.get(at.getTime() + k * H) ?? 0) >= SCHEDULE.bays) return false;
    for (let k = 0; k < need; k++) occ.set(at.getTime() + k * H, (occ.get(at.getTime() + k * H) ?? 0) + 1);
    return true;
  };
  const book = async (at: Date, shortOnly: boolean) => {
    const bundle = shortOnly || rnd() < 0.75 ? pick(SHORT) : pick(BUNDLES);
    if (!fits(at, bundle)) return;
    await createOrder({ car: nextCar(), at, status: 'BOOKED', bundle });
  };

  /* Болашақ жазылулар: кейбір күндер толығымен бос емес */
  const future = workDays(1, 21);
  const fullDays = new Set([future[1], future[6]]);
  let carIdx = 5;
  const nextCar = () => {
    while (busy.has(otherCars[carIdx % otherCars.length].id)) carIdx++;
    const c = otherCars[carIdx % otherCars.length];
    busy.add(c.id);
    carIdx++;
    return c;
  };
  if (todayOpen) {
    for (const h of SLOT_HOURS) {
      if (slotStart(today, h).getTime() <= now) continue;
      const n = int(1, SCHEDULE.bays);
      for (let k = 0; k < n; k++) await book(slotStart(today, h), false);
    }
  }
  for (const date of future) {
    for (const h of SLOT_HOURS) {
      let n: number;
      if (fullDays.has(date)) n = SCHEDULE.bays; // толық — бос орын жоқ
      else if (date === future[0]) n = h >= 14 ? SCHEDULE.bays : int(1, 2); // ертең: түстен кейін бос емес
      else if (date <= future[12]) n = rnd() < 0.45 ? 1 : rnd() < 0.25 ? 2 : 0;
      else n = rnd() > 0.7 ? 1 : 0;
      for (let k = 0; k < n; k++) {
        if (busy.size >= otherCars.length) break;
        await book(slotStart(date, h), fullDays.has(date) || (date === future[0] && h >= 14));
      }
    }
  }
  // Демо клиент: Tucson-ға болашақ жазылу (болдырмауды көрсету үшін)
  const demoAt = SLOT_HOURS.map((h) => slotStart(future[3], h)).find((at) => fits(at, ['Қозғалтқыш майын ауыстыру', 'Салон сүзгісін ауыстыру']))!;
  const demoBooking = await createOrder({
    car: demoCars[1],
    at: demoAt,
    status: 'BOOKED',
    bundle: ['Қозғалтқыш майын ауыстыру', 'Салон сүзгісін ауыстыру'],
    complaint: 'Кезекті техникалық қызмет көрсету (ТО)',
  });
  // Бірнеше болдырылмаған болашақ жазылу
  for (let i = 0; i < 5; i++) await createOrder({ car: pick(otherCars), at: slotStart(pick(future), pick(SLOT_HOURS)), status: 'CANCELLED' });

  /* Қойма қалдығын нақты мәнге келтіру: бастапқы кіріс = қазіргі қалдық + шығыс */
  for (const [sku, , , , , , , target] of PARTS) {
    const p = partBySku.get(sku)!;
    const out = p.stockQty - stock.get(p.id)!;
    await prisma.sparePart.update({ where: { id: p.id }, data: { stockQty: target } });
    const first = await prisma.stockMovement.findFirstOrThrow({ where: { sparePartId: p.id, type: 'IN' } });
    await prisma.stockMovement.update({ where: { id: first.id }, data: { quantity: target + out } });
  }

  /* CRM жазбалары */
  await prisma.clientNote.createMany({
    data: [
      { clientId: demo.id, authorId: receiver.id, text: 'Тұрақты клиент. WhatsApp арқылы хабарласқанды жөн көреді.', createdAt: new Date(now - 100 * 24 * H) },
      { clientId: demo.id, authorId: admin.id, text: 'Келесі ТО-да 5% жеңілдік беру уәде етілді.', createdAt: new Date(now - 40 * 24 * H) },
      { clientId: clients[1].id, authorId: receiver2.id, text: 'Түпнұсқа бөлшектерді ғана қалайды.', createdAt: new Date(now - 20 * 24 * H) },
      { clientId: clients[2].id, authorId: receiver.id, text: 'Көлікті кешкі 18:00-ден кейін алып кетеді.', createdAt: new Date(now - 10 * 24 * H) },
    ],
  });

  const counts = {
    users: await prisma.user.count(),
    clients: await prisma.user.count({ where: { role: 'CLIENT' } }),
    cars: await prisma.car.count(),
    orders: await prisma.workOrder.count(),
    booked: await prisma.workOrder.count({ where: { status: 'BOOKED' } }),
    invoices: await prisma.invoice.count(),
  };
  console.log('✔ Seed аяқталды:', counts);
  console.log('  Толық бос емес күндер:', [...fullDays].join(', '));
  console.log(`  Демо: client@sto.kz — бақылау коды ${demoActive.trackingCode} (нөмір 777AAA02), жазылу #${demoBooking.id}`);
  console.log('  Аккаунттар: admin@sto.kz, receiver@sto.kz, mechanic@sto.kz, client@sto.kz — құпиясөз password123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

// Prisma enum типі үшін (TS unused import ескертуін болдырмау)
export type _Unused = Prisma.WorkOrderWhereInput;
