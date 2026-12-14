import { t } from '../i18n';
import { ChangeEvent, FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { IMG } from '../config';
import { ErrorBox, Icon } from '../components/ui';
import { homeFor, ROLE_LABEL } from '../labels';
import { Role } from '../types';

const DEMO: { email: string; role: Role; note: string }[] = [
  { email: 'client@sto.kz', role: 'CLIENT', note: t("жазылу, бақылау, болдырмау") },
  { email: 'receiver@sto.kz', role: 'RECEIVER', note: t("нарядтар, смета, CRM") },
  { email: 'mechanic@sto.kz', role: 'MECHANIC', note: t("тапсырмалар, жұмыс барысы") },
  { email: 'admin@sto.kz', role: 'ADMIN', note: t("статистика, аккаунттар, бағалар") },
];

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next');
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = mode === 'login' ? await login(form.email, form.password) : await register({ ...form, phone: form.phone || undefined });
      navigate(next && next.startsWith('/') ? next : mode === 'register' ? '/booking' : homeFor(u.role), { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-media">
        <img src={IMG.auth} alt="" onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />
        <div className="auth-media-copy">
          <h2>{t("Көлігіңіз — сенімді қолда")}</h2>
          <p>{t("Жеке кабинетте жазылу, смета, жөндеу барысы және шоттар.")}</p>
          <div className="auth-points">
            <span><Icon name="calendar" />{t("Диагностикаға онлайн жазылу")}</span>
            <span><Icon name="eye" />{t("Жөндеуді нақты уақытта бақылау")}</span>
            <span><Icon name="file" />{t("Смета мен шот-фактуралар")}</span>
          </div>
        </div>
      </div>

      <div className="auth-side">
        <form className="card auth-card" onSubmit={submit}>
          <div className="auth-tabs">
            <Link to={`/login${next ? `?next=${next}` : ''}`} className={mode === 'login' ? 'on' : ''}>{t("Кіру")}</Link>
            <Link to={`/register${next ? `?next=${next}` : ''}`} className={mode === 'register' ? 'on' : ''}>{t("Тіркелу")}</Link>
          </div>
          <div>
            <h1>{mode === 'login' ? t("Жүйеге кіру") : t("Тіркелу")}</h1>
            <p className="muted">{mode === 'login' ? t("Жеке кабинетке кіру үшін деректеріңізді енгізіңіз") : t("Автокөлік иесі ретінде тіркелу")}</p>
          </div>
          <ErrorBox error={error} />
          {mode === 'register' && (
            <>
              <label>
                {t("Аты-жөні")}
                <input value={form.fullName} onChange={set('fullName')} required minLength={3} autoComplete="name" />
              </label>
              <label>
                {t("Телефон")}
                <input value={form.phone} onChange={set('phone')} placeholder="+7 7__ ___ ____" autoComplete="tel" />
              </label>
            </>
          )}
          <label>
            Email
            <input type="email" value={form.email} onChange={set('email')} required autoComplete="username" />
          </label>
          <label>
            {t("Құпиясөз")}
            <input type="password" value={form.password} onChange={set('password')} required minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>
          <button className="btn primary lg block" disabled={busy}>
            {busy && <span className="spin" />}
            {mode === 'login' ? t("Кіру") : t("Тіркелу")}
          </button>
          {mode === 'login' ? (
            <p className="small muted">{t("Аккаунт жоқ па?")} <Link to="/register" className="ok">{t("Тіркелу")}</Link></p>
          ) : (
            <p className="small muted">{t("Аккаунт бар ма?")} <Link to="/login" className="ok">{t("Кіру")}</Link></p>
          )}
          {mode === 'login' && (
            <div className="demo small muted">
              <div style={{ marginBottom: 8 }}>{t("Демо аккаунттар (құпиясөз")} <b>password123</b>{t(") — басыңыз:")}</div>
              <div className="demo-list">
                {DEMO.map((d) => (
                  <button key={d.email} type="button" onClick={() => setForm({ ...form, email: d.email, password: 'password123' })}>
                    <b>{ROLE_LABEL[d.role]}</b><span>{d.note}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
