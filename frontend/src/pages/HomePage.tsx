import { t, tr } from '../i18n';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { CAR_BRANDS, IMG } from '../config';
import { money } from '../labels';
import { Car, PublicReview, Service, SparePart, WorkOrder } from '../types';
import { Empty, Icon, IconName, ItemVisual, Loader, SectionTitle, StatusBadge } from '../components/ui';

const SLIDES = [
  { img: IMG.hero1, kicker: 'AUTOCORE', title: t("Автосервис"), sub: t("Онлайн жазылу · Диагностика · Жөндеу · Түпнұсқа бөлшектер") },
  { img: IMG.hero2, kicker: t("Онлайн"), title: t("Жөндеуді бақылау"), sub: t("Смета, прогресс және шот — бір жерде") },
  { img: IMG.hero3, kicker: t("Өз қоймамыз"), title: t("Қосалқы бөлшектер"), sub: t("Қажетті бөлшек жөндеуге дейін резервке қойылады") },
];

const CATEGORIES: { icon: IconName; label: string }[] = [
  { icon: 'engine', label: t("Қозғалтқыш") },
  { icon: 'brake', label: t("Тежегіш жүйесі") },
  { icon: 'suspension', label: t("Ходовой бөлік") },
  { icon: 'battery', label: t("Электрика") },
  { icon: 'snow', label: t("Кондиционер") },
  { icon: 'tire', label: t("Дөңгелектер") },
];

const HOW: { icon: IconName; title: string; text: string }[] = [
  { icon: 'calendar', title: t("Онлайн жазылыңыз"), text: t("Көлікті, қызметті және күнтізбеден бос уақытты таңдаңыз.") },
  { icon: 'gauge', title: t("Диагностика"), text: t("Шебер-қабылдаушы көлікті қабылдап, механик тағайындайды.") },
  { icon: 'file', title: t("Сметаны көріңіз"), text: t("Әр жұмыс пен бөлшектің бағасы кабинетте көрінеді.") },
  { icon: 'eye', title: t("Онлайн бақылаңыз"), text: t("Жөндеу барысы пайызбен, түсініктемелермен жаңарып отырады.") },
];

const STEPS = [
  { img: IMG.step1, n: t("1-қадам"), title: t("Онлайн жазылу"), text: t("Көлігіңізді қосып, ақаулықты сипаттаңыз және ыңғайлы уақытты таңдаңыз.") },
  { img: IMG.step2, n: t("2-қадам"), title: t("Диагностика және смета"), text: t("Механик диагноз қояды, шебер-қабылдаушы жұмыстар мен бөлшектер сметасын бекітеді.") },
  { img: IMG.step3, n: t("3-қадам"), title: t("Жөндеу және төлем"), text: t("Жөндеу барысын пайызбен бақылайсыз, аяқталғанда шот-фактура шығарылады.") },
];

/** 4 элементтен беттеу (тауар каруселі сияқты) */
function usePager<T>(items: T[], size = 4) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / size));
  useEffect(() => {
    if (page >= pages) setPage(0);
  }, [page, pages]);
  return {
    slice: items.slice(page * size, page * size + size),
    arrows:
      pages > 1 ? (
        <>
          <button className="arrow-btn" onClick={() => setPage((p) => (p - 1 + pages) % pages)} aria-label={t("Алдыңғы")}><Icon name="left" size={16} /></button>
          <button className="arrow-btn" onClick={() => setPage((p) => (p + 1) % pages)} aria-label={t("Келесі")}><Icon name="right" size={16} /></button>
        </>
      ) : null,
  };
}

function Img({ src, alt = '' }: { src: string; alt?: string }) {
  return <img src={src} alt={alt} loading="lazy" onError={(e) => ((e.currentTarget as HTMLImageElement).style.visibility = 'hidden')} />;
}

