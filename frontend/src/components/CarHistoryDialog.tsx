import { Link } from 'react-router-dom';
import { t, tr } from '../i18n';
import { api } from '../api';
import { dateOnly, money } from '../labels';
import { Car, Money, OrderStatus } from '../types';
import { Empty, ErrorBox, Icon, Loader, Modal, StatusBadge, useLoad } from './ui';

interface HistoryOrder {
  id: number;
  trackingCode: string;
  status: OrderStatus;
  complaint: string;
  diagnosis?: string | null;
  scheduledAt: string;
  completedAt?: string | null;
  cancelReason?: string | null;
  laborTotal: Money;
  partsTotal: Money;
  total: Money;
  mechanic?: { id: number; fullName: string } | null;
  services: { id: number; quantity: number; price: Money; isDone: boolean; service: { id: number; name: string } }[];
  parts: { id: number; quantity: number; price: Money; writtenOff: boolean; sparePart: { id: number; sku: string; name: string; unit: string } }[];
}

interface CarHistory {
  car: Car;
  orders: HistoryOrder[];
  summary: { orders: number; completed: number; spent: number; partsReplaced: number; lastVisit: string | null };
}

/** Көлік тарихы: бұрынғы жөндеулер және ауыстырылған бөлшектер */
export default function CarHistoryDialog({ car, onClose }: { car: Car; onClose: () => void }) {
  const { data, error, loading } = useLoad(() => api.get<CarHistory>(`/cars/${car.id}/history`), [car.id]);

  return (
    <Modal wide title={t("Көлік тарихы")} sub={<>{car.brand} {car.model} · {car.plateNumber}</>} onClose={onClose}>
      <ErrorBox error={error} />
      {loading && !data && <Loader />}
      {data && (
        <>
          <div className="stats history-stats">
            <div className="stat"><span>{t("Барлық наряд")}</span><b>{data.summary.orders}</b></div>
            <div className="stat"><span>{t("Аяқталған жөндеу")}</span><b>{data.summary.completed}</b></div>
            <div className="stat"><span>{t("Ауыстырылған бөлшек")}</span><b>{data.summary.partsReplaced}</b></div>
            <div className="stat"><span>{t("Барлығы жұмсалды")}</span><b>{money(data.summary.spent)}</b></div>
          </div>

          {data.orders.length === 0 && (
            <Empty icon="file" title={t("Бұл көлік әлі жөндеуге келмеген")}>
              {t("Жазылу жасалғаннан кейін тарих осында көрінеді.")}
            </Empty>
          )}

          <div className="history-list">
            {data.orders.map((o) => (
              <div key={o.id} className={`history-item ${o.status === 'CANCELLED' ? 'cancelled' : ''}`}>
                <div className="history-head">
                  <div>
                    <b>{dateOnly(o.completedAt ?? o.scheduledAt)}</b>{' '}
                    <Link to={`/orders/${o.id}`} className="muted small" onClick={onClose}>#{o.id} · {o.trackingCode}</Link>
                    <div className="muted small">
                      {tr(o.complaint)}
                      {o.mechanic && <> · {t("Механик")}: {o.mechanic.fullName}</>}
                    </div>
                  </div>
                  <div className="history-total">
                    <StatusBadge status={o.status} />
                    <b>{o.status === 'CANCELLED' ? '—' : money(o.total)}</b>
                  </div>
                </div>

                {o.status === 'CANCELLED' ? (
                  <p className="muted small">{t("Себебі")}: {o.cancelReason ? tr(o.cancelReason) : '—'}</p>
                ) : (
                  <div className="history-grid">
                    <div>
                      <div className="history-sub"><Icon name="wrench" size={14} /> {t("Орындалған қызметтер")} · {money(o.laborTotal)}</div>
                      {o.services.length === 0 ? (
                        <p className="muted small">{t("Қызметтер әлі қосылмаған")}</p>
                      ) : (
                        <ul className="history-lines">
                          {o.services.map((s) => (
                            <li key={s.id}>
                              <span>
                                {s.isDone ? <Icon name="check" size={13} stroke={2.4} className="ok" /> : <span className="muted">○</span>}{' '}
                                {tr(s.service.name)}{s.quantity > 1 && ` ×${s.quantity}`}
                              </span>
                              <span>{money(Number(s.price) * s.quantity)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div>
                      <div className="history-sub"><Icon name="box" size={14} /> {t("Ауыстырылған бөлшектер")} · {money(o.partsTotal)}</div>
                      {o.parts.length === 0 ? (
                        <p className="muted small">{t("Бөлшек ауыстырылмаған")}</p>
                      ) : (
                        <ul className="history-lines">
                          {o.parts.map((p) => (
                            <li key={p.id}>
                              <span>
                                {tr(p.sparePart.name)}{' '}
                                <span className="muted">
                                  {p.quantity} {tr(p.sparePart.unit)} × {money(p.price)}
                                </span>
                              </span>
                              <span>{money(Number(p.price) * p.quantity)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
