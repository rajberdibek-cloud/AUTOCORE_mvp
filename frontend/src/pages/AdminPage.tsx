import { t, tr } from '../i18n';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Bars, ErrorBox, HBars, Icon, IconName, Loader, PageBanner, StatusBadge, useLoad } from '../components/ui';
import { money, MONTHS, SPECIALTY_LABEL, STATUS_LABEL, WEEKDAYS_FULL } from '../labels';
import { Stats } from '../types';

const short = (n: number) => (n >= 1e6 ? t("{0}М", (n / 1e6).toFixed(1)) : n >= 1e3 ? t("{0}к", Math.round(n / 1e3)) : String(n));

/** Әкімші панелі: статистика және жедел көрсеткіштер */
export default function AdminPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api.get<Stats>('/stats'));

  const KPI: { icon: IconName; label: string; value: (s: Stats) => string; sub?: (s: Stats) => string }[] = [
    { icon: 'card', label: t("Жалпы түсім"), value: (s) => money(s.kpi.revenue), sub: (s) => t("осы айда {0}", money(s.kpi.revenueMonth)) },
    { icon: 'file', label: t("Белсенді нарядтар"), value: (s) => String(s.kpi.activeOrders), sub: (s) => t("барлығы {0}", s.kpi.ordersTotal) },
    { icon: 'calendar', label: t("Бүгінгі жазылу"), value: (s) => String(s.kpi.todayBookings), sub: (s) => t("болдырмау {0}%", s.kpi.cancelRate) },
    { icon: 'users', label: t("Клиенттер"), value: (s) => String(s.kpi.clients), sub: (s) => t("орташа чек {0} · ★ {1} ({2} пікір)", money(s.kpi.avgCheck), s.kpi.rating ?? '—', s.kpi.reviews) },
  ];

  return (
    <div>
      <PageBanner
        title={user?.role === 'ADMIN' ? t("Әкімші панелі") : t("Статистика")}
        crumb={t("Статистика")}
        action={<button className="btn sm" onClick={reload}><Icon name="refresh" size={14} />{t("Жаңарту")}</button>}
      />
      <div className="container page-body">
        <ErrorBox error={error} />
        {loading && !data && <Loader />}
        {data && (
          <>
            <div className="kpis">
              {KPI.map((k) => (
                <div key={k.label} className="kpi">
                  <span className="kpi-ic"><Icon name={k.icon} size={22} /></span>
                  <div><span>{k.label}</span><b>{k.value(data)}</b>{k.sub && <em>{k.sub(data)}</em>}</div>
                </div>
              ))}
            </div>

            <div className="grid-2e">
              <div className="card">
                <h3>{t("Түсім — соңғы 6 ай")}</h3>
                <Bars
                  items={data.months.map((m) => ({ label: MONTHS[Number(m.month.slice(5)) - 1].slice(0, 3), value: m.revenue, hint: t("{0}: {1}, {2} наряд", m.month, money(m.revenue), m.orders) }))}
                  format={short}
                  accent={(i) => i === data.months.length - 1}
                />
              </div>
              <div className="card">
                <h3>{t("Алдағы 14 күндегі жүктеме")}</h3>
                {data.upcoming.map((d) => {
                  const pct = d.capacity ? Math.round((d.count / d.capacity) * 100) : 0;
                  const wd = WEEKDAYS_FULL[new Date(`${d.date}T12:00:00`).getDay()].slice(0, 3);
                  return (
                    <div key={d.date} className="load-row">
                      <span className="muted">{d.date.slice(8)}.{d.date.slice(5, 7)} {wd}</span>
                      <div className="hbar-track"><i className={pct >= 100 ? 'full' : pct >= 60 ? 'mid' : 'low'} style={{ width: `${d.capacity ? Math.min(100, pct) : 0}%` }} /></div>
                      <span className="small">{d.capacity ? `${d.count}/${d.capacity}` : t("демалыс")}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid-3">
              <div className="card">
                <h3>{t("Танымал қызметтер")}</h3>
                <HBars items={data.topServices.map((s) => ({ label: tr(s.name), value: s.count, sub: money(s.revenue) }))} format={(v) => t("{0} рет", v)} />
              </div>
              <div className="card">
                <h3>{t("Нарядтар статусы")}</h3>
                <div className="hbars">
                  {data.byStatus.map((s) => (
                    <div key={s.status} className="row" style={{ justifyContent: 'space-between' }}>
                      <StatusBadge status={s.status} /><b title={STATUS_LABEL[s.status]}>{s.count}</b>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <h3>{t("Механиктер жүктемесі")}</h3>
                <HBars items={data.mechanics.map((m) => ({ label: `${m.fullName} · ${m.specialties.map((x) => SPECIALTY_LABEL[x]).join(', ')}`, value: m.done, sub: t("қазір жұмыста: {0} · рейтинг ★ {1}", m.active, m.rating ?? '—') }))} format={(v) => t("{0} дайын", v)} />
              </div>
            </div>

            <div className="grid-2e">
              <div className="card">
                <h3>{t("Клиенттердің көлік маркалары")}</h3>
                <Bars items={data.carBrands.map((b) => ({ label: b.brand, value: b.count }))} accent={(i) => i === 0} />
              </div>
              <div className="card">
                <h3 className="row" style={{ justifyContent: 'space-between' }}>
                  {t("Қоймада аз қалғандар")} <Link to="/warehouse" className="btn sm">{t("Қойма")} <Icon name="arrow" size={14} /></Link>
                </h3>
                {data.lowStock.length === 0 ? <p className="ok">{t("Барлық бөлшек жеткілікті")}</p> : (
                  <table className="table">
                    <tbody>
                      {data.lowStock.map((p) => (
                        <tr key={p.id} className="low">
                          <td className="cell-main">{tr(p.name)}<div className="muted small">{p.sku}</div></td>
                          <td><b className={p.stockQty === 0 ? 'warn' : ''}>{p.stockQty}</b> {t("/ мин.")} {p.minQty} {tr(p.unit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="row">
              <Link to="/schedule" className="btn"><Icon name="calendar" size={16} />{t("Бүгінгі кесте")}</Link>
              <Link to="/crm" className="btn"><Icon name="users" size={16} />CRM</Link>
              <Link to="/admin/services" className="btn"><Icon name="tag" size={16} />{t("Бағаларды басқару")}</Link>
              {user?.role === 'ADMIN' && <Link to="/admin/users" className="btn"><Icon name="lock" size={16} />{t("Аккаунттар")}</Link>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
