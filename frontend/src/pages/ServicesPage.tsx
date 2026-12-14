import { t, tr } from '../i18n';
import { FormEvent, useState } from 'react';
import { api } from '../api';
import { ErrorBox, Guide, Icon, ItemVisual, Loader, PageBanner, useLoad } from '../components/ui';
import { money, SPECIALTIES, SPECIALTY_LABEL } from '../labels';
import { Service } from '../types';

const empty = { name: '', category: '', specialty: 'GENERAL', description: '', price: '', durationMin: '60' };
const CATS = ['Диагностика', 'Техникалық қызмет', 'Тежегіш жүйесі', 'Жүріс бөлігі', 'Қозғалтқыш', 'Электрика', 'Кондиционер']; // i18n-ignore (деректер мәні)

/** Қызметтер прейскуранты (шебер-қабылдаушы басқарады) */
export default function ServicesPage() {
  const { data, error, reload, loading } = useLoad(() => api.get<Service[]>('/services?all=true'));
  const [form, setForm] = useState(empty);
  const [msg, setMsg] = useState<string | null>(null);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/services', {
        name: form.name,
        category: form.category || undefined,
        specialty: form.specialty,
        description: form.description || undefined,
        price: Number(form.price),
        durationMin: Number(form.durationMin) || 60,
      });
      setForm(empty);
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  const update = async (s: Service, patch: Partial<Service>) => {
    try {
      await api.patch(`/services/${s.id}`, patch);
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <div>
      <PageBanner title={t("Қызметтер мен бағаларды басқару")} crumb={t("Бағалар")} />
      <div className="container page-body">
      <Guide id="services-admin" steps={[
        <>{t("Жаңа қызметті төмендегі формамен қосыңыз — ол бірден")} <b>{t("«Қызметтер мен бағалар»")}</b> {t("бетінде және жазылуда көрінеді.")}</>,
        <><b>{t("«Баға»")}</b> {t("— бағаны өзгерту. Бұрынғы нарядтардағы баға өзгермейді.")}</>,
        <><b>{t("«Өшіру»")}</b> {t("— қызмет клиенттерге көрсетілмейді, бірақ тарихта сақталады.")}</>,
      ]} />
      <ErrorBox error={error || msg} />
      <form className="card grid-form" onSubmit={create}>
        <label>
          {t("Атауы*")}
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </label>
        <label>
          {t("Санаты")}
          <input list="svc-cats" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder={t("Жалпы")} />
          <datalist id="svc-cats">{CATS.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label>
          {t("Қай маман орындайды")}
          <select value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })}>
            {['GENERAL', ...SPECIALTIES].map((x) => <option key={x} value={x}>{SPECIALTY_LABEL[x]}</option>)}
          </select>
        </label>
        <label>
          {t("Сипаттама")}
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label>
          {t("Бағасы (₸)*")}
          <input type="number" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
        </label>
        <label>
          {t("Ұзақтығы (мин)")}
          <input type="number" min={1} value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} />
        </label>
        <div className="form-actions">
          <button className="btn primary"><Icon name="plus" size={16} /> {t("Қосу")}</button>
        </div>
      </form>

      {loading && !data && <Loader />}
      <div className="table-wrap"><table className="table">
        <thead>
          <tr>
            <th>{t("Атауы")}</th>
            <th>{t("Санаты")}</th>
            <th>{t("Ұзақтығы")}</th>
            <th>{t("Бағасы")}</th>
            <th>{t("Белсенді")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {data?.map((s) => (
            <tr key={s.id} className={s.isActive ? '' : 'inactive'}>
              <td>
                <div className="part-cell">
                  <ItemVisual name={tr(s.name)} small />
                  <div>
                    <div className="cell-main">{tr(s.name)}</div>
                    {s.description && <div className="muted small">{tr(s.description)}</div>}
                  </div>
                </div>
              </td>
              <td className="muted">{tr(s.category)}<div className="small">{SPECIALTY_LABEL[s.specialty ?? 'GENERAL']}</div></td>
              <td>{s.durationMin} {t("мин")}</td>
              <td className="cell-main">{money(s.price)}</td>
              <td>{s.isActive ? <span className="ok">{t("Иә")}</span> : <span className="muted">{t("Жоқ")}</span>}</td>
              <td className="row">
                <button
                  className="btn sm"
                  onClick={() => {
                    const p = window.prompt(t("Жаңа баға (₸):"), String(Number(s.price)));
                    if (p) update(s, { price: Number(p) });
                  }}
                >
                  {t("Баға")}
                </button>
                <button className="btn sm ghost" onClick={() => update(s, { isActive: !s.isActive })}>
                  {s.isActive ? t("Өшіру") : t("Қосу")}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      </div>
    </div>
  );
}
