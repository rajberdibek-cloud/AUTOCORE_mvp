/**
 * AUTOCORE — API интеграциялық тесттері (node:test, қосымша кітапханасыз).
 * Іске қосу: API жұмыс істеп тұруы керек және seed жасалған болуы керек.
 *   npm test                      (локалды, http://localhost:3000)
 *   API=http://localhost:3000 npm test
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const API = (process.env.API || 'http://localhost:3000') + '/api';
const tokens = {};

async function call(method, path, body, who) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: `Bearer ${tokens[who]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

const login = async (email) => (await call('POST', '/auth/login', { email, password: 'password123' })).data.accessToken;

/** Бос күн мен уақытты күнтізбеден табу */
async function freeSlot(duration = 60) {
  const now = new Date();
  for (let m = 0; m < 2; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() + m, 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const cal = (await call('GET', `/booking/calendar?month=${month}&duration=${duration}`)).data;
    for (const day of cal.days.filter((x) => !x.closed && !x.past && !x.full && !x.tooFar)) {
      const s = (await call('GET', `/booking/slots?date=${day.date}&duration=${duration}`)).data;
      const slot = s.slots.find((x) => x.available);
      if (slot) return slot;
    }
  }
  throw new Error('Бос слот табылмады');
}

let car; // демо клиенттің бос көлігі (Lexus RX 350)
let orderId;

before(async () => {
  tokens.client = await login('client@sto.kz');
  tokens.receiver = await login('receiver@sto.kz');
  tokens.mechanic = await login('mechanic@sto.kz');
  tokens.admin = await login('admin@sto.kz');
  const cars = (await call('GET', '/cars', null, 'client')).data;
  car = cars.find((c) => c.plateNumber === '050LEX02');
  assert.ok(car, 'демо көлік табылды');
  // Алдыңғы тесттен қалған белсенді жазылу болса — болдырмаймыз
  const orders = (await call('GET', '/work-orders', null, 'client')).data;
  for (const o of orders.filter((x) => x.carId === car.id && ['BOOKED', 'DIAGNOSING', 'ESTIMATED'].includes(x.status))) {
    await call('POST', `/work-orders/${o.id}/cancel`, { reason: 'test cleanup' }, 'client');
  }
});

test('қате құпиясөз → 401', async () => {
  const r = await call('POST', '/auth/login', { email: 'client@sto.kz', password: 'wrong-pass' });
  assert.equal(r.status, 401);
});

test('токенсіз жеке деректер жабық → 401, механикке статистика жабық → 403', async () => {
  assert.equal((await call('GET', '/work-orders')).status, 401);
  assert.equal((await call('GET', '/stats', null, 'mechanic')).status, 403);
});

test('толық күнге жазылу мүмкін емес → 409', async () => {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const cal = (await call('GET', `/booking/calendar?month=${month}`)).data;
  const full = cal.days.find((d) => d.full);
  if (!full) return; // айдың соңында толық күн болмауы мүмкін
  const slots = (await call('GET', `/booking/slots?date=${full.date}`)).data.slots;
  const r = await call('POST', '/work-orders/book', { carId: car.id, complaint: 'Тест: толық күн', scheduledAt: slots[0].start }, 'client');
  assert.equal(r.status, 409);
});

test('3 сағаттық жұмыс 17:00-ге сыймайды → 400', async () => {
  const slot = await freeSlot();
  const date = new Date(slot.start);
  const late = new Date(date);
  late.setTime(Date.parse(`${new Date(date.getTime() + 5 * 3600e3).toISOString().slice(0, 10)}T17:00:00+05:00`));
  const services = (await call('GET', '/services')).data;
  const grm = services.find((s) => s.durationMin >= 180);
  const r = await call('POST', '/work-orders/book', { carId: car.id, complaint: 'Тест: ұзақ жұмыс', scheduledAt: late.toISOString(), serviceIds: [grm.id] }, 'client');
  assert.equal(r.status, 400);
});

test('бос уақытқа жазылу → BOOKED + бақылау коды; сол көлікке қайта → 409', async () => {
  const slot = await freeSlot();
  const r = await call('POST', '/work-orders/book', { carId: car.id, complaint: 'Тест: диагностика', scheduledAt: slot.start, serviceIds: [1] }, 'client');
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.status, 'BOOKED');
  assert.match(r.data.trackingCode, /^AC-[A-Z0-9]{6}$/);
  orderId = r.data.id;
  const dup = await call('POST', '/work-orders/book', { carId: car.id, complaint: 'Тест: қайта', scheduledAt: slot.start }, 'client');
  assert.equal(dup.status, 409);
});

test('жазылуды басқа уақытқа ауыстыру', async () => {
  const cur = (await call('GET', `/work-orders/${orderId}`, null, 'client')).data;
  const slots = (await call('GET', `/booking/slots?date=${new Date(cur.scheduledAt).toISOString().slice(0, 10)}&exclude=${orderId}`)).data.slots;
  const other = slots.find((s) => s.available && s.start !== new Date(cur.scheduledAt).toISOString()) ?? (await freeSlot());
  const r = await call('POST', `/work-orders/${orderId}/reschedule`, { scheduledAt: other.start }, 'client');
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(new Date(r.data.scheduledAt).toISOString(), other.start);
  assert.ok(r.data.statusLogs.some((l) => /ауыстырылды/.test(l.comment ?? '')));
});

