import { t, tr } from '../i18n';
import { CSSProperties, ReactNode, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dateTime, FLOW, ROLE_LABEL, STATUS_COLOR, STATUS_LABEL } from '../labels';
import { OrderStatus, StatusLog } from '../types';

/* ============================ Иконкалар ============================ */

const PATHS: Record<string, string> = {
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.6 1.6 0 0 0 2.3 2.3l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.2-.4-.4-2.2 2.6-2.6Z',
  car: 'M5 16H3.5a1 1 0 0 1-1-1v-3.2a2 2 0 0 1 .5-1.3l2.3-2.8A3 3 0 0 1 7.6 6.5h8a3 3 0 0 1 2.4 1.2l2.4 3.1 1.1.4a1 1 0 0 1 .7 1V15a1 1 0 0 1-1 1H19M9 16h6M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 11h14',
  oil: 'M12 3s5 5.6 5 9.5A5 5 0 0 1 7 12.5C7 8.6 12 3 12 3ZM10 14a2 2 0 0 0 2 2',
  brake: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.5 7.5A9 9 0 0 1 21 12',
  filter: 'M4 5h16l-6 7.5V19l-4 1.5v-8L4 5Z',
  spark: 'M10 3h4v4h-4zM9 7h6v3H9zM10 10h4l-.5 7h-3L10 10ZM12 17v4',
  battery: 'M4 8h16v11H4zM8 5v3M16 5v3M8 13.5h3M15.5 12v3M14 13.5h3',
  snow: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5',
  tire: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 3v5M12 16v5M3 12h5M16 12h5',
  gauge: 'M4.5 18a9 9 0 1 1 15 0M12 13l4-4M12 14.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  engine: 'M4 10h2V8h3V6h5v2h3l2 2h2v6h-2l-2 2H8l-2-2H4v-6ZM2 11v4M12 9v2',
  suspension: 'M12 2v4M12 18v4M8 6h8M8 18h8M9 6l6 3-6 3 6 3-6 3',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  user: 'M19 20v-1a5 5 0 0 0-5-5h-4a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3',
  menu: 'M4 7h16M4 12h16M4 17h16',
  x: 'M6 6l12 12M18 6 6 18',
  left: 'm15 18-6-6 6-6',
  right: 'm9 18 6-6-6-6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  pin: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3ZM9 12l2 2 4-4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  headset: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5ZM17 20c0 1-2 2-5 2',
  card: 'M3 6h18v12H3zM3 10h18M7 15h3',
  box: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9ZM3 7.5 12 12l9-4.5M12 12v9',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5 10 17 19 7',
  calendar: 'M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  home: 'M4 11 12 4l8 7M6 10v10h12V10',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  alert: 'M12 8v5M12 16.5h.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  refresh: 'M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  tag: 'M3 12V4h8l10 10-8 8L3 12ZM7.5 8.5h.01',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  message: 'M4 5h16v11H9l-5 4V5Z',
  ban: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM5.6 5.6l12.8 12.8',
  route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, className, stroke = 1.7 }: { name: IconName; size?: number; className?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" className={`ic ${className ?? ''}`} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Қызмет/бөлшек атауы бойынша сәйкес иконка */
export function itemIcon(name: string): IconName {
  const n = name.toLowerCase();
  if (/ходов|подвес|амортиз/.test(n)) return 'suspension';
  if (/диагност|компьютер|check engine/.test(n)) return 'gauge';
  if (/май|масл|oil/.test(n)) return 'oil';
  if (/тежегіш|тормоз|колодк|brk|brake/.test(n)) return 'brake';
  if (/сүзгі|фильтр|flt/.test(n)) return 'filter';
  if (/свеч|spk|оталдыру/.test(n)) return 'spark';
  if (/кондиц|фреон|frn/.test(n)) return 'snow';
  if (/развал|теңестір|дөңгелек|шина/.test(n)) return 'tire';
  if (/аккумул|батар/.test(n)) return 'battery';
  if (/қозғалтқыш|двигат|мотор/.test(n)) return 'engine';
  return 'wrench';
}

/** Тауар карточкасындағы сияқты қараңғы тайл + иконка */
export function ItemVisual({ name, small }: { name: string; small?: boolean }) {
  return (
    <div className={`item-visual ${small ? 'item-visual-sm' : ''}`}>
      <Icon name={itemIcon(name)} size={small ? 26 : 56} stroke={1.3} />
    </div>
  );
}

/* ============================ Секция тақырыбы ============================ */

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-title">
      <h2><span className="half-dot" aria-hidden="true" />{children}</h2>
      {action && <div className="section-title-action">{action}</div>}
    </div>
  );
}

/** Ішкі беттердің жоғарғы баннері (breadcrumbs) */
export function PageBanner({ title, crumb, action }: { title: ReactNode; crumb?: string; action?: ReactNode }) {
  return (
    <div className="page-banner">
      <div className="container page-banner-inner">
        <div>
          <div className="crumbs"><Link to="/">{t("Басты бет")}</Link><span>/</span>{crumb ?? title}</div>
          <h1>{title}</h1>
        </div>
        {action && <div className="page-banner-action">{action}</div>}
      </div>
    </div>
  );
}