export default function HomePage() {
  const { user } = useAuth();
  const location = useLocation();
  const [slide, setSlide] = useState(0);

  const [services, setServices] = useState<Service[] | null>(null);
  const [parts, setParts] = useState<SparePart[] | null>(null);
  const [cars, setCars] = useState<Car[] | null>(null);
  const [orders, setOrders] = useState<WorkOrder[] | null>(null);
  const [reviews, setReviews] = useState<{ average: number; count: number; items: PublicReview[] } | null>(null);

  const navigate = useNavigate();
  const [track, setTrack] = useState({ code: '', plate: '' });
  const goTrack = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/track/${encodeURIComponent(track.code.trim().toUpperCase())}?plate=${encodeURIComponent(track.plate)}`);
  };

  // Қызметтер мен бөлшектер — барлығына ашық; көліктер мен нарядтар — тек кірген пайдаланушыға
  useEffect(() => {
    api.get<Service[]>('/services').then(setServices).catch(() => setServices([]));
    api.get<SparePart[]>('/spare-parts?inStock=true').then(setParts).catch(() => setParts([]));
    api.get<{ average: number; count: number; items: PublicReview[] }>('/reviews?take=6').then(setReviews).catch(() => setReviews(null));
    if (!user) return;
    api.get<WorkOrder[]>('/work-orders').then(setOrders).catch(() => setOrders([]));
    if (user.role === 'CLIENT') api.get<Car[]>('/cars').then(setCars).catch(() => setCars([]));
  }, [user]);

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 6500);
    return () => clearInterval(t);
  }, [slide]);

  useEffect(() => {
    if (!location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) window.setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, [location.hash]);

  const isStaff = !!user && user.role !== 'CLIENT';
  const bookLink = isStaff ? (user!.role === 'MECHANIC' ? '/orders' : '/schedule') : '/booking';
  const bookLabel = isStaff ? t("Жұмысқа өту") : t("Онлайн жазылу");

  const servicesPager = usePager(services ?? []);
  const partsPager = usePager(parts ?? []);
  const carsPager = usePager(cars ?? []);
  const latest = useMemo(
    () => [...(orders ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3),
    [orders],
  );

  return (
    <div className="home">
      {/* ---------------- HERO ---------------- */}
      <section className="hero" aria-roledescription={t("карусель")}>
        {SLIDES.map((s, i) => (
          <div key={s.title} className={`slide ${i === slide ? 'on' : ''}`} aria-hidden={i !== slide}>
            <Img src={s.img} />
          </div>
        ))}
        <div className="hero-copy" key={slide}>
          <div className="container">
            <div className="hero-kicker">{SLIDES[slide].kicker}</div>
            <h1 className="hero-title">{SLIDES[slide].title}</h1>
            <p className="hero-sub">{SLIDES[slide].sub}</p>
            <Link to={bookLink} className="btn primary lg">{bookLabel}</Link>
          </div>
        </div>
        <div className="hero-nav">
          <button onClick={() => setSlide((slide - 1 + SLIDES.length) % SLIDES.length)} aria-label={t("Алдыңғы слайд")}><Icon name="left" /></button>
          <button onClick={() => setSlide((slide + 1) % SLIDES.length)} aria-label={t("Келесі слайд")}><Icon name="right" /></button>
        </div>
        <div className="hero-dots">
          {SLIDES.map((s, i) => (
            <button key={s.title} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={t("Слайд {0}", i + 1)} />
          ))}
        </div>
      </section>

      {/* ---------------- PROMO + CATEGORIES ---------------- */}
      <div className="container">
        <div className="promos">
          <Link to={bookLink} className="promo">
            <Img src={IMG.promo1} />
            <div className="promo-copy">
              <small>{t("Жылдам")}</small>
              <b>{t("Компьютерлік диагностика")}</b>
              <span>{t("Ақаулықты нақты анықтаймыз")}</span>
            </div>
          </Link>
          <Link to={bookLink} className="promo promo-red">
            <div className="promo-copy">
              <small>{t("Ашық баға")}</small>
              <b>{t("Смета бекітілгеннен кейін ғана жөндеу")}</b>
              <span>{t("Әр жұмыс пен бөлшек бағасы алдын ала көрінеді")}</span>
            </div>
          </Link>
          <Link to="/parts" className="promo">
            <Img src={IMG.promo3} />
            <div className="promo-copy">
              <small>{t("Қоймада")}</small>
              <b>{t("Қосалқы бөлшектер")}</b>
              <span>{t("Түпнұсқа және сапалы аналогтар")}</span>
            </div>
          </Link>
        </div>

        <div className="cats">
          {CATEGORIES.map((c) => (
            <Link key={c.label} to="/services" className="cat">
              <span className="cat-ic"><Icon name={c.icon} size={22} /></span>
              {c.label}
            </Link>
          ))}
        </div>
      </div>

      {/* ---------------- HOW ---------------- */}
      <section className="section" id="how">
        <div className="container">
          <SectionTitle action={<Link to="/booking" className="btn primary sm">{t("Жазылу")} <Icon name="arrow" size={14} /></Link>}>
            {t("Қалай")} <span className="muted-word">{t("жұмыс істейміз")}</span>
          </SectionTitle>
          <div className="how">
            {HOW.map((h, i) => (
              <div key={h.title} className="how-step">
                <span className="n">{i + 1}</span>
                <span className="ic-wrap"><Icon name={h.icon} size={22} /></span>
                <b>{h.title}</b>
                <p>{h.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- SERVICES ---------------- */}
      <section className="section section-alt" id="services">
        <div className="container">
          <SectionTitle action={<>{servicesPager.arrows}<Link to="/services" className="btn sm">{t("Барлық бағалар")}</Link></>}>
            {t("Қызметтер")} <span className="muted-word">{t("мен бағалар")}</span>
          </SectionTitle>
          {!services ? <Loader /> : services.length === 0 ? (
            <Empty icon="wrench" title={t("Қызметтер әлі қосылмаған")} />
          ) : (
            <div className="products">
              {servicesPager.slice.map((s, i) => (
                <ProductCard
                  key={s.id}
                  delay={i}
                  name={tr(s.name)}
                  tag={{ text: tr(s.category) }}
                  price={money(s.price)}
                  meta={t("~{0} мин", s.durationMin)}
                  action={
                    isStaff
                      ? <Link to="/admin/services" className="btn primary sm block">{t("Басқару")}</Link>
                      : <Link to={`/booking?service=${s.id}`} className="btn primary sm block">{t("Жазылу")}</Link>
                  }
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------------- TRACK ---------------- */}
      <section className="section home-track">
        <div className="container">
          <SectionTitle>{t("Жөндеуді")} <span className="muted-word">{t("онлайн бақылау")}</span></SectionTitle>
          <form className="track-form" onSubmit={goTrack}>
            <label>{t("Бақылау коды")}<input value={track.code} onChange={(e) => setTrack({ ...track, code: e.target.value.toUpperCase() })} placeholder="AC-XXXXXX" required /></label>
            <label>{t("Мемлекеттік нөмір")}<input value={track.plate} onChange={(e) => setTrack({ ...track, plate: e.target.value })} placeholder="777 AAA 02" required /></label>
            <button className="btn primary lg"><Icon name="search" size={16} />{t("Тексеру")}</button>
          </form>
          <p className="muted small" style={{ marginTop: 10 }}>{t("Код жазылғаннан кейін беріледі. Тіркелудің қажеті жоқ.")}</p>
        </div>
      </section>

      {/* ---------------- BANNER ---------------- */}
      <section className="banner">
        <Img src={IMG.banner} />
        <div className="banner-copy">
          <h2>{t("Жөндеуді онлайн бақылаңыз")}</h2>
          <p>{t("Диагностикадан төлемге дейін — әр кезең сіздің кабинетіңізде")}</p>
          <Link to={user ? '/orders' : '/track'} className="btn primary lg">{user ? t("Жөндеу барысы") : t("Кодпен тексеру")}</Link>
        </div>
      </section>

      {/* ---------------- PARTS (персонал) / CARS (клиент) ---------------- */}
      {(
        <section className="section">
          <div className="container">
            <SectionTitle action={<>{partsPager.arrows}<Link to="/parts" className="btn sm">{t("Каталог")}</Link></>}>{t("Қоймадағы")} <span className="muted-word">{t("бөлшектер")}</span></SectionTitle>
            {!parts ? <Loader /> : parts.length === 0 ? <Empty title={t("Қойма бос")} /> : (
              <div className="products">
                {partsPager.slice.map((p, i) => (
                  <ProductCard
                    key={p.id}
                    delay={i}
                    name={tr(p.name)}
                    tag={p.stockQty <= p.minQty ? { text: t("Аз қалды"), amber: true } : p.brand ? { text: p.brand } : undefined}
                    price={money(p.price)}
                    meta={isStaff ? `${p.stockQty} ${tr(p.unit)}` : p.carBrands ?? undefined}
                    action={<Link to={isStaff ? '/warehouse' : '/parts'} className="btn primary sm block">{isStaff ? t("Қоймаға") : t("Толығырақ")}</Link>}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {user?.role === 'CLIENT' && (
        <section className="section">
          <div className="container">
            <SectionTitle action={carsPager.arrows}>{t("Менің")} <span className="muted-word">{t("көліктерім")}</span></SectionTitle>
            {!cars ? <Loader /> : cars.length === 0 ? (
              <Empty icon="car" title={t("Әзірге көлік қосылмаған")}>
                <Link to="/cars" className="btn primary" style={{ marginTop: 12 }}>{t("Көлік қосу")}</Link>
              </Empty>
            ) : (
              <div className="products">
                {carsPager.slice.map((c, i) => (
                  <Link key={c.id} to={`/booking?car=${c.id}`} className="product" style={{ animationDelay: `${i * 60}ms` }}>
                    <div className="product-media car-tile">
                      <div className="item-visual"><Icon name="car" size={64} stroke={1.2} /></div>
                      <span className="product-tag">{c.plateNumber}</span>
                    </div>
                    <div className="product-name">{c.brand} {c.model} {c.year ? `(${c.year})` : ''}</div>
                    <div className="product-meta"><span className="meta-dim">{c.mileage ? t("{0} км", c.mileage.toLocaleString('ru-RU')) : t("Жүрісі көрсетілмеген")}</span></div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------------- LATEST ORDERS ---------------- */}
      {user && latest.length > 0 && (
        <section className="section section-alt">
          <div className="container">
            <SectionTitle action={<Link to="/orders" className="btn sm">{t("Барлығы")} <Icon name="arrow" size={14} /></Link>}>
              {t("Соңғы")} <span className="muted-word">{t("нарядтар")}</span>
            </SectionTitle>
            <div className="posts">
              {latest.map((o, i) => (
                <Link key={o.id} to={`/orders/${o.id}`} className="post" style={{ animationDelay: `${i * 80}ms` }}>
                  <div className="post-media">
                    <ItemVisual name={o.complaint} />
                    <span className="post-date">{new Date(o.scheduledAt).toLocaleDateString('ru-RU')}</span>
                  </div>
                  <h3>#{o.id} · {o.car.brand} {o.car.model}</h3>
                  <div className="row" style={{ marginBottom: 6 }}>
                    <StatusBadge status={o.status} />
                    <span className="meta-dim">{money(o.total)}</span>
                  </div>
                  <span className="more">{t("Толығырақ →")}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------------- REVIEWS ---------------- */}
      {reviews && reviews.count > 0 && (
        <section className="section section-alt">
          <div className="container">
            <SectionTitle action={<div className="rating-big"><b>{reviews.average}</b><span className="stars">★★★★★</span><span className="muted small">{reviews.count} {t("пікір")}</span></div>}>
              {t("Клиенттер")} <span className="muted-word">{t("пікірі (тақырып)")}</span>
            </SectionTitle>
            <div className="reviews">
              {reviews.items.slice(0, 6).map((r) => (
                <div key={r.id} className="review-card">
                  <div className="stars">{'★'.repeat(r.rating)}<span>{'★'.repeat(5 - r.rating)}</span></div>
                  {r.text && <p>«{r.text}»</p>}
                  <div className="review-meta"><b style={{ color: '#fff' }}>{r.author}</b> · {r.car}{r.mechanic ? t(" · механик {0}", r.mechanic) : ''}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------------- STEPS ---------------- */}
      <section className="section" id="steps">
        <div className="container">
          <SectionTitle>{t("Жөндеу")} <span className="muted-word">{t("қалай өтеді")}</span></SectionTitle>
          <div className="posts">
            {STEPS.map((s, i) => (
              <div key={s.n} className="post" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="post-media">
                  <Img src={s.img} />
                  <span className="post-date">{s.n}</span>
                </div>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="brands" aria-label={t("Қызмет көрсететін маркалар")}>
            {CAR_BRANDS.map((b) => <span key={b}>{b}</span>)}
          </div>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      {(!user || user.role === 'CLIENT') && (
        <section className="cta">
          <span className="cta-ic"><Icon name="calendar" size={28} /></span>
          <h2>{t("Диагностикаға онлайн жазылыңыз")}</h2>
          <p>{t("Күнтізбеден бос уақытты таңдаңыз — бос емес күндер бірден көрінеді.")}</p>
          <Link to="/booking" className="btn primary lg">{t("Онлайн жазылу")}</Link>
        </section>
      )}
    </div>
  );
}

function ProductCard({ name, price, meta, tag, action, priceMuted, delay = 0 }: {
  name: string;
  price: string;
  meta?: string;
  tag?: { text: string; amber?: boolean };
  action?: ReactNode;
  priceMuted?: boolean;
  delay?: number;
}) {
  return (
    <article className="product" style={{ animationDelay: `${delay * 60}ms` }}>
      <div className="product-media">
        {tag && <span className={`product-tag ${tag.amber ? 'amber' : ''}`}>{tag.text}</span>}
        <ItemVisual name={name} />
        {action && <div className="product-hover">{action}</div>}
      </div>
      <div className="product-name">{name}</div>
      <div className="product-meta">
        <span className="swatches" aria-hidden="true"><i style={{ background: '#e53a2b' }} /><i style={{ background: '#d9d9d9' }} /></span>
        <span className={priceMuted ? 'meta-dim' : 'price price-red'}>{price}</span>
        {meta && <span className="meta-dim">{meta}</span>}
      </div>
    </article>
  );
}