test('толық процесс: қабылдау → смета → клиент мақұлдауы → жөндеу → шот → төлем → пікір', async () => {
  const mechanic = (await call('GET', '/users?role=MECHANIC', null, 'receiver')).data[0];
  let r = await call('POST', `/work-orders/${orderId}/accept`, { mechanicId: mechanic.id }, 'receiver');
  assert.equal(r.data.status, 'DIAGNOSING');

  r = await call('POST', `/work-orders/${orderId}/estimate`, null, 'receiver');
  assert.equal(r.data.status, 'ESTIMATED');
  assert.equal(r.data.approval, 'PENDING');

  // Клиент мақұлдамай жөндеу басталмайды
  r = await call('POST', `/work-orders/${orderId}/start`, null, 'receiver');
  assert.equal(r.status, 400);

  r = await call('POST', `/work-orders/${orderId}/approve`, null, 'client');
  assert.equal(r.data.approval, 'APPROVED');

  r = await call('POST', `/work-orders/${orderId}/start`, null, 'receiver');
  assert.equal(r.data.status, 'IN_PROGRESS');

  for (const s of r.data.services) {
    await call('PATCH', `/work-orders/${orderId}/services/${s.id}`, { isDone: true }, 'receiver');
  }
  r = await call('POST', `/work-orders/${orderId}/complete`, null, 'receiver');
  assert.equal(r.data.status, 'COMPLETED');
  assert.equal(r.data.progress, 100);

  const inv = await call('POST', '/invoices', { workOrderId: orderId }, 'receiver');
  assert.equal(inv.status, 201);
  const paid = await call('POST', `/invoices/${inv.data.id}/pay`, { paymentMethod: 'CARD' }, 'receiver');
  assert.equal(paid.data.status, 'PAID');

  r = await call('POST', `/work-orders/${orderId}/review`, { rating: 5, text: 'Тест пікірі' }, 'client');
  assert.equal(r.status, 201);
  assert.equal(r.data.status, 'CLOSED');
  assert.equal(r.data.review.rating, 5);
});

test('онлайн бақылау: дұрыс нөмір → 200, қате нөмір → 404', async () => {
  const o = (await call('GET', `/work-orders/${orderId}`, null, 'client')).data;
  const ok = await call('GET', `/tracking/${o.trackingCode}?plate=${encodeURIComponent(o.car.plateNumber)}`);
  assert.equal(ok.status, 200);
  assert.equal(ok.data.client, undefined, 'жеке деректер көрсетілмейді');
  const bad = await call('GET', `/tracking/${o.trackingCode}?plate=000AAA00`);
  assert.equal(bad.status, 404);
});

test('клиент жазылуды болдырмайды → орын босайды', async () => {
  const slot = await freeSlot();
  const r = await call('POST', '/work-orders/book', { carId: car.id, complaint: 'Тест: болдырмау', scheduledAt: slot.start }, 'client');
  assert.equal(r.status, 201);
  const date = slot.start.slice(0, 10);
  const before = (await call('GET', `/booking/slots?date=${date}`)).data.slots.find((s) => s.start === slot.start);
  const c = await call('POST', `/work-orders/${r.data.id}/cancel`, { reason: 'Тест' }, 'client');
  assert.equal(c.data.status, 'CANCELLED');
  const after = (await call('GET', `/booking/slots?date=${date}`)).data.slots.find((s) => s.start === slot.start);
  assert.equal(after.free, before.free + 1);
});

test('механик ұсыныстары: мамандығы сәйкес механик ұсынылады; бос емес бокс → 409', async () => {
  const slot = await freeSlot();
  const services = (await call('GET', '/services')).data;
  const ac = services.find((s) => s.specialty === 'AC');
  const r = await call('POST', '/work-orders/book', { carId: car.id, complaint: 'Тест: кондиционер', scheduledAt: slot.start, serviceIds: [ac.id] }, 'client');
  assert.equal(r.status, 201);
  const sug = (await call('GET', `/work-orders/${r.data.id}/suggestions`, null, 'receiver')).data;
  assert.deepEqual(sug.need, ['AC']);
  const rec = sug.mechanics.find((m) => m.recommended);
  if (rec) assert.ok(rec.specialties.includes('AC') || !sug.mechanics.some((m) => m.worksToday && m.specialties.includes('AC')));
  const board = (await call('GET', '/workshop', null, 'receiver')).data;
  const busyBay = board.bays.find((b) => b.order)?.bay;
  if (busyBay) {
    const bad = await call('POST', `/work-orders/${r.data.id}/accept`, { mechanicId: sug.mechanics[0].id, bay: busyBay }, 'receiver');
    assert.equal(bad.status, 409);
  }
  await call('POST', `/work-orders/${r.data.id}/cancel`, { reason: 'Тест' }, 'client');
});
