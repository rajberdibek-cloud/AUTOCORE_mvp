export type BodyType = 'SEDAN' | 'HATCHBACK' | 'CROSSOVER' | 'SUV' | 'MINIVAN' | 'PICKUP';
export type Role = 'CLIENT' | 'RECEIVER' | 'MECHANIC' | 'ADMIN';
export type OrderStatus =
  | 'BOOKED'
  | 'DIAGNOSING'
  | 'ESTIMATED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CLOSED'
  | 'CANCELLED';

/** Prisma Decimal JSON-да жол ретінде келеді */
export type Money = string | number;

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  role: Role;
  isActive?: boolean;
  createdAt?: string;
  specialties?: string[];
  workDays?: number[];
  _count?: { cars: number; clientOrders: number; mechanicOrders: number };
}

export interface Car {
  id: number;
  ownerId: number;
  brand: string;
  model: string;
  year?: number | null;
  vin?: string | null;
  plateNumber: string;
  bodyType?: BodyType | null;
  mileage?: number | null;
  owner?: Pick<User, 'id' | 'fullName' | 'phone'>;
  _count?: { orders: number };
}

export interface Service {
  id: number;
  name: string;
  category: string;
  specialty?: string;
  description?: string | null;
  price: Money;
  durationMin: number;
  isActive: boolean;
}

export interface SparePart {
  id: number;
  sku: string;
  name: string;
  brand?: string | null;
  category: string;
  carBrands?: string | null;
  unit: string;
  price: Money;
  stockQty: number;
  minQty: number;
}

export interface OrderServiceItem {
  id: number;
  serviceId: number;
  quantity: number;
  price: Money;
  isDone: boolean;
  doneAt?: string | null;
  service: Service;
}

export interface OrderPartItem {
  id: number;
  sparePartId: number;
  quantity: number;
  price: Money;
  writtenOff: boolean;
  writtenOffAt?: string | null;
  sparePart: SparePart;
}

export interface StatusLog {
  id: number;
  status: OrderStatus;
  comment?: string | null;
  createdAt: string;
  changedBy?: { fullName: string; role: Role } | null;
}

export interface Invoice {
  id: number;
  number: string;
  workOrderId: number;
  laborTotal: Money;
  partsTotal: Money;
  total: Money;
  status: 'UNPAID' | 'PAID';
  paymentMethod?: string | null;
  issuedAt: string;
  paidAt?: string | null;
  workOrder?: WorkOrder;
}

export type Approval = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Review {
  id: number;
  rating: number;
  text?: string | null;
  createdAt: string;
}

export interface PublicReview extends Review {
  author: string;
  car: string;
  mechanic: string | null;
}

export interface WorkOrder {
  id: number;
  trackingCode: string;
  slots: number;
  bay?: number | null;
  approval?: Approval | null;
  approvedAt?: string | null;
  review?: Review | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  carId: number;
  clientId: number;
  receiverId?: number | null;
  mechanicId?: number | null;
  status: OrderStatus;
  complaint: string;
  diagnosis?: string | null;
  scheduledAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  laborTotal: Money;
  partsTotal: Money;
  total: Money;
  createdAt: string;
  updatedAt: string;
  car: Car;
  client?: Pick<User, 'id' | 'fullName' | 'phone' | 'email'>;
  receiver?: Pick<User, 'id' | 'fullName' | 'phone' | 'email'> | null;
  mechanic?: Pick<User, 'id' | 'fullName' | 'phone' | 'email' | 'specialties'> | null;
  services?: OrderServiceItem[] | { isDone: boolean }[];
  parts?: OrderPartItem[];
  invoice?: Invoice | null;
  statusLogs?: StatusLog[];
  progress?: number;
}

export interface WorkOrderDetail extends WorkOrder {
  services: OrderServiceItem[];
  parts: OrderPartItem[];
  statusLogs: StatusLog[];
  progress: number;
}

/* ============================ Жазылу ============================ */

