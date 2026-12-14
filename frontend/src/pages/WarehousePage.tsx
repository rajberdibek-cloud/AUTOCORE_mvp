import { t, tr } from '../i18n';
import { FormEvent, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Link } from 'react-router-dom';
import { Empty, ErrorBox, Guide, Icon, ItemVisual, Loader, PageBanner, useLoad } from '../components/ui';
import { dateTime, money, MOVEMENT_LABEL, ROLE_LABEL } from '../labels';
import { SparePart, StockMovement } from '../types';

const empty = { sku: '', name: '', brand: '', category: '', carBrands: '', unit: 'дана', price: '', stockQty: '0', minQty: '0' }; // i18n-ignore (деректер мәні)

/** Қойма: қосалқы бөлшектер қалдығы, кіріс, жаңа бөлшек */
export default function WarehousePage() {
  const { user } = useAuth();
  const canEdit = user?.role === 'RECEIVER' || user?.role === 'ADMIN';
  const [tab, setTab] = useState<'stock' | 'moves'>('stock');
  const [onlyLow, setOnlyLow] = useState(false);
  const { data, error, reload, loading } = useLoad(
    () => api.get<SparePart[]>(`/spare-parts${onlyLow ? '?lowStock=true' : ''}`),
    [onlyLow],
  );
  const [form, setForm] = useState(empty);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/spare-parts', {
        ...form,
        brand: form.brand || undefined,
        category: form.category || undefined,
        carBrands: form.carBrands || undefined,
        price: Number(form.price),
        stockQty: Number(form.stockQty),
        minQty: Number(form.minQty),
      });
      setForm(empty);
      setShow(false);
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  const restock = async (p: SparePart) => {
    const q = window.prompt(t("\"{0}\" — қоймаға кіріс саны:", p.name), '1');
    if (!q) return;
    try {
      await api.post(`/spare-parts/${p.id}/restock`, { quantity: Number(q) });
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <div>
      <PageBanner
        title={t("Қойма — қосалқы бөлшектер")}
        crumb={t("Қойма")}
        action={
          <>
            <label className="inline">
              <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} /> {t("Тек аз қалғандар")}
            </label>
            {canEdit && (
              <button className="btn primary" onClick={() => setShow((v) => !v)}>
                <Icon name={show ? 'x' : 'plus'} size={16} /> {show ? t("Жабу") : t("Жаңа бөлшек")}
              </button>
            )}
          </>
        }
      />
      <div className="container page-body">
      <Guide id="warehouse" steps={[
        <>{t("Сары жолдар —")} <b>{t("аз қалған")}</b> {t("бөлшектер (минималды қалдықтан төмен).")}</>,
        <><b>{t("«Кіріс»")}</b> {t("— жеткізушіден келген бөлшекті қосу.")}</>,
        <>{t("Жөндеу басталғанда бөлшектер")} <b>{t("автоматты түрде")}</b> {t("есептен шығарылады — «Қозғалыс» қойындысында көрінеді.")}</>,
      ]} />
      <div className="chips" style={{ marginBottom: 16 }}>
        <button className={`chip ${tab === 'stock' ? 'on' : ''}`} onClick={() => setTab('stock')}>{t("Қалдықтар")}</button>
        <button className={`chip ${tab === 'moves' ? 'on' : ''}`} onClick={() => setTab('moves')}>{t("Қозғалыс (кіріс / шығыс)")}</button>
      </div>
      {tab === 'moves' ? <Movements /> : <>
      <ErrorBox error={error || msg} />
      {data && !onlyLow && data.length > 0 && (
        <div className="stats">
          <div className="stat"><span>{t("Позициялар")}</span><b>{data.length}</b></div>
          <div className="stat"><span>{t("Барлық қалдық")}</span><b>{data.reduce((s, p) => s + p.stockQty, 0)}</b></div>
          <div className="stat"><span>{t("Аз қалғандар")}</span><b className="warn">{data.filter((p) => p.stockQty <= p.minQty).length}</b></div>
          <div className="stat"><span>{t("Қойма құны")}</span><b>{money(data.reduce((s, p) => s + Number(p.price) * p.stockQty, 0))}</b></div>
        </div>
      )}

      {show && (
        <form className="card grid-form" onSubmit={create}>
          <label>
            {t("Артикул*")}
            <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
          </label>
          <label>
            {t("Атауы*")}
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <label>
            {t("Бренд")}
            <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
          </label>
          <label>
            {t("Санаты")}
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder={t("Сүзгілер")} />
          </label>
          <label>
            {t("Сәйкес маркалар")}
            <input value={form.carBrands} onChange={(e) => setForm({ ...form, carBrands: e.target.value })} placeholder="Toyota, Lexus" />
          </label>
          <label>
            {t("Өлшем бірлігі")}
            <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </label>
          <label>
            {t("Бағасы (₸)*")}
            <input type="number" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          </label>
          <label>
            {t("Бастапқы қалдық")}
            <input type="number" min={0} value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
          </label>
          <label>
            {t("Минималды қалдық")}
            <input type="number" min={0} value={form.minQty} onChange={(e) => setForm({ ...form, minQty: e.target.value })} />
          </label>
          <div className="form-actions">
            <button className="btn primary">{t("Сақтау")}</button>
          </div>
        </form>
      )}

      {loading && !data && <Loader />}
      {data?.length === 0 && <Empty title={onlyLow ? t("Аз қалған бөлшектер жоқ") : t("Қойма бос")} />}
      {data && data.length > 0 && (
      <div className="table-wrap"><table className="table">
        <thead>
          <tr>
            <th>{t("Артикул")}</th>
            <th>{t("Атауы")}</th>
            <th>{t("Санат / бренд")}</th>
            <th>{t("Бағасы")}</th>
            <th>{t("Қалдық")}</th>
            {canEdit && <th />}
          </tr>
        </thead>
        <tbody>
          {data?.map((p) => (
            <tr key={p.id} className={p.stockQty <= p.minQty ? 'low' : ''}>
              <td className="muted">{p.sku}</td>
              <td><div className="part-cell"><ItemVisual name={`${tr(p.name)} ${p.sku}`} small /><span className="cell-main">{tr(p.name)}</span></div></td>
              <td>{tr(p.category)}<div className="muted small">{p.brand ?? '—'}</div></td>
              <td>{money(p.price)}</td>
              <td>
                <div className="stock">
                  <span><b>{p.stockQty}</b> {tr(p.unit)}{p.stockQty <= p.minQty && <span className="warn small"> {t("· аз қалды (мин.")} {p.minQty})</span>}</span>
                  <span className="stock-bar"><i className={p.stockQty <= p.minQty ? 'low' : ''} style={{ width: `${Math.min(100, (p.stockQty / Math.max(1, p.minQty * 4)) * 100)}%` }} /></span>
                </div>
              </td>
              {canEdit && (
                <td>
                  <button className="btn sm" onClick={() => restock(p)}>
                    <Icon name="plus" size={14} /> {t("Кіріс")}
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table></div>
      )}
      </>}
      </div>
    </div>
  );
}

function Movements() {
  const { data, error, loading } = useLoad(() => api.get<StockMovement[]>('/spare-parts/movements'));
  return (
    <>
      <ErrorBox error={error} />
      {loading && <Loader />}
      {data && (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>{t("Уақыты")}</th><th>{t("Түрі")}</th><th>{t("Бөлшек")}</th><th>{t("Саны")}</th><th>{t("Наряд")}</th><th>{t("Кім")}</th><th>{t("Түсініктеме")}</th></tr></thead>
          <tbody>
            {data.map((m) => (
              <tr key={m.id}>
                <td>{dateTime(m.createdAt)}</td>
                <td><span className={m.type === 'OUT' ? 'warn' : 'ok'}>{MOVEMENT_LABEL[m.type]}</span></td>
                <td className="cell-main">{tr(m.sparePart.name)}<div className="muted small">{m.sparePart.sku}</div></td>
                <td><b>{m.type === 'OUT' ? '−' : '+'}{m.quantity}</b> {tr(m.sparePart.unit)}</td>
                <td>{m.workOrder ? <Link to={`/orders/${m.workOrder.id}`}>#{m.workOrder.id}</Link> : '—'}</td>
                <td>{m.user ? <>{m.user.fullName}<div className="muted small">{ROLE_LABEL[m.user.role]}</div></> : '—'}</td>
                <td className="muted">{tr(m.comment)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}
