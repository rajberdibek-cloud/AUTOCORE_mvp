import { t, tr } from '../i18n';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import CancelDialog from '../components/CancelDialog';
import RescheduleDialog from '../components/RescheduleDialog';
import { Empty, ErrorBox, Guide, Icon, ItemVisual, Loader, PageBanner, ProgressBar, StatusBadge, useLoad } from '../components/ui';
import { dateTime, money, STATUS_LABEL } from '../labels';
import { OrderStatus, WorkOrder } from '../types';

const FILTERS: (OrderStatus | '')[] = ['', 'BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'CANCELLED'];
const ACTIVE: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS', 'COMPLETED'];
const CLIENT_CANCELLABLE: OrderStatus[] = ['BOOKED', 'DIAGNOSING', 'ESTIMATED'];

export default function OrdersPage() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <ClientOrders /> : <StaffOrders />;
}

/* ============================ Клиент: менің жазылуларым ============================ */

function ClientOrders() {
  const { data, error, loading, reload } = useLoad(() => api.get<WorkOrder[]>('/work-orders'));
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [cancel, setCancel] = useState<WorkOrder | null>(null);
  const [move, setMove] = useState<WorkOrder | null>(null);

  const active = (data ?? []).filter((o) => ACTIVE.includes(o.status)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const history = (data ?? []).filter((o) => !ACTIVE.includes(o.status));
  const shown = tab === 'active' ? active : history;

  return (
    <div>
      <PageBanner
        title={t("Менің жазылуларым")}
        action={<Link to="/booking" className="btn primary"><Icon name="calendar" size={16} />{t("Жаңа жазылу")}</Link>}
      />
      <div className="container page-body">
        <Guide
          id="client-orders"
          steps={[
            <>{t("Мұнда барлық")} <b>{t("жазылуларыңыз")}</b> {t("және жөндеу барысы көрінеді.")}</>,
            <><b>{t("«Толығырақ»")}</b> {t("— смета, орындалған жұмыстар және механиктің түсініктемелері.")}</>,
            <>{t("Жоспар өзгерсе —")} <b>{t("«Ауыстыру»")}</b> {t("(басқа уақыт) немесе")} <b>{t("«Болдырмау»")}</b>{t(". Смета дайын болса —")} <b>{t("мақұлдаңыз")}</b>.</>,
            <>{t("Бақылау кодымен жөндеуді")} <Link to="/track" className="ok">{t("кабинетсіз")}</Link> {t("де көруге болады.")}</>,
          ]}
        />
        <div className="toolbar">
          <div className="chips">
            <button className={`chip ${tab === 'active' ? 'on' : ''}`} onClick={() => setTab('active')}>{t("Белсенді (")}{active.length})</button>
            <button className={`chip ${tab === 'history' ? 'on' : ''}`} onClick={() => setTab('history')}>{t("Тарих (")}{history.length})</button>
          </div>
        </div>
        <ErrorBox error={error} />
        {loading && !data && <Loader />}
        {data && shown.length === 0 && (
          <Empty icon="calendar" title={tab === 'active' ? t("Белсенді жазылу жоқ") : t("Тарих бос")}>
            {tab === 'active' && <Link to="/booking" className="btn primary" style={{ marginTop: 12 }}>{t("Диагностикаға жазылу")}</Link>}
          </Empty>
        )}
        <div className="cards">
          {shown.map((o, i) => (
            <div key={o.id} className="card car-card" style={{ animationDelay: `${i * 50}ms` }}>
              <div className="car-body">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <StatusBadge status={o.status} />
                  <span className="code" title={t("Онлайн бақылау коды")}>{o.trackingCode}</span>
                </div>
                <div className="order-car">
                  <ItemVisual name={o.complaint} small />
                  <div>
                    <div className="car-title">{o.car.brand} {o.car.model}</div>
                    <span className="plate" style={{ fontSize: 11, padding: '1px 6px' }}>{o.car.plateNumber}</span>
                  </div>
                </div>
                <dl className="car-specs">
                  <div><dt>{t("Келу уақыты")}</dt><dd>{dateTime(o.scheduledAt)}</dd></div>
                  <div><dt>{t("Смета")}</dt><dd>{Number(o.total) ? money(o.total) : '—'}</dd></div>
                </dl>
                {o.status === 'ESTIMATED' && o.approval === 'PENDING' && (
                  <Link to={`/orders/${o.id}`} className="alert info" style={{ margin: 0 }}><Icon name="file" size={16} />{t("Смета дайын — қарап, мақұлдаңыз")}</Link>
                )}
                {o.status !== 'CANCELLED' && <ProgressBar value={o.progress ?? 0} />}
                {o.status === 'CANCELLED' && o.cancelReason && <p className="muted small">{t("Себебі:")} {tr(o.cancelReason)}</p>}
                <div className="car-actions">
                  <Link to={`/orders/${o.id}`} className="btn primary">{t("Толығырақ")}</Link>
                  {o.status === 'BOOKED' && (
                    <button className="btn" onClick={() => setMove(o)} title={t("Басқа уақытқа ауыстыру")}><Icon name="calendar" size={15} />{t("Ауыстыру")}</button>
                  )}
                  {CLIENT_CANCELLABLE.includes(o.status) && (
                    <button className="btn danger" onClick={() => setCancel(o)} title={t("Болдырмау")}><Icon name="ban" size={15} /></button>
                  )}
                  {(o.status === 'COMPLETED' || o.status === 'CLOSED') && !o.review && (
                    <Link to={`/orders/${o.id}#review`} className="btn"><Icon name="message" size={15} />{t("Пікір")}</Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {cancel && <CancelDialog order={cancel} onClose={() => setCancel(null)} onDone={() => { setCancel(null); reload(); }} />}
      {move && <RescheduleDialog order={move} onClose={() => setMove(null)} onDone={() => { setMove(null); reload(); }} />}
    </div>
  );
}

/* ============================ Қызметкер / механик ============================ */

function StaffOrders() {
  const { user } = useAuth();
  const isMechanic = user?.role === 'MECHANIC';
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<OrderStatus | '' | 'ACTIVE'>(isMechanic ? 'ACTIVE' : '');
  const q = params.get('q') ?? '';
  const { data, error, loading } = useLoad(
    () => api.get<WorkOrder[]>(`/work-orders${status && status !== 'ACTIVE' ? `?status=${status}` : ''}`),
    [status],
  );

  const shown = useMemo(() => {
    let list = data ?? null;
    if (list && status === 'ACTIVE') list = list.filter((o) => ['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'].includes(o.status));
    const n = q.trim().toLowerCase();
    if (!list || !n) return list;
    return list.filter((o) =>
      [`#${o.id}`, String(o.id), o.trackingCode, o.car.brand, o.car.model, o.car.plateNumber, o.client?.fullName, o.client?.phone, o.mechanic?.fullName, o.complaint]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(n)),
    );
  }, [data, q, status]);

  return (
    <div>
      <PageBanner title={isMechanic ? t("Менің тапсырмаларым") : t("Тапсырыс-нарядтар")} />
      <div className="container page-body">
        <Guide
          id={isMechanic ? 'mechanic-orders' : 'staff-orders'}
          steps={isMechanic ? [
            <>{t("Мұнда тек")} <b>{t("сізге тағайындалған")}</b> {t("көліктер көрінеді.")}</>,
            <>{t("Нарядты ашып,")} <b>{t("диагноз")}</b> {t("жазыңыз және клиентке")} <b>{t("түсініктеме")}</b> {t("қалдырыңыз.")}</>,
            <>{t("Жөндеу кезінде орындалған жұмысты")} <b>{t("белгілеңіз")}</b> {t("— клиенттің прогресі бірден жаңарады.")}</>,
            <>{t("Барлығы орындалса —")} <b>{t("«Жөндеуді аяқтау»")}</b>.</>,
          ] : [
            <><b>{t("«Жазылды»")}</b> {t("күйіндегі нарядты ашып, көлікті қабылдаңыз және механик тағайындаңыз.")}</>,
            <>{t("Диагностикадан кейін қызметтер мен бөлшектерді қосып,")} <b>{t("сметаны бекітіңіз")}</b>.</>,
            <><b>{t("«Жөндеуді бастау»")}</b> {t("— бөлшектер қоймадан автоматты есептен шығарылады.")}</>,
            <>{t("Жөндеу аяқталғанда")} <b>{t("шот")}</b> {t("шығарып, төлемді тіркеңіз.")}</>,
          ]}
        />
        <div className="toolbar">
          <div className="chips" role="tablist" aria-label={t("Статус бойынша сүзгі")}>
            {isMechanic && <button className={`chip ${status === 'ACTIVE' ? 'on' : ''}`} onClick={() => setStatus('ACTIVE')}>{t("Жұмыста")}</button>}
            {FILTERS.map((f) => (
              <button key={f} role="tab" aria-selected={status === f} className={`chip ${status === f ? 'on' : ''}`} onClick={() => setStatus(f)}>
                {f ? STATUS_LABEL[f] : t("Барлығы")}
              </button>
            ))}
          </div>
          <div className="search-inline">
            <Icon name="search" size={16} />
            <input
              value={q}
              onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
              placeholder={t("№, код, көлік, нөмір, клиент...")}
              aria-label={t("Нарядтардан іздеу")}
            />
          </div>
        </div>

        <ErrorBox error={error} />
        {loading && <Loader />}
        {shown && shown.length === 0 && <Empty icon="file" title={q ? t("Ештеңе табылмады") : t("Нарядтар жоқ")} />}
        {shown && shown.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>№</th>
                  <th>{t("Көлік")}</th>
                  <th>{t("Клиент")}</th>
                  <th>{t("Келу уақыты")}</th>
                  {!isMechanic && <th>{t("Механик")}</th>}
                  <th>{t("Статус")}</th>
                  <th>{t("Прогресс")}</th>
                  <th>{t("Сома")}</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 200).map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link to={`/orders/${o.id}`}>#{o.id}</Link>
                      <div className="muted small">{o.trackingCode}</div>
                    </td>
                    <td>
                      <div className="order-car">
                        <ItemVisual name={o.complaint} small />
                        <div>
                          <div className="cell-main">{o.car.brand} {o.car.model}</div>
                          <span className="plate" style={{ fontSize: 11, padding: '1px 6px', marginTop: 4 }}>{o.car.plateNumber}</span>
                        </div>
                      </div>
                    </td>
                    <td>{o.client?.fullName}<div className="muted small">{o.client?.phone}</div></td>
                    <td>{dateTime(o.scheduledAt)}</td>
                    {!isMechanic && <td>{o.mechanic?.fullName ?? <span className="muted">—</span>}</td>}
                    <td><StatusBadge status={o.status} /></td>
                    <td style={{ minWidth: 130 }}><ProgressBar value={o.progress ?? 0} /></td>
                    <td className="cell-main">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {shown && shown.length > 200 && <p className="muted small">{t("Алғашқы 200 наряд көрсетілді — сүзгіні немесе іздеуді пайдаланыңыз.")}</p>}
      </div>
    </div>
  );
}
