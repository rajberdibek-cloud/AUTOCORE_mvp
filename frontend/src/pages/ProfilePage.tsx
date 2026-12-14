import { t } from '../i18n';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Icon, PageBanner } from '../components/ui';
import { ROLE_LABEL } from '../labels';
import { User } from '../types';

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', phone: user?.phone ?? '', password: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    try {
      const u = await api.patch<User>('/auth/me', { fullName: form.fullName, phone: form.phone, password: form.password || undefined });
      setUser(u);
      setForm({ ...form, password: '' });
      setMsg(t("Сақталды"));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div>
      <PageBanner title={t("Профиль")} />
      <div className="container page-body" style={{ maxWidth: 640 }}>
        <form className="card actions-stack" onSubmit={save} style={{ marginTop: 0 }}>
          <div className="order-car">
            <span className="account-ic" style={{ width: 52, height: 52 }}><Icon name="user" size={26} /></span>
            <div><h3 style={{ margin: 0 }}>{user.email}</h3><span className={`role-pill ${user.role}`}>{ROLE_LABEL[user.role]}</span></div>
          </div>
          <ErrorBox error={error} />
          {msg && <div className="alert success"><Icon name="check" size={16} />{msg}</div>}
          <label>{t("Аты-жөні")}<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} /></label>
          <label>{t("Телефон")}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label>{t("Жаңа құпиясөз (өзгерту үшін ғана)")}<input type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" /></label>
          <div className="row">
            <button className="btn primary">{t("Сақтау")}</button>
            <button type="button" className="btn ghost" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={16} />{t("Шығу")}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
