import { t, tr } from '../i18n';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import { ErrorBox, Loader, useLoad } from '../components/ui';
import { SITE } from '../config';
import { dateOnly, dateTime, money, PAYMENT_LABEL, STATUS_LABEL } from '../labels';
import { WorkOrderDetail } from '../types';

/**
 * Смета / шот-фактура — басып шығаруға арналған бет.
 * Браузердің «Басып шығару» терезесінде «PDF ретінде сақтау» таңдасаңыз — PDF файл аласыз.
 */
export default function PrintPage() {
  const { id } = useParams();
  const { data: o, error } = useLoad(() => api.get<WorkOrderDetail>(`/work-orders/${id}`), [id]);

  useEffect(() => {
    if (o) document.title = `${o.invoice ? o.invoice.number : t("Смета #{0}", o.id)} — ${SITE.name}`;
  }, [o]);

  if (error) return <div className="print-page"><ErrorBox error={error} /></div>;
  if (!o) return <div className="print-page"><Loader /></div>;

  const inv = o.invoice;
  return (
    <div className="print-page">
      <div className="print-actions">
        <button className="btn primary" onClick={() => window.print()}>{t("Басып шығару / PDF сақтау")}</button>
        <button className="btn" onClick={() => window.close()}>{t("Жабу")}</button>
      </div>
      <div className="print-doc">
        <div className="print-head">
          <div>
            <div className="print-brand">AUTO<b>CORE</b></div>
            <div>{SITE.address}</div>
            <div>{SITE.phone} · {SITE.email}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h1>{inv ? t("Шот-фактура № {0}", inv.number) : t("Смета (тапсырыс-наряд) № {0}", o.id)}</h1>
            <div>{t("Күні:")} {dateOnly(inv?.issuedAt ?? new Date().toISOString())}</div>
            <div>{t("Наряд: #")}{o.id} · {o.trackingCode}</div>
            <div>{t("Статус:")} {STATUS_LABEL[o.status]}</div>
          </div>
        </div>

        <div className="print-meta">
          <div><span>{t("Клиент:")} </span><b>{o.client?.fullName}</b></div>
          <div><span>{t("Телефон:")} </span>{o.client?.phone ?? '—'}</div>
          <div><span>{t("Көлік:")} </span><b>{o.car.brand} {o.car.model} {o.car.year ?? ''}</b></div>
          <div><span>{t("Мемл. нөмір:")} </span>{o.car.plateNumber}</div>
          <div><span>VIN: </span>{o.car.vin ?? '—'}</div>
          <div><span>{t("Жүрісі:")} </span>{o.car.mileage ? t("{0} км", o.car.mileage.toLocaleString('ru-RU')) : '—'}</div>
          <div><span>{t("Қабылдаушы:")} </span>{o.receiver?.fullName ?? '—'}</div>
          <div><span>{t("Механик:")} </span>{o.mechanic?.fullName ?? '—'}</div>
          <div><span>{t("Келу уақыты:")} </span>{dateTime(o.scheduledAt)}</div>
          <div><span>{t("Аяқталды:")} </span>{dateTime(o.completedAt)}</div>
        </div>
        <div><span style={{ color: '#666' }}>{t("Шағым:")} </span>{o.complaint}</div>
        {o.diagnosis && <div><span style={{ color: '#666' }}>{t("Диагноз:")} </span>{o.diagnosis}</div>}

        <h3 style={{ marginTop: 18 }}>{t("Жұмыстар")}</h3>
        <table>
          <thead><tr><th>№</th><th>{t("Атауы")}</th><th className="num">{t("Саны")}</th><th className="num">{t("Бағасы")}</th><th className="num">{t("Сомасы")}</th></tr></thead>
          <tbody>
            {o.services.length === 0 && <tr><td colSpan={5}>—</td></tr>}
            {o.services.map((s, i) => (
              <tr key={s.id}><td>{i + 1}</td><td>{tr(s.service.name)}</td><td className="num">{s.quantity}</td><td className="num">{money(s.price)}</td><td className="num">{money(Number(s.price) * s.quantity)}</td></tr>
            ))}
          </tbody>
        </table>

        <h3>{t("Қосалқы бөлшектер")}</h3>
        <table>
          <thead><tr><th>№</th><th>{t("Атауы")}</th><th>{t("Артикул")}</th><th className="num">{t("Саны")}</th><th className="num">{t("Бағасы")}</th><th className="num">{t("Сомасы")}</th></tr></thead>
          <tbody>
            {o.parts.length === 0 && <tr><td colSpan={6}>—</td></tr>}
            {o.parts.map((p, i) => (
              <tr key={p.id}><td>{i + 1}</td><td>{tr(p.sparePart.name)}</td><td>{p.sparePart.sku}</td><td className="num">{p.quantity} {tr(p.sparePart.unit)}</td><td className="num">{money(p.price)}</td><td className="num">{money(Number(p.price) * p.quantity)}</td></tr>
            ))}
          </tbody>
        </table>

        <div className="print-total">
          <div>{t("Жұмыстар:")} {money(o.laborTotal)}</div>
          <div>{t("Бөлшектер:")} {money(o.partsTotal)}</div>
          <div>{t("Барлығы төлеуге:")} <b>{money(o.total)}</b></div>
          {inv && <div>{inv.status === 'PAID' ? t("Төленді {0} ({1})", dateTime(inv.paidAt), PAYMENT_LABEL[inv.paymentMethod ?? ''] ?? '') : t("Төленбеген")}</div>}
          {!inv && o.approval === 'APPROVED' && <div>{t("Клиент мақұлдады:")} {dateTime(o.approvedAt)}</div>}
        </div>

        <div className="print-sign">
          <div>{t("Шебер-қабылдаушы:")} {o.receiver?.fullName ?? ''}</div>
          <div>{t("Клиент:")} {o.client?.fullName ?? ''}</div>
        </div>
        <p style={{ color: '#888', fontSize: 11, marginTop: 30 }}>{t("Жөндеу барысын онлайн бақылау: сайттағы «Онлайн бақылау», код")} {o.trackingCode}{t(". Орындалған жұмыстарға кепілдік беріледі.")}</p>
      </div>
    </div>
  );
}