export function Loader({ text = t("Жүктелуде...") }: { text?: string }) {
  return <div className="loader"><span className="spin" />{text}</div>;
}

export function Empty({ icon = 'box', title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-ic"><Icon name={icon} size={26} /></span>
      <div className="empty-title">{title}</div>
      {children && <div className="muted">{children}</div>}
    </div>
  );
}

/* ============================ Статус / прогресс ============================ */

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className="badge" style={{ '--c': STATUS_COLOR[status] } as CSSProperties}>
      <i />{STATUS_LABEL[status]}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress" title={`${value}%`}>
      <div className="progress-fill" style={{ width: `${value}%` }} />
      <span className="progress-text">{value}%</span>
    </div>
  );
}

/** Жұмыс процесінің қадамдары: клиент наряд қай кезеңде екенін көреді */
export function FlowSteps({ status }: { status: OrderStatus }) {
  if (status === 'CANCELLED') return <div className="alert error"><Icon name="ban" size={16} />{t("Жазылу болдырылмады")}</div>;
  const idx = FLOW.indexOf(status);
  return (
    <ol className="flow">
      {FLOW.map((s, i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'current' : ''}>
          <span className="dot">{i < idx ? <Icon name="check" size={14} stroke={2.4} /> : i + 1}</span>
          <span className="flow-label">{STATUS_LABEL[s]}</span>
        </li>
      ))}
    </ol>
  );
}

export function Timeline({ logs }: { logs: StatusLog[] }) {
  return (
    <ul className="timeline">
      {[...logs].reverse().map((l) => (
        <li key={l.id}>
          <div className="tl-head">
            <StatusBadge status={l.status} />
            <span className="muted small">{dateTime(l.createdAt)}</span>
          </div>
          {l.comment && <div className="tl-text">{tr(l.comment)}</div>}
          {l.changedBy && (
            <div className="muted small">
              {[l.changedBy.fullName, ROLE_LABEL[l.changedBy.role]].filter(Boolean).join(' · ')}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ErrorBox({ error }: { error: string | null }) {
  return error ? <div className="alert error"><Icon name="alert" size={16} />{tr(error)}</div> : null;
}

/** Деректерді жүктеуге арналған қарапайым хук */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    try {
      setData(await loader());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, deps);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}

/* ============================ Нұсқаулық (қалай пайдалану) ============================ */

/**
 * Беттің жоғарғы жағындағы қысқа нұсқаулық: "не істеу керек, қайда басу керек".
 * Жабылса — localStorage-та есте сақталады.
 */
export function Guide({ id, title = t("Қалай пайдалану керек?"), steps }: { id: string; title?: string; steps: ReactNode[] }) {
  const key = `guide:${id}`;
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(key) !== 'hidden';
    } catch {
      return true;
    }
  });
  const toggle = () => {
    setOpen((v) => {
      try {
        localStorage.setItem(key, v ? 'hidden' : 'shown');
      } catch {
        /* ignore */
      }
      return !v;
    });
  };
  return (
    <div className={`guide ${open ? 'open' : ''}`}>
      <button type="button" className="guide-head" onClick={toggle} aria-expanded={open}>
        <span className="guide-ic"><Icon name="help" size={18} /></span>
        <b>{title}</b>
        <span className="guide-toggle">{open ? t("Жасыру") : t("Көрсету")}</span>
      </button>
      {open && (
        <ol className="guide-steps">
          {steps.map((s, i) => (
            <li key={i}><span className="guide-n">{i + 1}</span><span>{s}</span></li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ============================ Modal ============================ */

export function Modal({ title, sub, onClose, children, wide }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`card modal ${wide ? 'modal-wide' : ''}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h3>
            {title}
            {sub && <div className="muted small" style={{ fontWeight: 500, marginTop: 4 }}>{sub}</div>}
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t("Жабу")}><Icon name="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ============================ Диаграммалар (SVG-сіз, CSS) ============================ */

export function Bars({ items, format = (v: number) => String(v), accent }: { items: { label: string; value: number; hint?: string }[]; format?: (v: number) => string; accent?: (i: number) => boolean }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="bars">
      {items.map((it, i) => (
        <div key={it.label} className="bar-col" title={it.hint ?? `${it.label}: ${format(it.value)}`}>
          <span className="bar-val">{format(it.value)}</span>
          <div className="bar-track"><div className={`bar-fill ${accent?.(i) ? 'accent' : ''}`} style={{ height: `${(it.value / max) * 100}%` }} /></div>
          <span className="bar-label">{it.label}</span>
        </div>
      ))}
    </div>
  );
}

export function HBars({ items, format = (v: number) => String(v) }: { items: { label: string; value: number; sub?: string }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="hbars">
      {items.map((it) => (
        <div key={it.label} className="hbar">
          <div className="hbar-head"><span>{it.label}</span><b>{format(it.value)}</b></div>
          <div className="hbar-track"><i style={{ width: `${(it.value / max) * 100}%` }} /></div>
          {it.sub && <span className="muted small">{it.sub}</span>}
        </div>
      ))}
    </div>
  );
}
