import { t } from '../i18n';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Empty, ErrorBox, Loader, PageBanner, useLoad } from '../components/ui';
import { dateTime, money, PAYMENT_LABEL } from '../labels';
import { Invoice } from '../types';

export default function InvoicesPage() {
  const { user } = useAuth();
  const { data, error, loading } = useLoad(() => api.get<Invoice[]>('/invoices'));
  const paidSum = data?.filter((i) => i.status === 'PAID').reduce((s, i) => s + Number(i.total), 0) ?? 0;
  const unpaid = data?.filter((i) => i.status === 'UNPAID').reduce((s, i) => s + Number(i.total), 0) ?? 0;

  return (
    <div>
      <PageBanner title={t("Шот-фактуралар")} />
      <div className="container page-body">
      <ErrorBox error={error} />
      {data && data.length > 0 && (
        <div className="stats">
          <div className="stat"><span>{t("Шоттар")}</span><b>{data.length}</b></div>
          <div className="stat"><span>{t("Төленген")}</span><b>{money(paidSum)}</b></div>
          <div className="stat"><span>{t("Төленбеген")}</span><b className={unpaid > 0 ? 'warn' : ''}>{money(unpaid)}</b></div>
          <div className="stat"><span>{t("Төленбеген шоттар")}</span><b>{data.filter((i) => i.status === 'UNPAID').length}</b></div>
        </div>
      )}
      {loading && !data && <Loader />}
      {data?.length === 0 && <Empty icon="file" title={t("Шоттар әлі жоқ")} />}
      {data && data.length > 0 && (
        <div className="table-wrap"><table className="table">
          <thead>
            <tr>
              <th>{t("Нөмірі")}</th>
              <th>{t("Наряд")}</th>
              <th>{t("Көлік")}</th>
              {user?.role !== 'CLIENT' && <th>{t("Клиент")}</th>}
              <th>{t("Жұмыстар")}</th>
              <th>{t("Бөлшектер")}</th>
              <th>{t("Барлығы")}</th>
              <th>{t("Шығарылды")}</th>
              <th>{t("Статус")}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((i) => (
              <tr key={i.id}>
                <td className="cell-main">{i.number}</td>
                <td>
                  <Link to={`/orders/${i.workOrderId}`}>#{i.workOrderId}</Link>
                </td>
                <td>
                  {i.workOrder?.car.brand} {i.workOrder?.car.model}
                </td>
                {user?.role !== 'CLIENT' && <td>{i.workOrder?.client?.fullName}</td>}
                <td>{money(i.laborTotal)}</td>
                <td>{money(i.partsTotal)}</td>
                <td>
                  <b>{money(i.total)}</b>
                </td>
                <td>{dateTime(i.issuedAt)}</td>
                <td>
                  {i.status === 'PAID' ? (
                    <span className="ok">{t("Төленді ·")} {PAYMENT_LABEL[i.paymentMethod ?? ''] ?? ''}</span>
                  ) : (
                    <span className="warn">{t("Төленбеген")}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      </div>
    </div>
  );
}
