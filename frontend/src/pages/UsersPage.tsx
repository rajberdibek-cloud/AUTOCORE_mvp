import { t } from '../i18n';
import { FormEvent, useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Guide, Icon, Loader, Modal, PageBanner, useLoad } from '../components/ui';
import { dateOnly, ROLE_LABEL, SPECIALTIES, SPECIALTY_ICON, SPECIALTY_LABEL, WEEKDAYS, WEEK_ORDER } from '../labels';
import { IconName } from '../components/ui';
import { Role, User } from '../types';

const ROLES: Role[] = ['ADMIN', 'RECEIVER', 'MECHANIC', 'CLIENT'];
const empty = { fullName: '', email: '', phone: '', password: '', role: 'MECHANIC' as Role, specialties: [] as string[], workDays: [1, 2, 3, 4, 5] };

/** Әкімші: барлық аккаунттарды басқару (рөл, бұғаттау, құпиясөз) */
export default function UsersPage() {
  const { user: me } = useAuth();
  const { data, error, reload, loading } = useLoad(() => api.get<User[]>('/users'));
  const [role, setRole] = useState<Role | ''>('');
  const [q, setQ] = useState('');
  const [form, setForm] = useState(empty);
  const [show, setShow] = useState(false);
  const [edit, setEdit] = useState<User | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const counts = useMemo(() => Object.fromEntries(ROLES.map((r) => [r, data?.filter((u) => u.role === r).length ?? 0])), [data]);
  const shown = (data ?? []).filter((u) =>
    (!role || u.role === role) && (!q || [u.fullName, u.email, u.phone].some((v) => (v ?? '').toLowerCase().includes(q.toLowerCase()))),
  );

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.post('/users', { ...form, phone: form.phone || undefined, specialties: form.role === 'MECHANIC' ? form.specialties : undefined, workDays: form.role === 'MECHANIC' ? form.workDays : undefined });
      setForm(empty);
      setShow(false);
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  const toggleActive = async (u: User) => {
    try {
      await api.patch(`/users/${u.id}`, { isActive: !u.isActive });
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <div>
      <PageBanner
        title={t("Аккаунттар")}
        action={<button className="btn primary" onClick={() => setShow((v) => !v)}><Icon name={show ? 'x' : 'plus'} size={16} />{show ? t("Жабу") : t("Жаңа аккаунт")}</button>}
      />
      <div className="container page-body">
        <Guide
          id="users"
          steps={[
            <><b>{t("«Жаңа аккаунт»")}</b> {t("— механик, шебер-қабылдаушы немесе әкімші қосу.")}</>,
            <>{t("Клиенттер өздері сайтта тіркеледі.")}</>,
            <><b>{t("«Өзгерту»")}</b> {t("— рөлді ауыстыру немесе құпиясөзді қалпына келтіру.")}</>,
            <><b>{t("«Бұғаттау»")}</b> {t("— қызметкер жүйеге кіре алмайды (деректері сақталады).")}</>,
          ]}
        />
        <ErrorBox error={error || msg} />
        {show && (
          <form className="card grid-form" onSubmit={create}>
            <label>{t("Аты-жөні*")}<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} /></label>
            <label>Email*<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label>
            <label>{t("Телефон")}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label>{t("Құпиясөз*")}<input type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label>
            <label>
              {t("Рөлі")}
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
            </label>
            {form.role === 'MECHANIC' && (
              <div style={{ gridColumn: '1 / -1' }}>
                <MechanicFields specialties={form.specialties} workDays={form.workDays} onChange={(p) => setForm({ ...form, ...p })} />
              </div>
            )}
            <div className="form-actions"><button className="btn primary"><Icon name="plus" size={16} /> {t("Құру")}</button></div>
          </form>
        )}
        <div className="toolbar">
          <div className="chips">
            <button className={`chip ${role === '' ? 'on' : ''}`} onClick={() => setRole('')}>{t("Барлығы (")}{data?.length ?? 0})</button>
            {ROLES.map((r) => (
              <button key={r} className={`chip ${role === r ? 'on' : ''}`} onClick={() => setRole(r)}>{ROLE_LABEL[r]} ({counts[r]})</button>
            ))}
          </div>
          <div className="search-inline"><Icon name="search" size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Аты, email, телефон...")} /></div>
        </div>
        {loading && !data && <Loader />}
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t("Аты-жөні")}</th><th>Email</th><th>{t("Телефон")}</th><th>{t("Рөлі")}</th><th>{t("Тіркелді")}</th><th>{t("Белсенділік")}</th><th>{t("Күйі")}</th><th /></tr></thead>
            <tbody>
              {shown.slice(0, 200).map((u) => (
                <tr key={u.id} className={u.isActive ? '' : 'inactive'}>
                  <td className="cell-main">{u.fullName}{u.id === me?.id && <span className="muted small"> {t("(сіз)")}</span>}</td>
                  <td>{u.email}</td>
                  <td>{u.phone ?? '—'}</td>
                  <td>
                    <span className={`role-pill ${u.role}`}>{ROLE_LABEL[u.role]}</span>
                    {u.role === 'MECHANIC' && !!u.specialties?.length && <div className="muted small" style={{ marginTop: 4 }}>{u.specialties.map((x) => SPECIALTY_LABEL[x]).join(', ')}</div>}
                  </td>
                  <td>{dateOnly(u.createdAt)}</td>
                  <td className="muted small">
                    {u.role === 'CLIENT' ? t("{0} көлік · {1} наряд", u._count?.cars ?? 0, u._count?.clientOrders ?? 0) : u.role === 'MECHANIC' ? t("{0} наряд", u._count?.mechanicOrders ?? 0) : '—'}
                  </td>
                  <td>{u.isActive ? <span className="ok">{t("Белсенді")}</span> : <span className="warn">{t("Бұғатталған")}</span>}</td>
                  <td>
                    <div className="row" style={{ flexWrap: 'nowrap' }}>
                      <button className="btn sm" onClick={() => setEdit(u)}>{t("Өзгерту")}</button>
                      {u.id !== me?.id && (
                        <button className={`btn sm ${u.isActive ? 'danger' : ''}`} onClick={() => toggleActive(u)}>{u.isActive ? t("Бұғаттау") : t("Ашу")}</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {edit && <EditUser user={edit} self={edit.id === me?.id} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

function EditUser({ user, self, onClose, onDone }: { user: User; self: boolean; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ fullName: user.fullName, phone: user.phone ?? '', role: user.role, password: '', specialties: user.specialties ?? [], workDays: user.workDays ?? [1, 2, 3, 4, 5, 6] });
  const [error, setError] = useState<string | null>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.patch(`/users/${user.id}`, {
        fullName: form.fullName,
        phone: form.phone,
        role: self ? undefined : form.role,
        password: form.password || undefined,
        specialties: form.role === 'MECHANIC' ? form.specialties : undefined,
        workDays: form.role === 'MECHANIC' ? form.workDays : undefined,
      });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <Modal title={t("Аккаунтты өзгерту")} sub={user.email} onClose={onClose}>
      <form className="actions-stack" onSubmit={save} style={{ marginTop: 0 }}>
        <ErrorBox error={error} />
        <label>{t("Аты-жөні")}<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} /></label>
        <label>{t("Телефон")}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label>
          {t("Рөлі")}
          <select value={form.role} disabled={self} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </label>
        {form.role === 'MECHANIC' && <MechanicFields specialties={form.specialties} workDays={form.workDays} onChange={(p) => setForm({ ...form, ...p })} />}
        <label>{t("Жаңа құпиясөз (міндетті емес)")}<input type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <div className="row"><button className="btn primary">{t("Сақтау")}</button><button type="button" className="btn ghost" onClick={onClose}>{t("Болдырмау")}</button></div>
      </form>
    </Modal>
  );
}

/** Механиктің мамандықтары мен жұмыс күндері */
function MechanicFields({ specialties, workDays, onChange }: { specialties: string[]; workDays: number[]; onChange: (p: { specialties?: string[]; workDays?: number[] }) => void }) {
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <div className="actions-stack" style={{ marginTop: 0 }}>
      <div>
        <div className="muted small" style={{ marginBottom: 6 }}>{t("Мамандығы (бірнешеуін таңдауға болады)")}</div>
        <div className="spec-chips">
          {SPECIALTIES.map((sp) => (
            <button key={sp} type="button" className={`chip ${specialties.includes(sp) ? 'on' : ''}`} onClick={() => onChange({ specialties: toggle(specialties, sp) })}>
              <Icon name={(SPECIALTY_ICON[sp] ?? 'wrench') as IconName} size={14} />{SPECIALTY_LABEL[sp]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="muted small" style={{ marginBottom: 6 }}>{t("Жұмыс күндері")}</div>
        <div className="chips">
          {WEEK_ORDER.map((d, i) => (
            <button key={d} type="button" className={`chip ${workDays.includes(d) ? 'on' : ''}`} onClick={() => onChange({ workDays: toggle(workDays, d).sort() })}>{WEEKDAYS[i]}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
