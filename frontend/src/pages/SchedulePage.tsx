import { t } from '../i18n';
import { CSSProperties, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { DatePicker } from '../components/BookingPickers';
import { ErrorBox, Guide, Icon, Loader, PageBanner, StatusBadge, useLoad } from '../components/ui';
import { prettyDate, STATUS_COLOR, ymd } from '../labels';
import { ScheduleSlot } from '../types';

interface Schedule { date: string; closed: boolean; slots: ScheduleSlot[]; cancelled: number }

/** Қызметкерлерге: күндік жазылу кестесі (бокстар бойынша) */
export default function SchedulePage() {
  const { user } = useAuth();
  const [date, setDate] = useState(ymd(new Date()));
  const [showCal, setShowCal] = useState(false);
  const { data, error, loading } = useLoad(() => api.get<Schedule>(`/booking/schedule?date=${date}`), [date]);

  const shift = (n: number) => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + n);
    setDate(ymd(d));
  };
  const total = data?.slots.reduce((s, x) => s + x.booked, 0) ?? 0;
  const capacity = data?.slots.reduce((s, x) => s + x.capacity, 0) ?? 0;

  return (
    <div>
      <PageBanner
        title={t("Жазылу кестесі")}
        crumb={t("Кесте")}
        action={
          <div className="day-nav">
            <button className="arrow-btn" onClick={() => shift(-1)} aria-label={t("Алдыңғы күн")}><Icon name="left" size={16} /></button>
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <button className="arrow-btn" onClick={() => shift(1)} aria-label={t("Келесі күн")}><Icon name="right" size={16} /></button>
            <button className="btn sm" onClick={() => setDate(ymd(new Date()))}>{t("Бүгін")}</button>
            <button className="btn sm" onClick={() => setShowCal((v) => !v)}><Icon name="calendar" size={14} />{t("Ай")}</button>
          </div>
        }
      />
      <div className="container page-body">
        <Guide
          id="schedule"
          steps={[
            <>{t("Әр жолда — бір сағат. Бір уақытта")} <b>{t("3 бокс")}</b> {t("(3 көлік) қабылданады.")}</>,
            <>{t("Карточканы басып, нарядты ашыңыз:")} <b>{t("қабылдау")}</b>{t(", механик тағайындау, смета.")}</>,
            <>{t("Толық күндер клиенттерге")} <b>{t("«Орын жоқ»")}</b> {t("деп көрінеді.")}</>,
          ]}
        />
        {showCal && (
          <div className="card"><DatePicker date={date} onDate={(d) => { setDate(d); setShowCal(false); }} /></div>
        )}
        <ErrorBox error={error} />
        <h2 style={{ marginBottom: 6, textTransform: 'capitalize' }}>{prettyDate(date)}</h2>
        {data && !data.closed && (
          <p className="muted">{t("Жазылулар:")} <b style={{ color: '#fff' }}>{total}</b> / {capacity} {t("· болдырылмаған:")} {data.cancelled}</p>
        )}
        {loading && <Loader />}
        {data?.closed && <div className="alert info"><Icon name="info" size={16} />{t("Жексенбі — демалыс күні.")}</div>}
        <div className="board">
          {data?.slots.map((s) => (
            <div key={s.start} className="board-row">
              <div className="board-time">
                {s.time}
                <small className={s.free === 0 ? 'warn' : 'ok'}>{s.free === 0 ? t("Толық") : t("{0} бос", s.free)}</small>
              </div>
              <div className="board-cards">
                {s.orders.length === 0 && <div className="board-empty">{t("Жазылу жоқ")}</div>}
                {s.orders.map((o) => {
                  const mine = user?.role !== 'MECHANIC' || o.mechanicId === user.id;
                  const body = (
                    <>
                      <div className="row" style={{ justifyContent: 'space-between' }}>
                        <b>#{o.id} · {o.car.brand} {o.car.model}</b>
                        <StatusBadge status={o.status} />
                      </div>
                      <span className="row" style={{ gap: 8 }}>
                        <span className="plate" style={{ fontSize: 10.5, padding: '1px 6px' }}>{o.car.plateNumber}</span>
                        {o.slots > 1 && <span className="muted">⏱ {s.time}–{String(Number(s.time.slice(0, 2)) + o.slots).padStart(2, '0')}:00</span>}
                      </span>
                      <span className="muted">{o.client?.fullName} · {o.client?.phone}</span>
                      <span className="muted">{o.mechanic ? t("Механик: {0}", o.mechanic.fullName) : t("Механик тағайындалмаған")}{o.bay ? ` · ${t("{0}-бокс", o.bay)}` : ''}</span>
                    </>
                  );
                  const style = { '--c': STATUS_COLOR[o.status] } as CSSProperties;
                  return mine ? (
                    <Link key={o.id} to={`/orders/${o.id}`} className={`board-card ${o.status === 'CANCELLED' ? 'cancelled' : ''}`} style={style}>{body}</Link>
                  ) : (
                    <div key={o.id} className={`board-card ${o.status === 'CANCELLED' ? 'cancelled' : ''}`} style={style}>{body}</div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
