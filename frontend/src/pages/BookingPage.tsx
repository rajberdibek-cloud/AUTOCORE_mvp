import { t, tr } from '../i18n';
import { ChangeEvent, FormEvent, ReactNode, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { BODY_LABEL, BODY_TYPES } from '../labels';
import { useAuth } from '../auth';
import { DatePicker, SlotPicker } from '../components/BookingPickers';
import { CAR_BRANDS } from '../config';
import { ErrorBox, Guide, Icon, ItemVisual, Loader, PageBanner } from '../components/ui';
import { money, prettyDate } from '../labels';
import { Car, CrmClient, Service, Slot, User, WorkOrder } from '../types';

const STEPS = [t("Көлік"), t("Қызметтер"), t("Күн мен уақыт"), t("Растау")];
const emptyCar = { brand: '', model: '', plateNumber: '', year: '', bodyType: 'SEDAN' };
const emptyClient = { fullName: '', phone: '', email: '' };

/**
 * Онлайн жазылу шебері: 1) көлік → 2) қызметтер → 3) күн мен уақыт → 4) растау.
 * Клиент өзі жазылады; шебер-қабылдаушы/әкімші — телефонмен хабарласқан клиентті жазады.
 * Бос емес күндер мен уақыттар басуға келмейді; ұзақ жұмыстар қатарынан бірнеше сағат алады.
 */
export default function BookingPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const isClient = user?.role === 'CLIENT';
  const isStaff = user?.role === 'RECEIVER' || user?.role === 'ADMIN';

  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [client, setClient] = useState<Pick<User, 'id' | 'fullName' | 'phone'> | null>(null);
  const [cars, setCars] = useState<Car[] | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [carId, setCarId] = useState<number | null>(params.get('car') ? Number(params.get('car')) : null);
  const [serviceIds, setServiceIds] = useState<number[]>(params.get('service') ? [Number(params.get('service'))] : []);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [complaint, setComplaint] = useState('');
  const [done, setDone] = useState<WorkOrder | null>(null);
  const [showCarForm, setShowCarForm] = useState(false);
  const [carForm, setCarForm] = useState(emptyCar);

  useEffect(() => {
    api.get<Service[]>('/services').then(setServices).catch(() => setServices([]));
  }, []);

  // Клиент — өз көліктері; қызметкер — таңдалған клиенттің көліктері
  useEffect(() => {
    if (!isClient && !(isStaff && client)) return;
    setCars(null);
    api.get<Car[]>(isClient ? '/cars' : `/cars?ownerId=${client!.id}`).then((list) => {
      setCars(list);
      setShowCarForm(list.length === 0);
      if (list.length === 1) setCarId(list[0].id);
    }).catch((e) => setError(e.message));
  }, [isClient, isStaff, client]);

  const car = cars?.find((c) => c.id === carId) ?? null;
  const chosen = services.filter((s) => serviceIds.includes(s.id));
  const sum = chosen.reduce((s, x) => s + Number(x.price), 0);
  const minutes = chosen.reduce((s, x) => s + x.durationMin, 0);
  const duration = Math.max(60, minutes);

  const canGo = [true, !!car, !!car, !!car && !!slot];
  const go = (i: number) => {
    if (i > 0 && !car) return setStep(0);
    if (i === 3 && !slot) return setStep(2);
    setError(null);
    setStep(i);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleService = (id: number) => {
    setServiceIds(serviceIds.includes(id) ? serviceIds.filter((x) => x !== id) : [...serviceIds, id]);
    setSlot(null); // ұзақтық өзгерді — уақытты қайта таңдау
  };

  const addCar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const c = await api.post<Car>('/cars', {
        brand: carForm.brand,
        model: carForm.model,
        plateNumber: carForm.plateNumber,
        bodyType: carForm.bodyType,
        year: carForm.year ? Number(carForm.year) : undefined,
        ownerId: isStaff ? client?.id : undefined,
      });
      setCars([c, ...(cars ?? [])]);
      setCarId(c.id);
      setCarForm(emptyCar);
      setShowCarForm(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submit = async () => {
    if (!car || !slot) return;
    setBusy(true);
    setError(null);
    try {
      const order = await api.post<WorkOrder>('/work-orders/book', {
        carId: car.id,
        complaint: complaint.trim() || (chosen.length ? chosen.map((s) => s.name).join(', ') : t("Диагностика")),
        scheduledAt: slot.start,
        serviceIds,
      });
      setDone(order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError((err as Error).message);
      // Біреу бізден бұрын жазылып үлгерсе — уақытты қайта таңдау
      if (/бос орын жоқ|уақыт|үлгермейді/i.test((err as Error).message)) {
        setSlot(null);
        setStep(2);
      }
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setDone(null); setSlot(null); setDate(null); setComplaint(''); setServiceIds([]); setStep(0);
    if (isStaff) { setClient(null); setCars(null); setCarId(null); }
  };

  /* ---------------- Қонақ / механик ---------------- */
  if (!user || (!isClient && !isStaff)) {
    return (
      <div>
        <PageBanner title={t("Онлайн жазылу")} />
        <div className="container page-body">
          {!user ? (
            <div className="card cta">
              <span className="cta-ic"><Icon name="lock" size={28} /></span>
              <h2>{t("Жазылу үшін жеке кабинетке кіріңіз")}</h2>
              <p>{t("Тіркелу 1 минут алады. Кейін көлігіңізді қосып, бос уақытты таңдайсыз және жөндеуді онлайн бақылайсыз.")}</p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <Link to="/register?next=/booking" className="btn primary lg">{t("Тіркелу")}</Link>
                <Link to="/login?next=/booking" className="btn lg">{t("Кіру")}</Link>
              </div>
              <p className="small">{t("Бос уақыттарды тіркелмей-ақ көре аласыз 👇")}</p>
            </div>
          ) : (
            <div className="hint"><Icon name="info" />{t("Жазылуды клиент немесе шебер-қабылдаушы жасайды. Сіздің жұмысыңыз — «Кесте» және «Менің тапсырмаларым» беттерінде.")}</div>
          )}
          <div className="card">
            <h3>{t("Бос күндер мен уақыттар")}</h3>
            <DatePicker date={date} onDate={(d) => setDate(d)} />
            {date && <SlotPicker date={date} slot={null} onSlot={() => undefined} />}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- Сәтті жазылу ---------------- */
  if (done) {
    return (
      <div>
        <PageBanner title={t("Жазылу расталды")} crumb={t("Онлайн жазылу")} />
        <div className="container page-body">
          <div className="card success-box">
            <span className="success-ic"><Icon name="check" size={36} stroke={2.4} /></span>
            <h2>{isStaff ? t("Клиент жазылды!") : t("Сіз сәтті жазылдыңыз!")}</h2>
            <p className="muted">
              {isStaff && <>{client?.fullName} · </>}{car?.brand} {car?.model} · <b style={{ color: '#fff' }}>{date && prettyDate(date)}, {slot?.time}–{slot?.end}</b>
            </p>
            <p>{t("Онлайн бақылау коды:")} <span className="code">{done.trackingCode}</span></p>
            <p className="muted small" style={{ maxWidth: 520 }}>
              {isStaff
                ? t("Кодты клиентке айтыңыз — ол жөндеу барысын сайттан «Онлайн бақылау» бетінде көре алады.")
                : <>{t("Шебер-қабылдаушы көлікті қабылдағаннан кейін жөндеу барысын «Менің жазылуларым» бетінде көресіз. Жоспар өзгерсе — жазылуды сол жерден")} <b>{t("ауыстыруға")}</b> {t("немесе")} <b>{t("болдырмауға")}</b> {t("болады.")}</>}
            </p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link to={`/orders/${done.id}`} className="btn primary">{isStaff ? t("Нарядты ашу") : t("Жазылуды ашу")}</Link>
              <Link to={isStaff ? '/schedule' : '/orders'} className="btn">{isStaff ? t("Кесте") : t("Менің жазылуларым")}</Link>
              <button className="btn ghost" onClick={reset}>{isStaff ? t("Келесі клиент") : t("Тағы жазылу")}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- Шебер ---------------- */
  const grouped = services.reduce<Record<string, Service[]>>((acc, s) => ((acc[s.category] ??= []).push(s), acc), {});

  return (
    <div>
      <PageBanner title={isStaff ? t("Клиентті жазу") : t("Онлайн жазылу")} crumb={t("Жазылу")} />
      <div className="container page-body">
        <Guide
          id={isStaff ? 'booking-staff' : 'booking'}
          steps={isStaff ? [
            <>{t("Клиентті")} <b>{t("аты, телефоны немесе көлік нөмірі")}</b> {t("бойынша табыңыз. Жоқ болса —")} <b>{t("«Жаңа клиент»")}</b>.</>,
            <>{t("Клиенттің көлігін таңдаңыз немесе қосыңыз.")}</>,
            <>{t("Қызметтерді белгілеңіз — ұзақ жұмыстарға қатарынан бірнеше сағат бөлінеді.")}</>,
            <>{t("Бос уақытты таңдап,")} <b>{t("растаңыз")}</b>{t(". Бақылау кодын клиентке айтыңыз.")}</>,
          ] : [
            <><b>{t("Көлікті")}</b> {t("таңдаңыз немесе жаңасын қосыңыз.")}</>,
            <>{t("Қажет")} <b>{t("қызметтерді")}</b> {t("белгілеңіз — баға бірден есептеледі. Білмесеңіз, өткізіп жіберіңіз.")}</>,
            <><b>{t("Күнтізбеден")}</b> {t("бос күнді, сосын уақытты басыңыз. Қызыл сызылған күндерде орын жоқ.")}</>,
            <>{t("Ақаулықты сипаттап,")} <b>{t("«Жазылуды растау»")}</b> {t("батырмасын басыңыз.")}</>,
          ]}
        />

        <div className="wizard-steps">
          {STEPS.map((label, i) => (
            <button key={label} className={i === step ? 'on' : i < step ? 'done' : ''} onClick={() => go(i)} disabled={!canGo[i] && i > step}>
              <span className="n">{i < step ? <Icon name="check" size={13} stroke={2.6} /> : i + 1}</span>
              {i === 0 && isStaff ? t("Клиент және көлік") : label}
            </button>
          ))}
        </div>

        <ErrorBox error={error} />

        <div className="booking-grid">
          <div>
            {/* ---------- 1. Көлік (қызметкер — алдымен клиент) ---------- */}
            {step === 0 && (
              <div className="card">
                {isStaff && (
                  <ClientPicker client={client} onPick={(c) => { setClient(c); setCarId(null); setError(null); }} onError={setError} />
                )}
                {(isClient || client) && (
                  <>
                    <h3 style={isStaff ? { marginTop: 20 } : undefined}>{isStaff ? t("Клиенттің көлігі") : t("1. Қай көлікті жөндейміз?")}</h3>
                    {!cars && <Loader />}
                    {cars && cars.length > 0 && (
                      <div className="pick-list">
                        {cars.map((c) => (
                          <button key={c.id} type="button" className={`pick ${c.id === carId ? 'on' : ''}`} onClick={() => setCarId(c.id)}>
                            <span className="item-visual item-visual-sm"><Icon name="car" size={26} stroke={1.3} /></span>
                            <span>
                              <b>{c.brand} {c.model}</b>
                              <small>{c.plateNumber}{c.year ? ` · ${c.year}` : ''}{c.bodyType ? ` · ${BODY_LABEL[c.bodyType]}` : ''}</small>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {!showCarForm ? (
                      <button className="btn ghost" style={{ marginTop: 14 }} onClick={() => setShowCarForm(true)}>
                        <Icon name="plus" size={16} /> {t("Жаңа көлік қосу")}
                      </button>
                    ) : (
                      <form className="action grid-form" onSubmit={addCar}>
                        <label>
                          {t("Маркасы*")}
                          <input list="brands" value={carForm.brand} onChange={setC('brand')} required placeholder="Toyota" />
                          <datalist id="brands">{CAR_BRANDS.map((b) => <option key={b} value={b} />)}</datalist>
                        </label>
                        <label>
                          {t("Моделі*")}
                          <input value={carForm.model} onChange={setC('model')} required placeholder="Camry" />
                        </label>
                        <label>
                          {t("Мемл. нөмірі*")}
                          <input value={carForm.plateNumber} onChange={setC('plateNumber')} required placeholder="123 ABC 02" />
                        </label>
                        <label>
                          {t("Кузов түрі")}
                          <select value={carForm.bodyType} onChange={(e) => setCarForm({ ...carForm, bodyType: e.target.value })}>
                            {BODY_TYPES.map((b) => <option key={b} value={b}>{BODY_LABEL[b]}</option>)}
                          </select>
                        </label>
                        <label>
                          {t("Жылы")}
                          <input type="number" min={1950} max={2100} value={carForm.year} onChange={setC('year')} />
                        </label>
                        <div className="form-actions">
                          <button className="btn primary">{t("Қосу")}</button>
                          {cars && cars.length > 0 && <button type="button" className="btn ghost" onClick={() => setShowCarForm(false)}>{t("Жабу")}</button>}
                        </div>
                      </form>
                    )}
                  </>
                )}
                <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
                  <button className="btn primary lg" disabled={!car} onClick={() => go(1)}>{t("Әрі қарай")} <Icon name="arrow" size={16} /></button>
                </div>
              </div>
            )}

            {/* ---------- 2. Қызметтер ---------- */}
            {step === 1 && (
              <div className="card">
                <h3>{t("2. Қандай жұмыс керек?")}</h3>
                <p className="muted small">{t("Бірнешеуін таңдауға болады. Нақты білмесеңіз — «Компьютерлік диагностика» таңдаңыз немесе бұл қадамды өткізіп жіберіңіз: шебер өзі анықтайды.")}</p>
                <div className="pick-list">
                  {Object.entries(grouped).map(([cat, list]) => (
                    <FragmentGroup key={tr(cat)} title={tr(cat)}>
                      {list.map((s) => (
                        <button key={s.id} type="button" className={`pick ${serviceIds.includes(s.id) ? 'on' : ''}`} onClick={() => toggleService(s.id)}>
                          <ItemVisual name={tr(s.name)} small />
                          <span>
                            <b>{tr(s.name)}</b>
                            <small>{money(s.price)} · ~{s.durationMin} {t("мин")}</small>
                          </span>
                        </button>
                      ))}
                    </FragmentGroup>
                  ))}
                </div>
                <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
                  <button className="btn ghost" onClick={() => go(0)}><Icon name="left" size={16} /> {t("Артқа")}</button>
                  <button className="btn primary lg" onClick={() => go(2)}>
                    {chosen.length ? t("Әрі қарай") : t("Өткізіп жіберу")} <Icon name="arrow" size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* ---------- 3. Күн мен уақыт ---------- */}
            {step === 2 && (
              <div className="card">
                <h3>{t("3. Қашан келесіз?")}</h3>
                <DatePicker date={date} duration={duration} onDate={(d) => { setDate(d); setSlot(null); }} />
                {date ? (
                  <>
                    <h4>{prettyDate(date)} {t("— бос уақыттар")}</h4>
                    <SlotPicker date={date} slot={slot} onSlot={setSlot} duration={duration} />
                  </>
                ) : (
                  <p className="muted" style={{ marginTop: 14 }}><Icon name="info" size={15} /> {t("Алдымен күнтізбеден күнді басыңыз.")}</p>
                )}
                <div className="row" style={{ justifyContent: 'space-between', marginTop: 18 }}>
                  <button className="btn ghost" onClick={() => go(1)}><Icon name="left" size={16} /> {t("Артқа")}</button>
                  <button className="btn primary lg" disabled={!slot} onClick={() => go(3)}>{t("Әрі қарай")} <Icon name="arrow" size={16} /></button>
                </div>
              </div>
            )}

            {/* ---------- 4. Растау ---------- */}
            {step === 3 && (
              <div className="card">
                <h3>{t("4. Ақаулықты сипаттаңыз және растаңыз")}</h3>
                <label>
                  {t("Не мазалайды? (міндетті емес)")}
                  <textarea rows={4} value={complaint} onChange={(e) => setComplaint(e.target.value)}
                    placeholder={t("Мысалы: тежегенде сықырлайды, Check Engine жанып тұр, кондиционер суытпайды...")} maxLength={1000} />
                </label>
                <div className="hint" style={{ marginTop: 14 }}>
                  <Icon name="info" />
                  <span>{t("Көрсетілген баға — алдын ала. Нақты смета диагностикадан кейін бекітіледі және клиент оны кабинетте")} <b>{t("мақұлдағаннан")}</b> {t("кейін ғана жөндеу басталады.")}</span>
                </div>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <button className="btn ghost" onClick={() => go(2)}><Icon name="left" size={16} /> {t("Артқа")}</button>
                  <button className="btn primary lg" disabled={busy} onClick={submit}>
                    {busy && <span className="spin" />} <Icon name="check" size={16} stroke={2.4} /> {t("Жазылуды растау")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ---------- Қорытынды ---------- */}
          <aside className="card summary">
            <h3>{isStaff ? t("Жазылу") : t("Сіздің жазылуыңыз")}</h3>
            <dl>
              {isStaff && <><dt>{t("Клиент")}</dt><dd>{client ? <>{client.fullName}<div className="muted small">{client.phone}</div></> : <span className="muted">{t("Таңдалмаған")}</span>}</dd></>}
              <dt>{t("Көлік")}</dt>
              <dd>{car ? <>{car.brand} {car.model}<br /><span className="plate" style={{ fontSize: 11, padding: '1px 6px', marginTop: 4 }}>{car.plateNumber}</span></> : <span className="muted">{t("Таңдалмаған")}</span>}</dd>
              <dt>{t("Күні")}</dt>
              <dd>{date ? prettyDate(date) : <span className="muted">—</span>}</dd>
              <dt>{t("Уақыты")}</dt>
              <dd>{slot ? `${slot.time}–${slot.end}` : <span className="muted">—</span>}</dd>
              <dt>{t("Жұмыстар")}</dt>
              <dd>{chosen.length ? chosen.map((s) => <div key={s.id}>• {tr(s.name)}</div>) : <span className="muted">{t("Диагностика кезінде анықталады")}</span>}</dd>
              {minutes > 0 && <><dt>{t("Ұзақтығы")}</dt><dd>~{minutes} {t("мин")}</dd></>}
            </dl>
            <div className="sum-total">
              <span>{t("Алдын ала баға")}</span>
              <b>{chosen.length ? money(sum) : '—'}</b>
            </div>
            <p className="muted small">{t("Бөлшектер бағасы сметаға диагностикадан кейін қосылады.")}</p>
          </aside>
        </div>
      </div>
    </div>
  );

  function setC(k: keyof typeof emptyCar) {
    return (e: ChangeEvent<HTMLInputElement>) => setCarForm({ ...carForm, [k]: e.target.value });
  }
}

function FragmentGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <div className="pick-cat">{title}</div>
      {children}
    </>
  );
}

/* ============================ Клиентті табу / тіркеу (қабылдаушы) ============================ */

function ClientPicker({ client, onPick, onError }: {
  client: Pick<User, 'id' | 'fullName' | 'phone'> | null;
  onPick: (c: Pick<User, 'id' | 'fullName' | 'phone'> | null) => void;
  onError: (e: string | null) => void;
}) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<CrmClient[] | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyClient);

  useEffect(() => {
    if (q.trim().length < 2) return setFound(null);
    const t = setTimeout(() => {
      api.get<CrmClient[]>(`/crm/clients?q=${encodeURIComponent(q.trim())}`).then(setFound).catch((e) => onError(e.message));
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    onError(null);
    try {
      const c = await api.post<User>('/crm/clients', { ...form, email: form.email || undefined });
      onPick(c);
      setShowNew(false);
      setForm(emptyClient);
    } catch (err) {
      onError((err as Error).message);
    }
  };

  if (client) {
    return (
      <div className="action" style={{ margin: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="order-car">
            <span className="account-ic"><Icon name="user" size={18} /></span>
            <div><b>{client.fullName}</b><div className="muted small">{client.phone ?? '—'}</div></div>
          </div>
          <button className="btn sm ghost" onClick={() => onPick(null)}>{t("Басқа клиент")}</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h3>{t("1. Клиентті табыңыз")}</h3>
      <div className="row">
        <div className="search-inline" style={{ flex: 1, position: 'relative' }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Аты, телефон немесе мемл. нөмір...")} autoFocus />
        </div>
        <button className="btn" onClick={() => setShowNew((v) => !v)}><Icon name={showNew ? 'x' : 'plus'} size={16} />{t("Жаңа клиент")}</button>
      </div>
      {showNew && (
        <form className="action grid-form" onSubmit={create}>
          <label>{t("Аты-жөні*")}<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} /></label>
          <label>{t("Телефон*")}<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required placeholder="+7 7__ ___ __ __" /></label>
          <label>{t("Email (міндетті емес)")}<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <div className="form-actions"><button className="btn primary">{t("Тіркеу")}</button></div>
        </form>
      )}
      {found && found.length === 0 && <p className="muted" style={{ marginTop: 12 }}>{t("Клиент табылмады — «Жаңа клиент» батырмасымен тіркеңіз.")}</p>}
      {found && found.length > 0 && (
        <div className="pick-list" style={{ marginTop: 12 }}>
          {found.slice(0, 12).map((c) => (
            <button key={c.id} type="button" className="pick" onClick={() => onPick(c)}>
              <span className="account-ic"><Icon name="user" size={18} /></span>
              <span>
                <b>{c.fullName}</b>
                <small>{c.phone ?? c.email} · {c.cars.map((x) => x.plateNumber).join(', ') || t("көлік жоқ")}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
