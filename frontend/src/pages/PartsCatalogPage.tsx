import { t, tr } from '../i18n';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { CAR_BRANDS } from '../config';
import { Empty, ErrorBox, Icon, ItemVisual, Loader, PageBanner, useLoad } from '../components/ui';
import { money } from '../labels';
import { SparePart } from '../types';

/** Қосалқы бөлшектер каталогы (барлығына ашық) */
export default function PartsCatalogPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [onlyStock, setOnlyStock] = useState(false);
  const { data, error, loading } = useLoad(() => api.get<SparePart[]>('/spare-parts'));
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    (data ?? []).forEach((p) => m.set(p.category, (m.get(p.category) ?? 0) + 1));
    return [...m.entries()].sort();
  }, [data]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (data ?? []).filter((p) =>
      (!category || p.category === category) &&
      (!brand || (p.carBrands ?? '').toLowerCase().includes(brand.toLowerCase()) || /барлық/i.test(p.carBrands ?? '')) &&
      (!onlyStock || p.stockQty > 0) &&
      (!n || [p.name, p.sku, p.brand].some((v) => (v ?? '').toLowerCase().includes(n))),
    );
  }, [data, q, category, brand, onlyStock]);

  const isStaff = user && user.role !== 'CLIENT';

  return (
    <div>
      <PageBanner title={t("Қосалқы бөлшектер каталогы")} crumb={t("Бөлшектер")}
        action={isStaff ? <Link to="/warehouse" className="btn primary"><Icon name="box" size={16} />{t("Қоймаға өту")}</Link> : undefined} />
      <div className="container page-body">
        <div className="hint">
          <Icon name="info" />
          <span>{t("Бөлшектерді біз жөндеу кезінде орнатамыз — бөлек сатылмайды. Қажетті бөлшек сметаға қосылып, қоймадан резервке қойылады.")}</span>
        </div>
        <ErrorBox error={error} />
        <div className="catalog">
          <aside>
            <div className="side-filter card" style={{ padding: 10 }}>
              <button className={!category ? 'on' : ''} onClick={() => setCategory('')}>{t("Барлық санаттар")} <span>{data?.length ?? 0}</span></button>
              {cats.map(([c, n]) => (
                <button key={c} className={category === c ? 'on' : ''} onClick={() => setCategory(c)}>{tr(c)} <span>{n}</span></button>
              ))}
            </div>
          </aside>
          <div>
            <div className="toolbar">
              <div className="search-inline">
                <Icon name="search" size={16} />
                <input value={q} placeholder={t("Атауы, артикул, бренд...")} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
              </div>
              <div className="row">
                <select value={brand} onChange={(e) => setBrand(e.target.value)} style={{ width: 'auto' }} aria-label={t("Көлік маркасы")}>
                  <option value="">{t("Кез келген марка")}</option>
                  {CAR_BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                <label className="inline"><input type="checkbox" checked={onlyStock} onChange={(e) => setOnlyStock(e.target.checked)} /> {t("Тек қоймада барлар")}</label>
              </div>
            </div>
            {loading && <Loader />}
            {data && shown.length === 0 && <Empty title={t("Ештеңе табылмады")}>{t("Сүзгіні өзгертіп көріңіз")}</Empty>}
            <div className="products" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
              {shown.map((p, i) => (
                <article key={p.id} className="product" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
                  <div className="product-media">
                    {p.brand && <span className="product-tag">{p.brand}</span>}
                    <ItemVisual name={`${tr(p.name)} ${p.sku}`} />
                  </div>
                  <div className="product-name">{tr(p.name)}</div>
                  <div className="muted small">{p.sku} · {tr(p.carBrands)}</div>
                  <div className="product-meta">
                    <span className="price price-red">{money(p.price)}</span>
                    <span className={`stock-badge ${p.stockQty === 0 ? 'out' : p.stockQty <= p.minQty ? 'low' : 'in'}`}>
                      {p.stockQty === 0 ? t("Тапсырыспен") : p.stockQty <= p.minQty ? t("Аз қалды ({0})", p.stockQty) : t("Қоймада бар")}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
