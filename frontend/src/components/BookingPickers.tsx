import { t } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { MONTHS, WEEKDAYS, ymd } from '../labels';
import { CalendarDay, Slot } from '../types';
import { Empty, ErrorBox, Icon, Loader } from './ui';

const nextHour = (t: string) => `${String(Number(t.slice(0, 2)) + 1).padStart(2, '0')}:00`;

/* ============================ Күнтізбе ============================ */

export function DatePicker({ date, onDate, duration = 60, exclude }: { date: string | null; onDate: (d: string) => void; duration?: number; exclude?: number }) {
  const today = ymd(new Date());
  const [month, setMonth] = useState(() => (date ?? today).slice(0, 7));
  const [days, setDays] = useState<CalendarDay[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setDays(null);
    api.get<{ days: CalendarDay[] }>(`/booking/calendar?month=${month}&duration=${duration}${exclude ? `&exclude=${exclude}` : ''}`)
      .then((r) => setDays(r.days))
      .catch((e) => setErr(e.message));
  }, [month, duration, exclude]);

  const [y, m] = month.split('-').map(Number);
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // дүйсенбіден бастаймыз
  const isCurrent = month <= today.slice(0, 7);

  const cells = useMemo(() => days ?? [], [days]);

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="arrow-btn" onClick={() => shift(-1)} disabled={isCurrent} aria-label={t("Алдыңғы ай")}><Icon name="left" size={16} /></button>
        <b>{MONTHS[m - 1]} {y}</b>
        <button type="button" className="arrow-btn" onClick={() => shift(1)} aria-label={t("Келесі ай")}><Icon name="right" size={16} /></button>
      </div>
      <ErrorBox error={err} />
      <div className="cal-grid">
        {WEEKDAYS.map((w) => <div key={w} className="cal-wd">{w}</div>)}
        {Array.from({ length: lead }, (_, i) => <div key={`e${i}`} />)}
        {!days && <div style={{ gridColumn: '1 / -1' }}><Loader /></div>}
        {cells.map((d) => {
          const off = d.closed || d.past || d.tooFar;
          const cls = off ? 'off' : d.full ? 'full' : d.free <= 6 ? 'few' : 'free';
          const label = d.closed ? t("Демалыс") : d.past ? '' : d.tooFar ? '' : d.full ? t("Орын жоқ") : t("{0} бос орын", d.free);
          return (
            <button key={d.date} type="button" disabled={off || d.full}
              className={`cal-day ${cls} ${d.date === date ? 'on' : ''} ${d.date === today ? 'today' : ''}`}
              onClick={() => onDate(d.date)} title={label}>
              {Number(d.date.slice(8))}
              <small>{label}</small>
            </button>
          );
        })}
      </div>
      <div className="cal-legend">
        <span><i style={{ background: 'var(--green)' }} />{t("Бос орын көп")}</span>
        <span><i style={{ background: 'var(--amber)' }} />{t("Аз қалды")}</span>
        <span><i style={{ background: '#ef4444' }} />{t("Орын жоқ")}</span>
        <span><i style={{ background: '#444' }} />{t("Демалыс / өткен күн")}</span>
      </div>
    </div>
  );
}

export function SlotPicker({ date, slot, onSlot, duration = 60, exclude }: { date: string; slot: Slot | null; onSlot: (s: Slot) => void; duration?: number; exclude?: number }) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    setSlots(null);
    api.get<{ slots: Slot[]; closed: boolean }>(`/booking/slots?date=${date}&duration=${duration}${exclude ? `&exclude=${exclude}` : ''}`).then((r) => {
      setSlots(r.slots);
      setClosed(r.closed);
    });
  }, [date, duration, exclude]);
  if (!slots) return <Loader />;
  if (closed) return <Empty icon="calendar" title={t("Демалыс күні")} />;
  const free = slots.filter((s) => s.available).length;
  const need = Math.max(1, Math.ceil(duration / 60));
  return (
    <>
      {free === 0 && <div className="alert error"><Icon name="ban" size={16} />{t("Бұл күні бос уақыт жоқ — басқа күнді таңдаңыз.")}</div>}
      {need > 1 && <div className="hint"><Icon name="clock" />{t("Таңдалған жұмыстар ~")}{need} {t("сағатқа созылады, сондықтан қатарынан")} {need} {t("сағат бос уақыттар ғана көрсетіледі.")}</div>}
      <div className="slots">
        {slots.map((s) => (
          <button key={s.start} type="button" className={`slot ${slot?.start === s.start ? 'on' : ''}`} disabled={!s.available} onClick={() => onSlot(s)}>
            {s.time}{s.end !== nextHour(s.time) && <span className="slot-end">–{s.end}</span>}
            <small>{s.past ? t("Өтіп кетті") : s.tooLate ? t("Үлгермейді") : s.free === 0 ? t("Орын жоқ") : t("{0} бос орын", s.free)}</small>
          </button>
        ))}
      </div>
    </>
  );
}
