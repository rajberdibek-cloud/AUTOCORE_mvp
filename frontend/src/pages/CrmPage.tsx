import { t, tr } from '../i18n';
import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Empty, ErrorBox, Guide, Icon, Loader, Modal, PageBanner, StatusBadge, useLoad } from '../components/ui';
import { dateOnly, dateTime, money, ROLE_LABEL } from '../labels';
import { CrmClient, CrmClientDetail } from '../types';

const SEGMENTS = ['', 'VIP', 'Тұрақты', 'Жаңа'] as const; // i18n-ignore (деректер мәні)
type Sort = 'name' | 'spent' | 'visits' | 'next';

/** CRM: клиенттер базасы, сегменттер, тарих және жазбалар */
export default function CrmPage() {
  const { data, error, loading, reload } = useLoad(() => api.get<CrmClient[]>('/crm/clients'));
  const [q, setQ] = useState('');
  const [segment, setSegment] = useState<(typeof SEGMENTS)[number]>('');
  const [sort, setSort] = useState<Sort>('spent');
  const [openId, setOpenId] = useState<number | null>(null);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase().replace(/\s+/g, '');
    const list = (data ?? []).filter((c) =>
      (!segment || c.segment === segment) &&
      (!n || [c.fullName, c.email, c.phone, ...c.cars.map((x) => x.plateNumber + x.brand + x.model)].some((v) => (v ?? '').toLowerCase().replace(/\s+/g, '').includes(n))),
    );
    const by: Record<Sort, (a: CrmClient, b: CrmClient) => number> = {
      name: (a, b) => a.fullName.localeCompare(b.fullName),
      spent: (a, b) => b.spent - a.spent,
      visits: (a, b) => b.visits - a.visits,
      next: (a, b) => (a.nextVisit ?? '9').localeCompare(b.nextVisit ?? '9'),
    };
    return [...list].sort(by[sort]);
  }, [data, q, segment, sort]);

  const totals = useMemo(() => ({
    vip: data?.filter((c) => c.segment === 'VIP').length ?? 0,
    upcoming: data?.filter((c) => c.nextVisit).length ?? 0,
    revenue: data?.reduce((s, c) => s + c.spent, 0) ?? 0,
  }), [data]);

  return (
    <div>
      <PageBanner title={t("CRM — клиенттер базасы")} crumb="CRM" />
      <div className="container page-body">
        <Guide
          id="crm"
          steps={[
            <>{t("Клиентті")} <b>{t("аты, телефоны немесе көлік нөмірі")}</b> {t("бойынша іздеңіз.")}</>,
            <>{t("Жолды басыңыз — көліктері, барлық нарядтары және")} <b>{t("жазбалар")}</b> {t("ашылады.")}</>,
            <>{t("Сегменттер:")} <b>VIP</b> {t("(4+ келу немесе 150 000 ₸+),")} <b>{t("Тұрақты")}</b> {t("(2+ келу),")} <b>{t("Жаңа")}</b>.</>,
          ]}
        />
        <ErrorBox error={error} />
        {data && (
          <div className="stats">
            <div className="stat"><span>{t("Клиенттер")}</span><b>{data.length}</b></div>
            <div className="stat"><span>{t("VIP клиенттер")}</span><b>{totals.vip}</b></div>
            <div className="stat"><span>{t("Алдағы жазылуы бар")}</span><b>{totals.upcoming}</b></div>
            <div className="stat"><span>{t("Жалпы түсім")}</span><b>{money(totals.revenue)}</b></div>
          </div>
        )}
        <div className="toolbar">
          <div className="chips">
            {SEGMENTS.map((s) => (
              <button key={s} className={`chip ${segment === s ? 'on' : ''}`} onClick={() => setSegment(s)}>{s ? tr(s) : t("Барлығы")}</button>
            ))}
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ width: 'auto', minHeight: 32 }} aria-label={t("Сұрыптау")}>
              <option value="spent">{t("Түсім бойынша")}</option>
              <option value="visits">{t("Келу саны бойынша")}</option>
              <option value="next">{t("Келесі жазылу бойынша")}</option>
              <option value="name">{t("Аты бойынша")}</option>
            </select>
          </div>
          <div className="search-inline">
            <Icon name="search" size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Аты, телефон, нөмір...")} />
          </div>
        </div>
        {loading && !data && <Loader />}
        {data && shown.length === 0 && <Empty icon="users" title={t("Клиент табылмады")} />}
        {shown.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>{t("Клиент")}</th><th>{t("Байланыс")}</th><th>{t("Көліктер")}</th><th>{t("Келу")}</th><th>{t("Түсім")}</th><th>{t("Соңғы келу")}</th><th>{t("Келесі жазылу")}</th><th>{t("Сегмент")}</th></tr>
              </thead>
              <tbody>
                {shown.slice(0, 150).map((c) => (
                  <tr key={c.id} className="clickable" onClick={() => setOpenId(c.id)}>
                    <td className="cell-main">{c.fullName}{c.notes > 0 && <span className="muted small"> · 📝{c.notes}</span>}</td>
                    <td><div>{c.phone ?? '—'}</div><div className="muted small">{c.email}</div></td>
                    <td><div className="mini-cars">{c.cars.map((x) => <span key={x.id} className="plate" title={`${x.brand} ${x.model}`}>{x.plateNumber}</span>)}</div></td>
                    <td>{c.visits}{c.cancelled > 0 && <span className="muted small"> (−{c.cancelled})</span>}</td>
                    <td className="cell-main">{money(c.spent)}</td>
                    <td>{dateOnly(c.lastVisit)}</td>
                    <td>{c.nextVisit ? <span className="ok">{dateTime(c.nextVisit)}</span> : <span className="muted">—</span>}</td>
                    <td><span className={`seg ${tr(c.segment)}`}>{tr(c.segment)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {openId && <ClientCard id={openId} onClose={() => { setOpenId(null); reload(); }} />}
    </div>
  );
}

function ClientCard({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, error, reload } = useLoad(() => api.get<CrmClientDetail>(`/crm/clients/${id}`), [id]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const addNote = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/crm/clients/${id}/notes`, { text });
      setText('');
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal wide title={data?.fullName ?? t("Клиент")} sub={data && <>{data.phone ?? '—'} · {data.email} {t("· тіркелді")} {dateOnly(data.createdAt)}</>} onClose={onClose}>
      <ErrorBox error={error} />
      {!data ? <Loader /> : (
        <>
          <div className="stats" style={{ marginBottom: 0 }}>
            <div className="stat"><span>{t("Көліктер")}</span><b>{data.cars.length}</b></div>
            <div className="stat"><span>{t("Нарядтар")}</span><b>{data.orders.length}</b></div>
            <div className="stat"><span>{t("Түсім")}</span><b>{money(data.spent)}</b></div>
            <div className="stat"><span>{t("Жазбалар")}</span><b>{data.notes.length}</b></div>
          </div>
          <div>
            <h4>{t("Көліктер")}</h4>
            <div className="mini-cars">
              {data.cars.map((c) => <span key={c.id} className="role-pill">{c.brand} {c.model} · {c.plateNumber}{c.mileage ? t(" · {0} км", c.mileage.toLocaleString('ru-RU')) : ''}</span>)}
            </div>
          </div>
          <div>
            <h4>{t("Нарядтар тарихы")}</h4>
            <div className="table-wrap" style={{ maxHeight: 260, overflow: 'auto', marginBottom: 0 }}>
              <table className="table">
                <tbody>
                  {data.orders.map((o) => (
                    <tr key={o.id}>
                      <td><Link to={`/orders/${o.id}`}>#{o.id}</Link></td>
                      <td>{dateTime(o.scheduledAt)}</td>
                      <td>{o.car.brand} {o.car.model}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="cell-main">{money(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h4>{t("Жазбалар (тек қызметкерлерге көрінеді)")}</h4>
            <form className="row" onSubmit={addNote} style={{ marginBottom: 10 }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Мысалы: түпнұсқа бөлшектерді қалайды")} style={{ flex: 1 }} minLength={2} required />
              <button className="btn primary" disabled={busy}><Icon name="plus" size={15} />{t("Қосу")}</button>
            </form>
            <div className="notes">
              {data.notes.length === 0 && <p className="muted">{t("Жазба жоқ")}</p>}
              {data.notes.map((n) => (
                <div key={n.id} className="note">{n.text}<div className="note-meta">{n.author.fullName} · {ROLE_LABEL[n.author.role]} · {dateTime(n.createdAt)}</div></div>
              ))}
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
