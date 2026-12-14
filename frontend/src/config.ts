import { t } from './i18n';
/**
 * Статикалық контент (брендинг, байланыс, суреттер).
 * Статический контент сайта: замените на данные своего автосервиса.
 * Услуги, цены, запчасти и наряды берутся из Backend.
 */
export const SITE = {
  name: 'AUTOCORE',
  tagline: t("Автосервис · Диагностика · Жөндеу"),
  address: t("Астана қ., Сарыарқа даңғ., 25"),
  phone: '+7 701 111 22 33',
  email: 'info@autocore.kz',
  hours: t("Дс–Сб 09:00–18:00"),
};

/** Unsplash суреттері; желі болмаса — қараңғы градиент көрсетіледі */
const U = (id: string, w = 1600) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;

export const IMG = {
  hero1: U('photo-1503376780353-7e6692767b70', 2000),
  hero2: U('photo-1487754180451-c456f719a1fc', 2000),
  hero3: U('photo-1625047509248-ec889cbff17f', 2000),
  promo1: U('photo-1492144534655-ae79c964c9d7', 900),
  promo2: U('photo-1486262715619-67b85e0b08d3', 900),
  promo3: U('photo-1619642751034-765dfdf7c58e', 900),
  banner: U('photo-1558981806-ec527fa84c39', 2000),
  step1: U('photo-1580273916550-e323be2ae537', 900),
  step2: U('photo-1632823471565-1ecdf5c6da26', 900),
  step3: U('photo-1617531653332-bd46c24f2068', 900),
  auth: U('photo-1542362567-b07e54358753', 1400),
};

export const CAR_BRANDS = ['Toyota', 'Hyundai', 'Kia', 'Lexus', 'Chevrolet', 'Volkswagen', 'Mercedes', 'BMW', 'Nissan', 'Haval'];

/** Бокстар саны (backend: SCHEDULE.bays) */
export const SCHEDULE_BAYS = 6;
