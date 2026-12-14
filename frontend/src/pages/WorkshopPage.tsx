import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Guide, Icon, IconName, Loader, PageBanner, ProgressBar, StatusBadge, useLoad } from '../components/ui';
import { t } from '../i18n';
import { BODY_LABEL, SPECIALTY_ICON, SPECIALTY_LABEL, timeOnly, WEEKDAYS, WEEK_ORDER } from '../labels';
import { Workshop, WorkshopOrder } from '../types';

const REFRESH_MS = 10_000;

/**
 * «Цех» — жалпы табло: 6 бокста не болып жатыр, қай механик бос/бос емес,
 * бүгін қабылдауды күтетін жазылулар және алып кетуге дайын көліктер.
 * Цехтегі теледидарға немесе қабылдаушының екінші мониторына шығаруға арналған.
 */
export default function WorkshopPage() {
  const { user } = useAuth();
  const { data, error, reload } = useLoad(() => api.get<Workshop>('/workshop'));
  const [tick, setTick] = useState(new Date());

  useEffect(() => {
    const id = setInterval(async () => {
      await reload();
      setTick(new Date());
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [reload]);

  const isMechanic = user?.role === 'MECHANIC';
  const canOpen = (o: WorkshopOrder) => !isMechanic || o.mechanicId === user?.id;

  return (
    <div>
      <PageBanner
        title={t("Цех")}
        action={
          <span className="live"><i />{t("Онлайн ·")} {t("Жаңартылды:")} {tick.toLocaleTimeString('ru-RU')}</span>
        }
      />
      <div className="container page-body">
        <Guide
          id="workshop"
          steps={[
            <>{t("Жоғарыда —")} <b>{t("6 бокс")}</b>{t(": қай көлік, қай механик, жөндеу қай кезеңде.")}</>,
            <>{t("Төменде — механиктер:")} <b className="ok">{t("бос")}</b>, <b className="warn">{t("жұмыста")}</b> {t("немесе демалыста.")}</>,
            <>{t("Экран әр 10 секунд сайын өзі жаңарады — оны цехтегі теледидарға шығаруға болады.")}</>,
          ]}
        />
        <ErrorBox error={error} />
        {!data ? <Loader /> : (
          <>
            <div className="stats">
              <div className="stat"><span>{t("Бос емес бокстар")}</span><b>{data.summary.busyBays} / {data.summary.totalBays}</b></div>
              <div className="stat"><span>{t("Жұмыстағы механиктер")}</span><b>{data.mechanics.filter((m) => m.status === 'BUSY').length} / {data.mechanics.filter((m) => m.status !== 'OFF').length}</b></div>
              <div className="stat"><span>{t("Бүгін қабылдауды күтуде")}</span><b>{data.summary.waiting}</b></div>
              <div className="stat"><span>{t("Алып кетуге дайын")}</span><b className="ok">{data.summary.ready}</b></div>
            </div>

            <div className="bays">
              {data.bays.map(({ bay, order: o }) => {
                const body = o ? (
                  <>
                    <div className="bay-head">
                      <b>{t("{0}-бокс", bay)}</b>
                      {o.status === 'ESTIMATED' && o.approval !== 'APPROVED'
                        ? <span className="badge" style={{ ['--c' as string]: '#8b5cf6' }}><i />{t("Келісім күтуде")}</span>
                        : <StatusBadge status={o.status} />}
                    </div>
                    <div className="bay-car">
                      <span className="item-visual item-visual-sm"><Icon name="car" size={24} stroke={1.3} /></span>
                      <div>
                        <div className="cell-main">{o.car.brand} {o.car.model}</div>
                        <span className="plate" style={{ fontSize: 10.5, padding: '1px 6px' }}>{o.car.plateNumber}</span>
                        {o.car.bodyType && <span className="muted small"> · {BODY_LABEL[o.car.bodyType]}</span>}
                      </div>
                    </div>
                    <div className="bay-mech">
                      <Icon name="user" size={14} /> {o.mechanic?.fullName ?? t("Механик тағайындалмаған")}
                      {o.mechanic?.specialties?.length ? <span className="muted"> · {o.mechanic.specialties.map((s) => SPECIALTY_LABEL[s]).join(', ')}</span> : null}
                    </div>
                    <ProgressBar value={o.progress ?? 0} />
                    <div className="muted small">
                      {o.works ? t("{0} / {1} жұмыс орындалды", o.done, o.works) : t("Диагностика жүріп жатыр")}
                      {o.startedAt && <> · {t("басталды")} {timeOnly(o.startedAt)}</>}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bay-head"><b>{t("{0}-бокс", bay)}</b><span className="badge" style={{ ['--c' as string]: '#3fb950' }}><i />{t("Бос")}</span></div>
                    <div className="bay-free"><Icon name="check" size={28} /><span>{t("Келесі көлікті қабылдауға дайын")}</span></div>
                  </>
                );
                return o && canOpen(o)
                  ? <Link key={bay} to={`/orders/${o.id}`} className="bay card">{body}</Link>
                  : <div key={bay} className={`bay card ${o ? '' : 'bay-empty'}`}>{body}</div>;
              })}
            </div>

            {data.unplaced.length > 0 && (
              <div className="alert info"><Icon name="info" size={16} />{t("Бокс берілмеген жұмыстар:")} {data.unplaced.map((o) => `#${o.id} ${o.car.brand} ${o.car.model}`).join(', ')}</div>
            )}

            <h2 className="ws-title">{t("Механиктер")}</h2>
            <div className="mechs">
              {data.mechanics.map((m) => (
                <div key={m.id} className={`mech mech-${m.status}`}>
                  <span className="mech-dot" />
                  <div style={{ minWidth: 0 }}>
                    <b>{m.fullName}</b>
                    <div className="mech-spec">
                      {m.specialties.map((s) => (
                        <span key={s} title={SPECIALTY_LABEL[s]}><Icon name={(SPECIALTY_ICON[s] ?? 'wrench') as IconName} size={13} />{SPECIALTY_LABEL[s]}</span>
                      ))}
                    </div>
                    <div className="small">
                      {m.status === 'BUSY' ? <span className="warn">{t("Жұмыста")} · {m.bays.map((b) => t("{0}-бокс", b)).join(', ')}</span>
                        : m.status === 'OFF' ? <span className="muted">{t("Бүгін демалыс")}</span>
                        : <span className="ok">{t("Бос")}</span>}
                    </div>
                    <div className="week">
                      {WEEK_ORDER.map((d, i) => <i key={d} className={m.workDays.includes(d) ? 'on' : ''} title={WEEKDAYS[i]}>{WEEKDAYS[i]}</i>)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid-2e" style={{ marginTop: 22 }}>
              <div className="card">
                <h3>{t("Бүгін қабылдауды күтуде")}</h3>
                {data.queue.length === 0 ? <p className="muted">{t("Бүгін басқа жазылу жоқ")}</p> : (
                  <table className="table"><tbody>
                    {data.queue.map((o) => (
                      <tr key={o.id}>
                        <td className="cell-main">{timeOnly(o.scheduledAt)}</td>
                        <td>{isMechanic ? <>{o.car.brand} {o.car.model}</> : <Link to={`/orders/${o.id}`}>{o.car.brand} {o.car.model}</Link>}<div className="muted small">{o.car.plateNumber}</div></td>
                        <td className="muted">{o.client?.fullName}</td>
                      </tr>
                    ))}
                  </tbody></table>
                )}
              </div>
              <div className="card">
                <h3>{t("Алып кетуге дайын (тұрақта)")}</h3>
                {data.ready.length === 0 ? <p className="muted">{t("Дайын көлік жоқ")}</p> : (
                  <table className="table"><tbody>
                    {data.ready.map((o) => (
                      <tr key={o.id}>
                        <td>{isMechanic ? <>{o.car.brand} {o.car.model}</> : <Link to={`/orders/${o.id}`}>{o.car.brand} {o.car.model}</Link>}<div className="muted small">{o.car.plateNumber}</div></td>
                        <td className="muted">{o.client?.fullName}<div className="small">{o.client?.phone}</div></td>
                        <td>{o.invoice?.status === 'PAID' ? <span className="ok">{t("Төленді")}</span> : <span className="warn">{o.invoice ? t("Төлеуді күтуде") : t("Шот шығарылмаған")}</span>}</td>
                      </tr>
                    ))}
                  </tbody></table>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
