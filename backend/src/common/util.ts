import { Prisma } from '../generated/prisma/client';

export const D = (v: number | string | Prisma.Decimal) => new Prisma.Decimal(v);
export const num = (v: Prisma.Decimal | number | string | null | undefined) => Number(v ?? 0);

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Онлайн бақылау коды, мысалы AC-7K2M9Q */
export function trackingCode(): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return `AC-${s}`;
}

export const normPlate = (s: string) => s.replace(/\s+/g, '').toUpperCase();
