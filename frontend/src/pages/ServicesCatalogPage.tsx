import { t, tr } from '../i18n';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Empty, ErrorBox, Icon, itemIcon, Loader, PageBanner, useLoad } from '../components/ui';
import { money } from '../labels';
import { Service } from '../types';

/** Ашық прайс-парақ: орталық қызметтері мен бағалары */
export default function ServicesCatalogPage() {
  const { user } = useAuth();
  const { data, error, loading } = useLoad(() => api.get<Service[]>('/services'));
  const groups = (data ?? []).reduce<Record<string, Service[]>>((acc, s) => ((acc[s.category] ??= []).push(s), acc), {});
  const canBook = !user || user.role === 'CLIENT';
  const isStaff = user?.role === 'ADMIN' || user?.role === 'RECEIVER';

  return (
    <div>
      <PageBanner
        title={t("Қызметтер мен бағалар")}
        action={isStaff ? <Link to="/admin/services" className="btn primary"><Icon name="settings" size={16} />{t("Бағаларды өзгерту")}</Link> : <Link to="/booking" className="btn primary"><Icon name="calendar" size={16} />{t("Онлайн жазылу")}</Link>}
      />
      <div className="container page-body">
        <div className="hint">
          <Icon name="info" />
          <span>{t("Бағалар — жұмыс құны (теңгемен). Қосалқы бөлшектер бөлек есептеледі. Нақты смета диагностикадан кейін бекітіледі — сіздің келісіміңізсіз жөндеу басталмайды.")}</span>
        </div>
        <ErrorBox error={error} />
        {loading && <Loader />}
        {data?.length === 0 && <Empty icon="wrench" title={t("Қызметтер әлі қосылмаған")} />}
        <div className="price-list">
          {Object.entries(groups).map(([cat, list]) => (
            <section key={tr(cat)} className="price-group">
              <h3><span className="half-dot" />{tr(cat)}</h3>
              {list.map((s) => (
                <div key={s.id} className="price-row">
                  <div className="order-car">
                    <span className="item-visual item-visual-sm"><Icon name={itemIcon(s.name)} size={24} stroke={1.4} /></span>
                    <div>
                      <div className="cell-main">{tr(s.name)}</div>
                      <div className="muted">{tr(s.description) || '—'} · ~{s.durationMin} {t("мин")}</div>
                    </div>
                  </div>
                  <b className="price price-red">{money(s.price)}</b>
                  {canBook && <Link to={`/booking?service=${s.id}`} className="btn sm">{t("Жазылу")}</Link>}
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
