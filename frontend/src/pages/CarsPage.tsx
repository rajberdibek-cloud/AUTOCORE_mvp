import { t } from '../i18n';
import { ChangeEvent, FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { BODY_LABEL, BODY_TYPES } from '../labels';
import { Empty, ErrorBox, Guide, Icon, Loader, PageBanner, useLoad } from '../components/ui';
import { Car } from '../types';
import CarHistoryDialog from '../components/CarHistoryDialog';

const POPULAR_BRANDS = ['Toyota', 'Hyundai', 'Kia', 'Chevrolet', 'Lada', 'Volkswagen', 'Nissan', 'Lexus', 'Mercedes-Benz', 'BMW', 'Audi', 'Skoda', 'Renault', 'Mitsubishi', 'Honda', 'Mazda', 'Subaru', 'Haval', 'Chery', 'Geely'];

const emptyCar = { brand: '', model: '', year: '', vin: '', plateNumber: '', mileage: '', bodyType: 'SEDAN' };

/** Клиент: көліктерін басқару және диагностикаға жазылу */
export default function CarsPage() {
  const navigate = useNavigate();
  const { data: cars, error, reload, loading } = useLoad(() => api.get<Car[]>('/cars'));
  const [carForm, setCarForm] = useState(emptyCar);
  const [showCarForm, setShowCarForm] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [historyCar, setHistoryCar] = useState<Car | null>(null);

  const addCar = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await api.post('/cars', {
        brand: carForm.brand,
        model: carForm.model,
        plateNumber: carForm.plateNumber,
        bodyType: carForm.bodyType,
        year: carForm.year ? Number(carForm.year) : undefined,
        vin: carForm.vin || undefined,
        mileage: carForm.mileage ? Number(carForm.mileage) : undefined,
      });
      setCarForm(emptyCar);
      setShowCarForm(false);
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  const removeCar = async (car: Car) => {
    if (!window.confirm(t("{0} {1} өшірілсін бе?", car.brand, car.model))) return;
    try {
      await api.del(`/cars/${car.id}`);
      reload();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  const setC = (k: keyof typeof emptyCar) => (e: ChangeEvent<HTMLInputElement>) =>
    setCarForm({ ...carForm, [k]: e.target.value });

  return (
    <div>
      <PageBanner
        title={t("Менің көліктерім")}
        action={
          <button className="btn primary" onClick={() => setShowCarForm((v) => !v)}>
            <Icon name={showCarForm ? 'x' : 'plus'} size={16} /> {showCarForm ? t("Жабу") : t("Көлік қосу")}
          </button>
        }
      />
      <div className="container page-body">
        <Guide
          id="cars"
          steps={[
            <><b>{t("«Көлік қосу»")}</b> {t("— маркасы, моделі және мемлекеттік нөмірі жеткілікті.")}</>,
            <>{t("Көлік карточкасындағы")} <b>{t("«Жазылу»")}</b> {t("батырмасы — бос уақытты таңдау бетіне апарады.")}</>,
            <><b>{t("«Тарихы»")}</b> {t("— бұрынғы жөндеулер, ауыстырылған бөлшектер және жұмсалған сома.")}</>,
            <>{t("Белсенді жазылуы бар көлікті өшіруге болмайды — алдымен жазылуды болдырмаңыз.")}</>,
          ]}
        />
        <ErrorBox error={error || msg} />

        {showCarForm && (
          <form className="card grid-form" onSubmit={addCar}>
            <label>
              {t("Маркасы*")}
              <input list="brands" value={carForm.brand} onChange={setC('brand')} required />
              <datalist id="brands">
                {POPULAR_BRANDS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </label>
            <label>
              {t("Моделі*")}
              <input value={carForm.model} onChange={setC('model')} required />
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
              {t("Шығарылған жылы")}
              <input type="number" value={carForm.year} onChange={setC('year')} min={1950} max={2100} />
            </label>
            <label>
              VIN
              <input value={carForm.vin} onChange={setC('vin')} minLength={17} maxLength={17} />
            </label>
            <label>
              {t("Жүрісі (км)")}
              <input type="number" value={carForm.mileage} onChange={setC('mileage')} min={0} />
            </label>
            <div className="form-actions">
              <button className="btn primary">{t("Сақтау")}</button>
            </div>
          </form>
        )}

        {loading && !cars && <Loader />}
        {cars?.length === 0 && (
          <Empty icon="car" title={t("Әзірге көлік қосылмаған")}>
            {t("Көлігіңізді қосып, диагностикаға жазылыңыз.")}
          </Empty>
        )}
        <div className="cards">
          {cars?.map((car, i) => (
            <div key={car.id} className="card car-card" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="car-media">
                <Icon name="car" size={84} stroke={1.1} />
                <span className="plate">{car.plateNumber}</span>
              </div>
              <div className="car-body">
                <div className="car-title">
                  {car.brand} {car.model} {car.year ? <span className="muted">({car.year})</span> : ''}
                </div>
                <dl className="car-specs">
                  <div><dt>{t("Кузов")}</dt><dd>{car.bodyType ? BODY_LABEL[car.bodyType] : '—'}</dd></div>
                  <div><dt>VIN</dt><dd>{car.vin || '—'}</dd></div>
                  <div><dt>{t("Жүрісі")}</dt><dd>{car.mileage ? t("{0} км", car.mileage.toLocaleString('ru-RU')) : '—'}</dd></div>
                </dl>
                <div className="car-actions">
                  <button className="btn primary" onClick={() => navigate(`/booking?car=${car.id}`)}>
                    <Icon name="calendar" size={16} /> {t("Жазылу")}
                  </button>
                  <button className="btn" onClick={() => setHistoryCar(car)} title={t("Көлік тарихы")}>
                    <Icon name="list" size={16} /> {t("Тарихы")}
                  </button>
                  <button className="btn ghost" onClick={() => removeCar(car)} aria-label={t("Өшіру")} title={t("Өшіру")}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {historyCar && <CarHistoryDialog car={historyCar} onClose={() => setHistoryCar(null)} />}
    </div>
  );
}
