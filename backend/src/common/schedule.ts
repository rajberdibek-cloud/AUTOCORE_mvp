/**
 * СТО жұмыс кестесі және жазылу слоттары.
 * Барлық уақыт Астана/Алматы уақыты бойынша (UTC+5).
 */
export const SCHEDULE = {
  tzOffset: '+05:00',
  tzOffsetMs: 5 * 60 * 60 * 1000,
  openHour: 9, // бірінші слот 09:00
  closeHour: 18, // соңғы слот 17:00 (18:00-де жабылады)
  bays: 6, // бір уақытта қабылдай алатын көлік саны (бокстар)
  closedWeekdays: [0], // 0 = жексенбі — демалыс
  maxDaysAhead: 60,
};

export const pad = (n: number) => String(n).padStart(2, '0');

/** Слот сағаттары: [9, 10, ..., 17] */
export const SLOT_HOURS = Array.from(
  { length: SCHEDULE.closeHour - SCHEDULE.openHour },
  (_, i) => SCHEDULE.openHour + i,
);

/** Date → жергілікті 'YYYY-MM-DD' */
export function localDate(d: Date): string {
  return new Date(d.getTime() + SCHEDULE.tzOffsetMs).toISOString().slice(0, 10);
}

/** Date → жергілікті сағат (0-23) және минут */
export function localTime(d: Date): { hour: number; minute: number } {
  const l = new Date(d.getTime() + SCHEDULE.tzOffsetMs);
  return { hour: l.getUTCHours(), minute: l.getUTCMinutes() };
}

/** 'YYYY-MM-DD' + сағат → UTC Date */
export function slotStart(date: string, hour: number): Date {
  return new Date(`${date}T${pad(hour)}:00:00${SCHEDULE.tzOffset}`);
}

/** Күннің басы мен соңы (UTC) */
export function dayRange(date: string): { from: Date; to: Date } {
  const from = new Date(`${date}T00:00:00${SCHEDULE.tzOffset}`);
  return { from, to: new Date(from.getTime() + 24 * 3600 * 1000) };
}

export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function isClosedDay(date: string): boolean {
  return SCHEDULE.closedWeekdays.includes(weekday(date));
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const isDateStr = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
