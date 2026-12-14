/**
 * Тіл ауыстыру (қазақша / орысша).
 *
 * Негізгі тіл — қазақ: барлық мәтін кодта қазақша жазылған және t("...") ішіне оралған.
 * Орыс тілі таңдалса, аудармасы ru.ts сөздігінен алынады (кілт — қазақша мәтін).
 * {0}, {1} — өзгермелі мәндер. Тіл ауысқанда бет қайта жүктеледі.
 */
import { RU, RU_PATTERNS } from './i18n/ru';

export type Lang = 'kk' | 'ru';
const KEY = 'autocore_lang';

function readLang(): Lang {
  try {
    return localStorage.getItem(KEY) === 'ru' ? 'ru' : 'kk';
  } catch {
    return 'kk';
  }
}

export const lang: Lang = readLang();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* ignore */
  }
  window.location.reload();
}

const fill = (s: string, args: unknown[]) => s.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)] ?? ''));

/** Интерфейс мәтіні */
export function t(kk: string, ...args: unknown[]): string {
  return fill(lang === 'ru' ? RU[kk] ?? kk : kk, args);
}

/**
 * Сервер деректері (қате хабарламалары, тарих жазбалары, қызмет/бөлшек атаулары):
 * алдымен нақты сәйкестік, сосын үлгілер (регулярлы өрнектер).
 */
export function tr(text?: string | null): string {
  if (!text || lang === 'kk') return text ?? '';
  if (RU[text]) return RU[text];
  for (const [re, ru] of RU_PATTERNS) {
    const m = text.match(re);
    // Табылған бөліктердегі тізімдерді де аударамыз (мысалы, қызмет атаулары)
    if (m) return ru.replace(/\$(\d)/g, (_, i) => (m[Number(i)] ?? '').split(', ').map((x) => RU[x] ?? x).join(', '));
  }
  return text;
}

/** Күн форматы үшін локаль */
export const locale = lang === 'ru' ? 'ru-RU' : 'kk-KZ';
