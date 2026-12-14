import { useEffect, useState } from 'react';
import { api } from '../api';
import { t, tr } from '../i18n';
import { BODY_LABEL, SPECIALTY_ICON, SPECIALTY_LABEL } from '../labels';
import { SCHEDULE_BAYS } from '../config';
import { Suggestions } from '../types';
import { ErrorBox, Icon, IconName, Loader } from './ui';

/**
 * Механик пен бокс таңдау: жүйе мамандығы, көлік түрі, жүктемесі және жұмыс күні бойынша
 * ең қолайлы механикті ұсынады (жасыл «Ұсынылады» белгісі).
 */
export default function MechanicPicker({ orderId, mode, currentMechanicId, currentBay, busy, onAccept, onChange }: {
  orderId: number;
  mode: 'accept' | 'change';
  currentMechanicId?: number | null;
  currentBay?: number | null;
  busy: boolean;
  onAccept?: (mechanicId: number, bay: number) => void;
  onChange?: (patch: { mechanicId?: number; bay?: number }) => void;
}) {
  const [data, setData] = useState<Suggestions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mech, setMech] = useState<number | null>(currentMechanicId ?? null);
  const [bay, setBay] = useState<number | null>(currentBay ?? null);

  useEffect(() => {
    api.get<Suggestions>(`/work-orders/${orderId}/suggestions`).then((d) => {
      setData(d);
      if (mode === 'accept') {
        setMech(d.mechanics.find((m) => m.recommended)?.id ?? null);
        setBay(d.freeBays[0] ?? null);
      }
    }).catch((e) => setError(e.message));
  }, [orderId, mode, currentMechanicId, currentBay]);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loader />;

  const freeOrMine = (b: number) => data.freeBays.includes(b) || b === currentBay;

  return (
    <div className="action">
      <b>{mode === 'accept' ? t("Механик пен бокс тағайындау") : t("Механик пен бокс")}</b>
      <div className="muted small">
        {t("Қажет мамандық:")} {data.need.map((s) => SPECIALTY_LABEL[s]).join(', ')}
        {data.bodyType && <> · {t("кузов:")} {BODY_LABEL[data.bodyType]}</>}
        {data.heavy && <> · <span className="warn">{t("үлкен көлік — ауыр көтергіш керек")}</span></>}
      </div>
      <div className="mech-picks">
        {data.mechanics.map((m) => (
          <button key={m.id} type="button" className={`mech-pick ${mech === m.id ? 'on' : ''} ${m.worksToday ? '' : 'off'}`} onClick={() => setMech(m.id)}>
            <span className="account-ic"><Icon name={(SPECIALTY_ICON[m.specialties[0]] ?? 'user') as IconName} size={18} /></span>
            <span style={{ minWidth: 0 }}>
              <b>{m.fullName}</b>
              <small>{m.specialties.map((s) => SPECIALTY_LABEL[s]).join(', ')}</small>
              <small>{m.reasons.map((r) => tr(r)).join(' · ')}</small>
            </span>
            {m.recommended ? <span className="rec">{t("Ұсынылады")}</span> : m.id === currentMechanicId ? <span className="muted small">{t("қазір")}</span> : <span />}
          </button>
        ))}
      </div>
      <div>
        <div className="muted small" style={{ marginBottom: 6 }}>{t("Бокс (бос бокстар ғана):")}</div>
        <div className="bay-picks">
          {Array.from({ length: SCHEDULE_BAYS }, (_, i) => i + 1).map((b) => (
            <button key={b} type="button" className={bay === b ? 'on' : ''} disabled={!freeOrMine(b)} onClick={() => setBay(b)} title={freeOrMine(b) ? '' : t("Бос емес")}>{b}</button>
          ))}
        </div>
        {data.freeBays.length === 0 && !currentBay && <p className="warn small">{t("Барлық бокстар бос емес — бір көлікті тұраққа шығарыңыз.")}</p>}
      </div>
      {mode === 'accept' ? (
        <button className="btn primary" disabled={busy || !mech || !bay} onClick={() => mech && bay && onAccept?.(mech, bay)}>
          <Icon name="check" size={16} stroke={2.4} />{t("Қабылдау → диагностика")}
        </button>
      ) : (
        <button className="btn" disabled={busy || (mech === currentMechanicId && bay === currentBay)}
          onClick={() => onChange?.({ mechanicId: mech !== currentMechanicId ? mech ?? undefined : undefined, bay: bay !== currentBay ? bay ?? undefined : undefined })}>
          {t("Сақтау")}
        </button>
      )}
    </div>
  );
}
