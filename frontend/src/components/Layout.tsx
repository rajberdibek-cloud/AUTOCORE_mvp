import { lang, setLang, t } from '../i18n';
import { FormEvent, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { SITE } from '../config';
import { ROLE_LABEL } from '../labels';
import { Role } from '../types';
import { Icon, IconName } from './ui';

export const NAV: Record<Role, { to: string; label: string }[]> = {
  CLIENT: [
    { to: '/booking', label: t("Жазылу") },
    { to: '/orders', label: t("Менің жазылуларым") },
    { to: '/cars', label: t("Көліктерім") },
    { to: '/invoices', label: t("Шоттар") },
    { to: '/parts', label: t("Бөлшектер") },
  ],
  RECEIVER: [
    { to: '/workshop', label: t("Цех") },
    { to: '/schedule', label: t("Кесте") },
    { to: '/booking', label: t("Жазу") },
    { to: '/orders', label: t("Нарядтар") },
    { to: '/crm', label: 'CRM' },
    { to: '/warehouse', label: t("Қойма") },
    { to: '/invoices', label: t("Шоттар") },
    { to: '/admin', label: t("Статистика") },
  ],
  MECHANIC: [
    { to: '/orders', label: t("Менің тапсырмаларым") },
    { to: '/workshop', label: t("Цех") },
    { to: '/schedule', label: t("Кесте") },
    { to: '/warehouse', label: t("Қойма") },
  ],
  ADMIN: [
    { to: '/admin', label: t("Статистика") },
    { to: '/workshop', label: t("Цех") },
    { to: '/schedule', label: t("Кесте") },
    { to: '/orders', label: t("Нарядтар") },
    { to: '/crm', label: 'CRM' },
    { to: '/warehouse', label: t("Қойма") },
    { to: '/admin/services', label: t("Бағалар") },
    { to: '/admin/users', label: t("Аккаунттар") },
  ],
};

const GUEST = [
  { to: '/', label: t("Басты бет") },
  { to: '/services', label: t("Қызметтер мен бағалар") },
  { to: '/parts', label: t("Бөлшектер") },
  { to: '/track', label: t("Онлайн бақылау") },
];

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label={t("{0} — басты бет", SITE.name)}>
      <span className="logo-mark"><Icon name="wrench" size={18} stroke={2.2} /></span>
      <span className="logo-text">AUTO<b>CORE</b></span>
    </Link>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const links = user ? NAV[user.role] : GUEST;

  const search = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/parts?q=${encodeURIComponent(q.trim())}`);
  };

  const doLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="app">
      <div className="topline">
        <div className="container topline-inner">
          <span className="lang-switch" role="group" aria-label="Тіл / Язык">
            <button className={lang === 'kk' ? 'on' : ''} onClick={() => lang !== 'kk' && setLang('kk')} title="Қазақ тілі">ҚАЗ</button>
            <button className={lang === 'ru' ? 'on' : ''} onClick={() => lang !== 'ru' && setLang('ru')} title="Русский язык">РУС</button>
          </span>
          <span><Icon name="pin" size={14} />{SITE.address}</span>
          <span><Icon name="clock" size={14} />{SITE.hours}</span>
          <a href={`tel:${SITE.phone.replace(/\s/g, '')}`}><Icon name="phone" size={14} />{SITE.phone}</a>
        </div>
      </div>

      <header className="header">
        <div className="container header-inner">
          <Logo />

          <nav className={`nav ${links.length > 6 ? 'dense' : ''}`} aria-label={t("Негізгі мәзір")}>
            {links.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/' || n.to === '/admin'} className={({ isActive }) => (isActive ? 'active' : '')}>
                {n.label}
              </NavLink>
            ))}
          </nav>

          {(!user || user.role === 'CLIENT') && <form className="search" onSubmit={search} role="search">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={!user || user.role === 'CLIENT' ? t("Бөлшек іздеу...") : t("Наряд, көлік, нөмір...")}
              aria-label={t("Іздеу")}
            />
            <button aria-label={t("Іздеу")}><Icon name="search" size={17} stroke={2} /></button>
          </form>}

          <div className="account">
            {!user && location.pathname !== '/booking' && (
              <Link to="/booking" className="btn primary sm header-cta"><Icon name="calendar" size={15} />{t("Жазылу")}</Link>
            )}
            {user ? (
              <>
                <Link to="/profile" className="account-who" title={t("Профиль")}>
                  <span className="account-ic"><Icon name="user" size={18} /></span>
                  <span className="account-text">
                    <b>{user.fullName}</b>
                    <small>{ROLE_LABEL[user.role]}</small>
                  </span>
                </Link>
                <button className="icon-btn" onClick={doLogout} title={t("Шығу")} aria-label={t("Шығу")}>
                  <Icon name="logout" size={18} />
                </button>
              </>
            ) : (
              <Link to="/login" className="account-who">
                <span className="account-ic"><Icon name="user" size={18} /></span>
                <span className="account-text"><b>{t("Кіру")}</b><small>{t("Жеке кабинет")}</small></span>
              </Link>
            )}
            <button className="icon-btn burger" onClick={() => setOpen((v) => !v)} aria-label={t("Мәзір")} aria-expanded={open}>
              <Icon name={open ? 'x' : 'menu'} size={22} />
            </button>
          </div>
        </div>

        {open && (
          <div className="mobile-nav">
            {links.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}>{n.label}</NavLink>
            ))}
            {user && <NavLink to="/profile">{t("Профиль")}</NavLink>}
            {(!user || user.role === 'CLIENT') && <Link to="/booking" className="btn primary"><Icon name="calendar" size={16} />{t("Онлайн жазылу")}</Link>}
            {user ? (
              <button className="btn ghost" onClick={doLogout}><Icon name="logout" size={16} />{t("Шығу")}</button>
            ) : (
              <Link to="/login" className="btn primary">{t("Кіру")}</Link>
            )}
          </div>
        )}
      </header>

      <main className="main">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield', title: t("Жұмысқа кепілдік"), text: t("Барлық жөндеуге") },
  { icon: 'eye', title: t("Онлайн бақылау"), text: t("Жөндеу барысы нақты уақытта") },
  { icon: 'headset', title: t("Қолдау"), text: SITE.phone },
  { icon: 'card', title: t("Ыңғайлы төлем"), text: t("Қолма-қол · карта · аударым") },
];

function Footer() {
  const { user } = useAuth();
  return (
    <footer className="footer" id="contacts">
      <div className="features">
        <div className="container features-inner">
          {FEATURES.map((f) => (
            <div key={f.title} className="feature">
              <span className="feature-ic"><Icon name={f.icon} size={22} /></span>
              <div>
                <b>{f.title}</b>
                <span>{f.text}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="container footer-cols">
        <div>
          <h4>{t("Байланыс")}</h4>
          <p><Icon name="pin" size={15} />{SITE.address}</p>
          <p><Icon name="phone" size={15} /><a href={`tel:${SITE.phone.replace(/\s/g, '')}`}>{SITE.phone}</a></p>
          <p><Icon name="mail" size={15} /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
          <p><Icon name="clock" size={15} />{SITE.hours}</p>
        </div>
        <div>
          <h4>{t("Қызметтер")}</h4>
          <p><Link to="/services">{t("Қызметтер мен бағалар")}</Link></p>
          <p><Link to="/parts">{t("Қосалқы бөлшектер каталогы")}</Link></p>
          <p><Link to="/track">{t("Жөндеуді онлайн бақылау")}</Link></p>
          <p><Link to="/#how">{t("Қалай жұмыс істейміз")}</Link></p>
        </div>
        <div>
          <h4>{t("Клиентке")}</h4>
          <p><Link to="/booking">{t("Диагностикаға жазылу")}</Link></p>
          <p><Link to={user ? '/orders' : '/login'}>{t("Менің жазылуларым")}</Link></p>
          <p><Link to={user ? '/invoices' : '/login'}>{t("Шоттар")}</Link></p>
          <p><Link to="/services">{t("Бағалар")}</Link></p>
        </div>
        <div>
          <h4>{t("Аккаунт")}</h4>
          {user ? (
            NAV[user.role].map((n) => <p key={n.to}><Link to={n.to}>{n.label}</Link></p>)
          ) : (
            <>
              <p><Link to="/login">{t("Кіру")}</Link></p>
              <p><Link to="/register">{t("Тіркелу")}</Link></p>
            </>
          )}
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>© {new Date().getFullYear()} {SITE.name} — {SITE.tagline}</span>
          <span className="pay">
            <i>Kaspi</i><i>Visa</i><i>Mastercard</i><i>{t("Қолма-қол")}</i>
          </span>
        </div>
      </div>
    </footer>
  );
}
