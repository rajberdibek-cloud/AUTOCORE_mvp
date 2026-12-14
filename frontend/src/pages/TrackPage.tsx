import { t, tr } from '../i18n';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { ErrorBox, FlowSteps, Icon, Loader, PageBanner, ProgressBar, StatusBadge, Timeline } from '../components/ui';
import { dateTime, money } from '../labels';
import { Tracking } from '../types';

/** Онлайн бақылау: тіркелусіз, бақылау коды + мемлекеттік нөмір */
export default function TrackPage() {
  const { code: codeParam } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(codeParam ?? '');
  const [plate, setPlate] = useState(params.get('plate') ?? '');
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState<Date | null>(null);

  const load = async (c: string, p: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      setData(await api.get<Tracking>(`/tracking/${encodeURIComponent(c.trim())}?plate=${encodeURIComponent(p)}`));
      setError(null);
      setUpdated(new Date());
    } catch (e) {
      setData(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (codeParam && params.get('plate')) load(codeParam, params.get('plate')!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Әр 15 секунд сайын жаңарту
  useEffect(() => {
    if (!data || data.status === 'CLOSED' || data.status === 'CANCELLED') return;
    const t = setInterval(() => load(data.trackingCode, plate, true), 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.trackingCode, data?.status]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/track/${encodeURIComponent(code.trim().toUpperCase())}?plate=${encodeURIComponent(plate)}`, { replace: true });
    load(code, plate);
  };

  return (
    <div>
      <PageBanner title={t("Жөндеуді онлайн бақылау")} crumb={t("Онлайн бақылау")} />
      <div className="container page-body">
        <form className="card" onSubmit={submit}>
          <h3>{t("Көлігіңіз қай кезеңде?")}</h3>
          <p className="muted small">{t("Бақылау коды жазылу кезінде беріледі (мысалы")} <span className="code">AC-7K2M9Q</span>{t("). Ол «Менің жазылуларым» бетінде де көрсетілген.")}</p>
          <div className="track-form">
            <label>
              {t("Бақылау коды")}
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AC-XXXXXX" required />
            </label>
            <label>
              {t("Мемлекеттік нөмір")}
              <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="777 AAA 02" required />
            </label>
            <button className="btn primary lg" disabled={loading}>{loading && <span className="spin" />}<Icon name="search" size={16} />{t("Тексеру")}</button>
          </div>
        </form>

        <ErrorBox error={error} />
        {loading && !data && <Loader />}
        {data && (
          <>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <h2 style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                {data.car.brand} {data.car.model} <span className="plate">{data.car.plateNumber}</span> <StatusBadge status={data.status} />
              </h2>
              {updated && <span className="live">{data.status !== 'CLOSED' && data.status !== 'CANCELLED' && <><i />{t("Онлайн ·")}</>} {t("Жаңартылды:")} {updated.toLocaleTimeString('ru-RU')}</span>}
            </div>
            <FlowSteps status={data.status} />
            {data.status === 'ESTIMATED' && (
              <div className="hint"><Icon name="info" />
                {data.approval === 'APPROVED' ? t("Смета мақұлданды — жөндеу жақын арада басталады.") : data.approval === 'REJECTED' ? t("Смета қайта қаралуда.") : t("Смета дайын — клиенттің келісімін күтуде. Жеке кабинетте мақұлдауға болады.")}
              </div>
            )}
            <div className="grid-2">
              <div className="card">
                <h3>{t("Жөндеу барысы")}</h3>
                <ProgressBar value={data.progress} />
                <dl className="info">
                  <dt>{t("Келу уақыты")}</dt><dd>{dateTime(data.scheduledAt)}</dd>
                  <dt>{t("Механик")}</dt><dd>{data.mechanic ?? '—'}</dd>
                  <dt>{t("Жөндеу басталды")}</dt><dd>{dateTime(data.startedAt)}</dd>
                  <dt>{t("Аяқталды")}</dt><dd>{dateTime(data.completedAt)}</dd>
                  <dt>{t("Шағым")}</dt><dd>{data.complaint}</dd>
                  <dt>{t("Диагноз")}</dt><dd>{data.diagnosis || <span className="muted">{t("Әзірге жоқ")}</span>}</dd>
                </dl>
                <h4>{t("Жұмыстар")}</h4>
                {data.services.length === 0 ? <p className="muted">{t("Смета диагностикадан кейін құрылады.")}</p> : (
                  <ul className="timeline" style={{ borderLeftColor: 'transparent', paddingLeft: 0 }}>
                    {data.services.map((s) => (
                      <li key={s.id} style={{ padding: '4px 0', display: 'flex', justifyContent: 'space-between', gap: 10 }} className="no-dot">
                        <span>{s.isDone ? <span className="ok">✓</span> : <span className="muted">○</span>} {tr(s.name)}</span>
                        <b>{money(Number(s.price) * s.quantity)}</b>
                      </li>
                    ))}
                  </ul>
                )}
                {data.parts.length > 0 && <>
                  <h4>{t("Бөлшектер")}</h4>
                  {data.parts.map((p) => (
                    <div key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                      <span>{tr(p.name)} × {p.quantity} {tr(p.unit)}</span><b>{money(Number(p.price) * p.quantity)}</b>
                    </div>
                  ))}
                </>}
                <div className="totals" style={{ marginTop: 16 }}>
                  <div className="total">{t("Смета:")} <b>{money(data.total)}</b></div>
                </div>
                {data.invoice && (
                  <p className={data.invoice.status === 'PAID' ? 'ok' : 'warn'}>
                    {t("Шот")} {data.invoice.number}: {data.invoice.status === 'PAID' ? t("төленді") : t("төлеуді күтуде")}
                  </p>
                )}
              </div>
              <div className="card">
                <h3>{t("Оқиғалар")}</h3>
                <Timeline logs={data.statusLogs} />
                <p className="muted small">{t("Толық ақпарат пен шоттар —")} <Link to="/login" className="ok">{t("жеке кабинетте")}</Link>.</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
