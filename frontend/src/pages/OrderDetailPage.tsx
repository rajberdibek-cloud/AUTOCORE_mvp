import { t, tr } from '../i18n';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import CancelDialog from '../components/CancelDialog';
import MechanicPicker from '../components/MechanicPicker';
import RescheduleDialog from '../components/RescheduleDialog';
import { ErrorBox, FlowSteps, Icon, Loader, PageBanner, ProgressBar, StatusBadge, Timeline, useLoad } from '../components/ui';
import { SITE } from '../config';
import { BODY_LABEL, dateTime, money, PAYMENT_LABEL, SPECIALTY_LABEL, timeOnly } from '../labels';
import { Invoice, OrderStatus, Service, SparePart, User, WorkOrderDetail } from '../types';

const EDITABLE: OrderStatus[] = ['DIAGNOSING', 'ESTIMATED', 'IN_PROGRESS'];
const POLL_MS = 10_000;

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isReceiver = user?.role === 'RECEIVER' || user?.role === 'ADMIN';
  const isMechanic = user?.role === 'MECHANIC';
  const isClient = user?.role === 'CLIENT';

  const { data: order, error, reload } = useLoad(() => api.get<WorkOrderDetail>(`/work-orders/${id}`), [id]);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Анықтамалықтар (тек қабылдаушыға)
  const [mechanics, setMechanics] = useState<User[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [parts, setParts] = useState<SparePart[]>([]);
  useEffect(() => {
    if (!isReceiver) return;
    api.get<Service[]>('/services').then(setServices).catch(() => undefined);
    api.get<SparePart[]>('/spare-parts').then(setParts).catch(() => undefined);
  }, [isReceiver]);

  // Онлайн бақылау: нарядты әр 10 секунд сайын жаңарту
  useEffect(() => {
    if (!order || order.status === 'CLOSED' || order.status === 'CANCELLED') return;
    const t = setInterval(async () => {
      await reload();
      setLastUpdate(new Date());
    }, POLL_MS);
    return () => clearInterval(t);
  }, [order?.status, reload]);

  const [mechanicId, setMechanicId] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [newService, setNewService] = useState({ serviceId: '', quantity: '1' });
  const [newPart, setNewPart] = useState({ sparePartId: '', quantity: '1' });
  const [payMethod, setPayMethod] = useState('CASH');
  const [showCancel, setShowCancel] = useState(false);
  const [showMove, setShowMove] = useState(false);
  const [rejectText, setRejectText] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (order) {
      setDiagnosis(order.diagnosis ?? '');
      setMechanicId(order.mechanicId ? String(order.mechanicId) : '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, order?.diagnosis, order?.mechanicId]);

  if (error) return <div className="container page-body"><ErrorBox error={error} /></div>;
  if (!order) return <div className="container page-body"><Loader /></div>;

  /** Әрекетті орындап, жауаптағы нарядпен күйді жаңарту */
  const act = async (fn: () => Promise<unknown>, refreshParts = false) => {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      await reload();
      if (refreshParts && isReceiver) setParts(await api.get<SparePart[]>('/spare-parts'));
      setLastUpdate(new Date());
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const base = `/work-orders/${order.id}`;
  const editable = EDITABLE.includes(order.status);
  const canToggleDone = order.status === 'IN_PROGRESS' && (isReceiver || isMechanic);
  const canCancel =
    (isClient && ['BOOKED', 'DIAGNOSING', 'ESTIMATED'].includes(order.status)) ||
    (isReceiver && ['BOOKED', ...EDITABLE].includes(order.status));

  return (
    <div>
      <PageBanner
        crumb={t("Наряд #{0}", order.id)}
        title={<>{t("Тапсырыс-наряд #")}{order.id} <StatusBadge status={order.status} /></>}
        action={
          <>
            <span className="live">
              {order.status !== 'CLOSED' && order.status !== 'CANCELLED' && <><i />{t("Онлайн бақылау ·")}</>}
              {t("Жаңартылды:")} {lastUpdate.toLocaleTimeString('ru-RU')}
            </span>
            <Link to={`/orders/${order.id}/print`} target="_blank" className="btn sm"><Icon name="file" size={14} />{t("Басып шығару / PDF")}</Link>
            <Link to="/orders" className="btn sm back-link"><Icon name="left" size={14} />{isClient ? t("Жазылуларым") : t("Нарядтар")}</Link>
          </>
        }
      />
      <div className="container page-body">
      <ErrorBox error={actionError} />
      <FlowSteps status={order.status} />
      {order.status === 'CANCELLED' && order.cancelReason && <p className="muted" style={{ marginTop: -10 }}>{t("Себебі:")} {tr(order.cancelReason)}</p>}
      {isClient && order.status === 'BOOKED' && (
        <div className="hint"><Icon name="info" />{t("Сізді")} {dateTime(order.scheduledAt)} {t("күтеміз. Көлікті әкелгенде шебер-қабылдаушы қабылдап, диагностиканы бастайды. Келе алмасаңыз — төмендегі «Жазылуды болдырмау» батырмасын басыңыз.")}</div>
      )}
      {order.status === 'ESTIMATED' && (
        <div className={`card approval ${order.approval === 'APPROVED' ? 'ok' : order.approval === 'REJECTED' ? 'bad' : ''}`}>
          <div className="approval-head">
            <span className="approval-ic"><Icon name={order.approval === 'APPROVED' ? 'check' : order.approval === 'REJECTED' ? 'ban' : 'file'} size={22} /></span>
            <div>
              <b>
                {order.approval === 'APPROVED' ? t("Смета мақұлданды — жөндеу басталуға дайын")
                  : order.approval === 'REJECTED' ? t("Клиент сметадан бас тартты")
                  : isClient ? t("Смета дайын — мақұлдауыңызды күтеміз") : t("Клиенттің келісімін күтуде")}
              </b>
              <div className="muted small">
                {t("Жұмыстар")} {money(order.laborTotal)} {t("+ бөлшектер")} {money(order.partsTotal)} = <b style={{ color: '#fff' }}>{money(order.total)}</b>
                {order.approvedAt && <> · {dateTime(order.approvedAt)}</>}
              </div>
            </div>
          </div>
          {isClient && order.approval !== 'APPROVED' && (
            <>
              <p className="muted small" style={{ margin: '10px 0' }}>{t("Төмендегі смета бойынша жұмыстар мен бөлшектерді тексеріңіз. Сұрақ болса:")} {SITE.phone}{t(". Сіз мақұлдағаннан кейін ғана жөндеу басталады.")}</p>
              {!showReject ? (
                <div className="row">
                  <button className="btn success" disabled={busy} onClick={() => act(() => api.post(`${base}/approve`))}><Icon name="check" size={16} stroke={2.4} />{t("Мақұлдаймын")}</button>
                  <button className="btn ghost" disabled={busy} onClick={() => setShowReject(true)}>{t("Бас тартамын")}</button>
                </div>
              ) : (
                <div className="row">
                  <input value={rejectText} onChange={(e) => setRejectText(e.target.value)} placeholder={t("Себебі (мысалы: тым қымбат, тек колодкаларды ауыстырыңыз)")} style={{ flex: 1 }} maxLength={300} />
                  <button className="btn danger" disabled={busy} onClick={() => act(async () => { await api.post(`${base}/reject`, { reason: rejectText }); setShowReject(false); })}>{t("Жіберу")}</button>
                  <button className="btn ghost" onClick={() => setShowReject(false)}>{t("Жабу")}</button>
                </div>
              )}
            </>
          )}
          {isReceiver && order.approval !== 'APPROVED' && (
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn" disabled={busy} onClick={() => window.confirm(t("Клиент телефон арқылы сметаға келісті ме?")) && act(() => api.post(`${base}/approve`))}>
                <Icon name="phone" size={15} />{t("Клиент атынан мақұлдау (телефонмен келісілді)")}
              </button>
              {order.approval === 'REJECTED' && <span className="muted small">{t("Сметаны өзгертсеңіз, клиентке қайта жіберіледі.")}</span>}
            </div>
          )}
        </div>
      )}
      {isClient && order.status === 'COMPLETED' && (
        <div className="alert success"><Icon name="check" size={16} />{t("Көлігіңіз дайын! Алып кетуге болады.")}</div>
      )}

      <div className="grid-2">
        {/* ---------- Негізгі ақпарат ---------- */}
        <div className="card">
          <div className="order-car">
            <span className="item-visual item-visual-sm"><Icon name="car" size={28} stroke={1.3} /></span>
            <div>
              <h3 style={{ margin: 0 }}>
                {order.car.brand} {order.car.model} {order.car.year ? `(${order.car.year})` : ''}
                {order.car.bodyType && <span className="muted small" style={{ fontWeight: 500 }}> · {BODY_LABEL[order.car.bodyType]}</span>}
              </h3>
              <span className="plate" style={{ marginTop: 6 }}>{order.car.plateNumber}</span>
            </div>
          </div>
          <dl className="info">
            <dt>{t("Клиент")}</dt>
            <dd>
              {order.client?.fullName} {order.client?.phone && <span className="muted">· {order.client.phone}</span>}
            </dd>
            <dt>{t("Келу уақыты")}</dt>
            <dd>
              {dateTime(order.scheduledAt)}
              {order.slots > 1 && <span className="muted"> – {timeOnly(new Date(new Date(order.scheduledAt).getTime() + order.slots * 3600e3).toISOString())}</span>}
              {order.status === 'BOOKED' && (isClient || isReceiver) && (
                <button className="btn link" onClick={() => setShowMove(true)}><Icon name="calendar" size={14} />{t("Ауыстыру")}</button>
              )}
            </dd>
            <dt>{t("Бақылау коды")}</dt>
            <dd><span className="code">{order.trackingCode}</span></dd>
            <dt>{t("Қабылдаушы")}</dt>
            <dd>{order.receiver?.fullName ?? '—'}</dd>
            <dt>{t("Механик")}</dt>
            <dd>
              {order.mechanic?.fullName ?? '—'}
              {order.mechanic?.specialties?.length ? <span className="muted"> · {order.mechanic.specialties.map((x) => SPECIALTY_LABEL[x]).join(', ')}</span> : null}
            </dd>
            <dt>{t("Бокс")}</dt>
            <dd>{order.bay ? t("{0}-бокс", order.bay) : <span className="muted">{order.status === 'COMPLETED' || order.status === 'CLOSED' ? t("Тұраққа шығарылды") : '—'}</span>}</dd>
            <dt>{t("Жөндеу басталды")}</dt>
            <dd>{dateTime(order.startedAt)}</dd>
            <dt>{t("Аяқталды")}</dt>
            <dd>{dateTime(order.completedAt)}</dd>
          </dl>
          <h4>{t("Клиенттің шағымы")}</h4>
          <p>{order.complaint}</p>
          <h4>{t("Диагностика қорытындысы")}</h4>
          {(isReceiver || isMechanic) && order.status !== 'CLOSED' && order.status !== 'CANCELLED' && order.status !== 'BOOKED' ? (
            <div>
              <textarea rows={3} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
              <button className="btn" disabled={busy} onClick={() => act(() => api.patch(base, { diagnosis }))}>
                {t("Диагнозды сақтау")}
              </button>
            </div>
          ) : (
            <p>{order.diagnosis || <span className="muted">{t("Әзірге жоқ")}</span>}</p>
          )}
        </div>

        {/* ---------- Әрекеттер және прогресс ---------- */}
        <div className="card">
          <h3>{t("Жөндеу барысы")}</h3>
          <ProgressBar value={order.progress} />
          <p className="muted small">
            {t("Орындалған жұмыстар:")} {order.services.filter((s) => s.isDone).length} / {order.services.length}
          </p>

          {isReceiver && order.status === 'BOOKED' && (
            <MechanicPicker orderId={order.id} mode="accept" busy={busy}
              onAccept={(mechanicId, bay) => act(() => api.post(`${base}/accept`, { mechanicId, bay }))} />
          )}

          {isReceiver && editable && order.status !== 'BOOKED' && order.status !== 'COMPLETED' && (
            <MechanicPicker orderId={order.id} mode="change" busy={busy} currentMechanicId={order.mechanicId} currentBay={order.bay}
              onChange={(patch) => act(() => api.patch(base, patch))} />
          )}

          {isReceiver && order.status === 'DIAGNOSING' && (
            <button className="btn primary" disabled={busy} onClick={() => act(() => api.post(`${base}/estimate`))}>
              {t("Сметаны бекіту (клиентке көрсету)")}
            </button>
          )}

          {isReceiver && order.status === 'ESTIMATED' && (
            <button className="btn primary" disabled={busy || order.approval !== 'APPROVED'} onClick={() => act(() => api.post(`${base}/start`), true)}
              title={order.approval !== 'APPROVED' ? t("Алдымен клиент сметаны мақұлдауы керек") : ''}>
              {t("Жөндеуді бастау (бөлшектерді қоймадан есептен шығару)")}
            </button>
          )}
          {isReceiver && order.status === 'ESTIMATED' && order.approval !== 'APPROVED' && (
            <p className="muted small">{t("Жөндеу клиент сметаны мақұлдағаннан кейін басталады.")}</p>
          )}

          {(isReceiver || isMechanic) && order.status === 'IN_PROGRESS' && (
            <button
              className="btn primary"
              disabled={busy || order.services.some((s) => !s.isDone)}
              onClick={() => act(() => api.post(`${base}/complete`))}
              title={t("Барлық қызметтер орындалғаннан кейін қолжетімді")}
            >
              {t("Жөндеуді аяқтау")}
            </button>
          )}

          {isReceiver && order.status === 'COMPLETED' && !order.invoice && (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => act(() => api.post<Invoice>('/invoices', { workOrderId: order.id }))}
            >
              {t("Шот-фактура шығару")}
            </button>
          )}

          {order.invoice && (
            <div className="invoice-box">
              <div>
                <b>{t("Шот")} {order.invoice.number}</b> · {money(order.invoice.total)}
              </div>
              <div className="small">
                {order.invoice.status === 'PAID' ? (
                  <span className="ok">
                    <Icon name="check" size={14} stroke={2.4} /> {t("Төленді")} {dateTime(order.invoice.paidAt)} ({PAYMENT_LABEL[order.invoice.paymentMethod ?? ''] ?? '—'})
                  </span>
                ) : (
                  <span className="warn">{t("Төленбеген")}</span>
                )}
              </div>
              {isReceiver && order.invoice.status === 'UNPAID' && (
                <div className="row">
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                    {Object.entries(PAYMENT_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => act(() => api.post(`/invoices/${order.invoice!.id}/pay`, { paymentMethod: payMethod }))}
                  >
                    {t("Төлемді тіркеу")}
                  </button>
                </div>
              )}
            </div>
          )}

          {(isReceiver || isMechanic) && order.status !== 'CLOSED' && order.status !== 'CANCELLED' && (
            <div className="action">
              <label>
                {t("Клиентке түсініктеме (жөндеу барысы)")}
                <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t("Мысалы: колодкалар ауыстырылды, тест-драйв жасалуда")} maxLength={500} />
              </label>
              <button className="btn" disabled={busy || comment.trim().length < 2}
                onClick={() => act(async () => { await api.post(`${base}/comment`, { comment }); setComment(''); })}>
                <Icon name="message" size={15} /> {t("Жіберу")}
              </button>
            </div>
          )}

          {canCancel && (
            <button className="btn danger" disabled={busy} onClick={() => setShowCancel(true)}>
              <Icon name="ban" size={15} /> {isClient ? t("Жазылуды болдырмау") : t("Нарядты болдырмау")}
            </button>
          )}
        </div>
      </div>

      {/* ---------- Смета: қызметтер ---------- */}
      <div className="card">
        <h3>{t("Смета — жұмыстар (қызметтер)")}</h3>
        {order.services.length === 0 ? (
          <p className="muted">{t("Қызметтер әлі қосылмаған — смета диагностикадан кейін құрылады.")}</p>
        ) : (
          <div className="table-wrap"><table className="table">
            <thead>
              <tr>
                <th>{t("Қызмет")}</th>
                <th>{t("Саны")}</th>
                <th>{t("Бағасы")}</th>
                <th>{t("Сомасы")}</th>
                <th>{t("Орындалды")}</th>
                {isReceiver && editable && <th />}
              </tr>
            </thead>
            <tbody>
              {order.services.map((s) => (
                <tr key={s.id}>
                  <td>{tr(s.service.name)}</td>
                  <td>{s.quantity}</td>
                  <td>{money(s.price)}</td>
                  <td>{money(Number(s.price) * s.quantity)}</td>
                  <td>
                    {canToggleDone ? (
                      <input
                        type="checkbox"
                        checked={s.isDone}
                        disabled={busy}
                        onChange={(e) => act(() => api.patch(`${base}/services/${s.id}`, { isDone: e.target.checked }))}
                      />
                    ) : s.isDone ? (
                      <span className="ok"><Icon name="check" size={14} stroke={2.4} /> {dateTime(s.doneAt)}</span>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  {isReceiver && editable && (
                    <td>
                      {!s.isDone && (
                        <button className="btn link" onClick={() => act(() => api.del(`${base}/services/${s.id}`))} aria-label={t("Өшіру")}>
                          <Icon name="x" size={16} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {isReceiver && editable && (
          <div className="row add-row">
            <select value={newService.serviceId} onChange={(e) => setNewService({ ...newService, serviceId: e.target.value })}>
              <option value="">{t("+ Қызмет қосу...")}</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {tr(s.name)} — {money(s.price)}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              className="qty"
              value={newService.quantity}
              onChange={(e) => setNewService({ ...newService, quantity: e.target.value })}
            />
            <button
              className="btn"
              disabled={busy || !newService.serviceId}
              onClick={() =>
                act(async () => {
                  await api.post(`${base}/services`, {
                    serviceId: Number(newService.serviceId),
                    quantity: Number(newService.quantity) || 1,
                  });
                  setNewService({ serviceId: '', quantity: '1' });
                })
              }
            >
              {t("Қосу")}
            </button>
          </div>
        )}
      </div>

      {/* ---------- Смета: қосалқы бөлшектер ---------- */}
      <div className="card">
        <h3>{t("Смета — қосалқы бөлшектер")}</h3>
        {order.parts.length === 0 ? (
          <p className="muted">{t("Бөлшектер қосылмаған.")}</p>
        ) : (
          <div className="table-wrap"><table className="table">
            <thead>
              <tr>
                <th>{t("Бөлшек")}</th>
                <th>{t("Артикул")}</th>
                <th>{t("Саны")}</th>
                <th>{t("Бағасы")}</th>
                <th>{t("Сомасы")}</th>
                <th>{t("Қойма")}</th>
                {isReceiver && editable && <th />}
              </tr>
            </thead>
            <tbody>
              {order.parts.map((p) => (
                <tr key={p.id}>
                  <td>{tr(p.sparePart.name)}</td>
                  <td className="muted">{p.sparePart.sku}</td>
                  <td>
                    {p.quantity} {tr(p.sparePart.unit)}
                  </td>
                  <td>{money(p.price)}</td>
                  <td>{money(Number(p.price) * p.quantity)}</td>
                  <td>
                    {p.writtenOff ? (
                      <span className="ok">{t("Есептен шығарылды")}</span>
                    ) : (
                      <span className="muted">{t("Резервте")}</span>
                    )}
                  </td>
                  {isReceiver && editable && (
                    <td>
                      <button className="btn link" onClick={() => act(() => api.del(`${base}/parts/${p.id}`), true)} aria-label={t("Өшіру")}>
                        <Icon name="x" size={16} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {isReceiver && editable && (
          <div className="row add-row">
            <select value={newPart.sparePartId} onChange={(e) => setNewPart({ ...newPart, sparePartId: e.target.value })}>
              <option value="">{t("+ Бөлшек қосу...")}</option>
              {parts.map((p) => (
                <option key={p.id} value={p.id} disabled={p.stockQty === 0}>
                  {tr(p.name)} ({p.sku}) — {money(p.price)} {t("· қалдық")} {p.stockQty} {tr(p.unit)}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              className="qty"
              value={newPart.quantity}
              onChange={(e) => setNewPart({ ...newPart, quantity: e.target.value })}
            />
            <button
              className="btn"
              disabled={busy || !newPart.sparePartId}
              onClick={() =>
                act(async () => {
                  await api.post(`${base}/parts`, {
                    sparePartId: Number(newPart.sparePartId),
                    quantity: Number(newPart.quantity) || 1,
                  });
                  setNewPart({ sparePartId: '', quantity: '1' });
                }, true)
              }
            >
              {t("Қосу")}
            </button>
          </div>
        )}
        {order.status === 'IN_PROGRESS' && isReceiver && (
          <p className="muted small">{t("Жөндеу кезінде қосылған бөлшек қоймадан бірден есептен шығарылады.")}</p>
        )}
      </div>

      <div className="card totals">
        <div>
          {t("Жұмыстар:")} <b>{money(order.laborTotal)}</b>
        </div>
        <div>
          {t("Бөлшектер:")} <b>{money(order.partsTotal)}</b>
        </div>
        <div className="total">
          {t("Барлығы:")} <b>{money(order.total)}</b>
        </div>
      </div>

      {(order.review || (isClient && (order.status === 'COMPLETED' || order.status === 'CLOSED'))) && (
        <div className="card" id="review">
          <h3>{t("Клиент пікірі")}</h3>
          {order.review ? (
            <div>
              <div className="stars">{'★'.repeat(order.review.rating)}<span>{'★'.repeat(5 - order.review.rating)}</span></div>
              {order.review.text && <p style={{ marginTop: 8 }}>{order.review.text}</p>}
              <p className="muted small">{dateTime(order.review.createdAt)}</p>
            </div>
          ) : (
            <div className="actions-stack" style={{ marginTop: 0 }}>
              <p className="muted">{t("Жөндеу ұнады ма? Бағалаңыз — бұл басқа клиенттерге көмектеседі.")}</p>
              <div className="stars stars-input" role="radiogroup" aria-label={t("Баға")}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={n <= rating ? 'on' : ''} onClick={() => setRating(n)} aria-label={`${n}`}>★</button>
                ))}
              </div>
              <textarea rows={3} value={reviewText} onChange={(e) => setReviewText(e.target.value)} placeholder={t("Пікіріңіз (міндетті емес)")} maxLength={1000} />
              <div><button className="btn primary" disabled={busy} onClick={() => act(() => api.post(`${base}/review`, { rating, text: reviewText }))}>{t("Пікір қалдыру")}</button></div>
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h3>{t("Статустар тарихы")}</h3>
        <Timeline logs={order.statusLogs} />
      </div>
      </div>
      {showMove && <RescheduleDialog order={order} onClose={() => setShowMove(false)} onDone={() => { setShowMove(false); reload(); }} />}
      {showCancel && <CancelDialog order={order} onClose={() => setShowCancel(false)} onDone={() => { setShowCancel(false); reload(); }} />}
    </div>
  );
}
