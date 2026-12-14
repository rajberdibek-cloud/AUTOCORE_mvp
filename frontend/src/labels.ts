import { t } from './i18n';
import { Money, OrderStatus, Role } from './types';

export const ROLE_LABEL: Record<Role, string> = {
  CLIENT: t("Автокөлік иесі"),
  RECEIVER: t("Шебер-қабылдаушы"),
  MECHANIC: t("Механик"),
  ADMIN: t("Әкімші"),
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  BOOKED: t("Жазылды"),
  DIAGNOSING: t("Диагностика"),
  ESTIMATED: t("Смета дайын"),
  IN_PROGRESS: t("Жөндеуде"),
  COMPLETED: t("Дайын"),
  CLOSED: t("Жабылды"),
  CANCELLED: t("Болдырылмады"),
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  BOOKED: '#64748b',
  DIAGNOSING: '#0ea5e9',
  ESTIMATED: '#8b5cf6',
  IN_PROGRESS: '#f59e0b',
  COMPLETED: '#10b981',
  CLOSED: '#334155',
  CANCELLED: '#ef4444',
};

/** Жұмыс процесінің негізгі қадамдары (клиенттің прогресс жолағы үшін) */
export const FLOW: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED'];

const moneyFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
export const money = (v: Money | null | undefined) => `${moneyFmt.format(Number(v ?? 0))} ₸`;

export const dateTime = (v?: string | null) =>
  v
    ? new Date(v).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const PAYMENT_LABEL: Record<string, string> = {
  CASH: t("Қолма-қол"),
  CARD: t("Карта"),
  TRANSFER: t("Аударым"),
};

export const dateOnly = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export const timeOnly = (v?: string | null) =>
  v ? new Date(v).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—';

export const MONTHS = [t("Қаңтар"), t("Ақпан"), t("Наурыз"), t("Сәуір"), t("Мамыр"), t("Маусым"), t("Шілде"), t("Тамыз"), t("Қыркүйек"), t("Қазан"), t("Қараша"), t("Желтоқсан")];
export const WEEKDAYS = [t("Дс"), t("Сс"), t("Ср"), t("Бс"), t("Жм"), t("Сн"), t("Жс")];
export const WEEKDAYS_FULL = [t("Жексенбі"), t("Дүйсенбі"), t("Сейсенбі"), t("Сәрсенбі"), t("Бейсенбі"), t("Жұма"), t("Сенбі")];

/** 'YYYY-MM-DD' → '7 желтоқсан, дүйсенбі' */
export function prettyDate(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return `${d.getDate()} ${MONTHS[d.getMonth()].toLowerCase()}, ${WEEKDAYS_FULL[d.getDay()].toLowerCase()}`;
}

/** Жергілікті 'YYYY-MM-DD' */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const MOVEMENT_LABEL = { IN: t("Кіріс"), OUT: t("Есептен шығару"), RETURN: t("Қайтару") } as const;

/** Кіргеннен кейінгі бет */
export const homeFor = (role?: Role) => (role === 'CLIENT' || role === 'MECHANIC' ? '/orders' : role ? '/admin' : '/');

/** Механик мамандықтары */
export const SPECIALTIES = ['ENGINE', 'CHASSIS', 'ELECTRIC', 'DIAGNOSTICS', 'AC', 'MAINTENANCE', 'TIRES', 'SUV'] as const;
export const SPECIALTY_LABEL: Record<string, string> = {
  ENGINE: t("Қозғалтқыш"),
  CHASSIS: t("Жүріс бөлігі және тежегіш"),
  ELECTRIC: t("Электрика"),
  DIAGNOSTICS: t("Диагностика"),
  AC: t("Кондиционер"),
  MAINTENANCE: t("Техникалық қызмет (ТО)"),
  TIRES: t("Шиномонтаж және развал"),
  SUV: t("Жол талғамайтын көліктер"),
  GENERAL: t("Жалпы"),
};
export const SPECIALTY_ICON: Record<string, string> = {
  ENGINE: 'engine', CHASSIS: 'brake', ELECTRIC: 'battery', DIAGNOSTICS: 'gauge', AC: 'snow', MAINTENANCE: 'oil', TIRES: 'tire', SUV: 'car', GENERAL: 'wrench',
};

/** Кузов түрлері */
export const BODY_TYPES = ['SEDAN', 'HATCHBACK', 'CROSSOVER', 'SUV', 'MINIVAN', 'PICKUP'] as const;
export const BODY_LABEL: Record<string, string> = {
  SEDAN: t("Седан"),
  HATCHBACK: t("Хэтчбек"),
  CROSSOVER: t("Кроссовер"),
  SUV: t("Жол талғамайтын (внедорожник)"),
  MINIVAN: t("Минивэн"),
  PICKUP: t("Пикап"),
};

/** Апта күндері (Дс..Жс), JS getDay() нөмірлерімен */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
