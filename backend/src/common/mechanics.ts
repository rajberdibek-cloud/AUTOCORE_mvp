/**
 * Механиктердің мамандықтары және нарядқа ең қолайлы механикті таңдау.
 */
export const SPECIALTIES = ['ENGINE', 'CHASSIS', 'ELECTRIC', 'DIAGNOSTICS', 'AC', 'MAINTENANCE', 'TIRES', 'SUV'] as const;
export type Specialty = (typeof SPECIALTIES)[number];

export const SPECIALTY_KK: Record<string, string> = {
  ENGINE: 'Қозғалтқыш',
  CHASSIS: 'Жүріс бөлігі және тежегіш',
  ELECTRIC: 'Электрика',
  DIAGNOSTICS: 'Диагностика',
  AC: 'Кондиционер',
  MAINTENANCE: 'Техникалық қызмет (ТО)',
  TIRES: 'Шиномонтаж және развал',
  SUV: 'Жол талғамайтын көліктер',
  GENERAL: 'Жалпы',
};

/** Бокс алып тұратын статустар (дайын көлік тұраққа шығарылады — бокс босайды) */
export const BAY_STATUSES = ['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'] as const;

/** Үлкен көліктер (ауыр көтергіш керек) */
export const HEAVY_BODIES = ['SUV', 'PICKUP'];

export interface MechanicScore {
  id: number;
  fullName: string;
  specialties: string[];
  worksToday: boolean;
  load: number; // қазір жұмыстағы нарядтар
  matched: string[]; // сәйкес келген мамандықтар
  score: number;
  reasons: string[];
  recommended?: boolean;
}

export function scoreMechanic(
  m: { id: number; fullName: string; specialties: string[]; workDays: number[] },
  need: string[],
  heavy: boolean,
  weekday: number,
  load: number,
): MechanicScore {
  const matched = need.filter((s) => m.specialties.includes(s));
  const isSuv = m.specialties.includes('SUV');
  const worksToday = m.workDays.includes(weekday);
  let score = matched.length * 10 - load * 4;
  const reasons: string[] = [];
  if (matched.length) reasons.push(`Мамандығы сәйкес: ${matched.map((s) => SPECIALTY_KK[s]).join(', ')}`);
  else reasons.push('Мамандығы сәйкес емес');
  if (!heavy && isSuv) score -= 4; // SUV маманын үлкен көліктерге сақтаймыз
  if (heavy) {
    if (isSuv) {
      score += 15;
      reasons.push('Жол талғамайтын көлік маманы');
    } else {
      score -= 6;
      reasons.push('Үлкен көлікке арналған маман емес');
    }
  }
  if (!worksToday) {
    score -= 100;
    reasons.push('Бұл күні демалыс');
  }
  reasons.push(load ? `Қазір жұмыста: ${load}` : 'Қазір бос');
  return { id: m.id, fullName: m.fullName, specialties: m.specialties, worksToday, load, matched, score, reasons };
}