export interface Slot {
  time: string;
  end: string;
  tooLate: boolean;
  start: string;
  capacity: number;
  booked: number;
  free: number;
  past: boolean;
  available: boolean;
}

export interface CalendarDay {
  date: string;
  closed: boolean;
  past: boolean;
  tooFar: boolean;
  total: number;
  free: number;
  full: boolean;
}

export interface ScheduleSlot extends Slot {
  orders: WorkOrder[];
}

/* ============================ Статистика / CRM ============================ */

export interface Stats {
  kpi: {
    revenue: number;
    revenueMonth: number;
    ordersTotal: number;
    activeOrders: number;
    todayBookings: number;
    clients: number;
    avgCheck: number;
    cancelRate: number;
    lowStock: number;
    rating: number | null;
    reviews: number;
  };
  byStatus: { status: OrderStatus; count: number }[];
  months: { month: string; revenue: number; orders: number }[];
  upcoming: { date: string; count: number; capacity: number }[];
  topServices: { name: string; count: number; revenue: number }[];
  mechanics: { id: number; fullName: string; isActive: boolean; active: number; done: number; rating: number | null; specialties: string[] }[];
  carBrands: { brand: string; count: number }[];
  lowStock: SparePart[];
}

export interface CrmClient {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  isActive: boolean;
  createdAt: string;
  cars: Pick<Car, 'id' | 'brand' | 'model' | 'plateNumber'>[];
  visits: number;
  cancelled: number;
  active: number;
  spent: number;
  lastVisit: string | null;
  nextVisit: string | null;
  notes: number;
  segment: 'VIP' | 'Тұрақты' | 'Жаңа';
}

export interface ClientNote {
  id: number;
  text: string;
  createdAt: string;
  author: { fullName: string; role: Role };
}

export interface CrmClientDetail {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  isActive: boolean;
  createdAt: string;
  cars: Car[];
  orders: WorkOrder[];
  notes: ClientNote[];
  spent: number;
}

export interface StockMovement {
  id: number;
  type: 'IN' | 'OUT' | 'RETURN';
  quantity: number;
  comment?: string | null;
  createdAt: string;
  sparePart: { id: number; name: string; sku: string; unit: string };
  user?: { fullName: string; role: Role } | null;
  workOrder?: { id: number; trackingCode: string } | null;
}

export interface Tracking {
  id: number;
  trackingCode: string;
  status: OrderStatus;
  approval?: Approval | null;
  scheduledAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  complaint: string;
  diagnosis?: string | null;
  car: { brand: string; model: string; year?: number | null; plateNumber: string };
  mechanic: string | null;
  services: { id: number; name: string; quantity: number; price: Money; isDone: boolean; doneAt?: string | null }[];
  parts: { id: number; name: string; unit: string; quantity: number; price: Money }[];
  laborTotal: Money;
  partsTotal: Money;
  total: Money;
  progress: number;
  invoice: { number: string; status: 'PAID' | 'UNPAID'; total: Money; paidAt?: string | null } | null;
  statusLogs: StatusLog[];
}

/* ============================ Цех / механиктер ============================ */

export interface MechanicSuggestion {
  id: number;
  fullName: string;
  specialties: string[];
  worksToday: boolean;
  load: number;
  matched: string[];
  score: number;
  reasons: string[];
  recommended?: boolean;
}

export interface Suggestions {
  need: string[];
  heavy: boolean;
  bodyType: BodyType | null;
  mechanics: MechanicSuggestion[];
  freeBays: number[];
  bay: number | null;
}

export interface WorkshopOrder extends WorkOrder {
  works: number;
  done: number;
}

export interface Workshop {
  date: string;
  updatedAt: string;
  bays: { bay: number; order: WorkshopOrder | null }[];
  unplaced: WorkshopOrder[];
  mechanics: { id: number; fullName: string; specialties: string[]; workDays: number[]; status: 'BUSY' | 'FREE' | 'OFF'; bays: number[]; jobs: number }[];
  queue: WorkOrder[];
  ready: WorkOrder[];
  summary: { busyBays: number; totalBays: number; waiting: number; ready: number };
}
