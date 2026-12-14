import { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import { Loader } from './components/ui';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import BookingPage from './pages/BookingPage';
import CarsPage from './pages/CarsPage';
import CrmPage from './pages/CrmPage';
import HomePage from './pages/HomePage';
import InvoicesPage from './pages/InvoicesPage';
import OrderDetailPage from './pages/OrderDetailPage';
import OrdersPage from './pages/OrdersPage';
import PartsCatalogPage from './pages/PartsCatalogPage';
import PrintPage from './pages/PrintPage';
import ProfilePage from './pages/ProfilePage';
import SchedulePage from './pages/SchedulePage';
import ServicesCatalogPage from './pages/ServicesCatalogPage';
import ServicesPage from './pages/ServicesPage';
import TrackPage from './pages/TrackPage';
import UsersPage from './pages/UsersPage';
import WorkshopPage from './pages/WorkshopPage';
import WarehousePage from './pages/WarehousePage';
import { homeFor } from './labels';
import { Role } from './types';

const STAFF: Role[] = ['ADMIN', 'RECEIVER'];
const ALL_STAFF: Role[] = ['ADMIN', 'RECEIVER', 'MECHANIC'];

/** Рөл бойынша қорғау: кірмеген — кіру бетіне, рұқсат жоқ — басты бетке */
function RequireRole({ roles, children }: { roles?: Role[]; children: ReactElement }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="center"><Loader /></div>;

  return (
    <Routes>
      {/* Басып шығару беті — шапкасыз */}
      <Route path="/orders/:id/print" element={<RequireRole><PrintPage /></RequireRole>} />
      <Route element={<Layout />}>
        {/* Ашық беттер */}
        <Route index element={<HomePage />} />
        <Route path="/services" element={<ServicesCatalogPage />} />
        <Route path="/parts" element={<PartsCatalogPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/track/:code" element={<TrackPage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/login" element={user ? <Navigate to={homeFor(user.role)} replace /> : <AuthPage mode="login" />} />
        <Route path="/register" element={user ? <Navigate to="/booking" replace /> : <AuthPage mode="register" />} />

        {/* Кабинет */}
        <Route path="/profile" element={<RequireRole><ProfilePage /></RequireRole>} />
        <Route path="/cars" element={<RequireRole roles={['CLIENT']}><CarsPage /></RequireRole>} />
        <Route path="/orders" element={<RequireRole><OrdersPage /></RequireRole>} />
        <Route path="/orders/:id" element={<RequireRole><OrderDetailPage /></RequireRole>} />
        <Route path="/invoices" element={<RequireRole roles={['CLIENT', ...STAFF]}><InvoicesPage /></RequireRole>} />

        {/* Қызметкерлер */}
        <Route path="/workshop" element={<RequireRole roles={ALL_STAFF}><WorkshopPage /></RequireRole>} />
        <Route path="/schedule" element={<RequireRole roles={ALL_STAFF}><SchedulePage /></RequireRole>} />
        <Route path="/warehouse" element={<RequireRole roles={ALL_STAFF}><WarehousePage /></RequireRole>} />
        <Route path="/crm" element={<RequireRole roles={STAFF}><CrmPage /></RequireRole>} />
        <Route path="/admin" element={<RequireRole roles={STAFF}><AdminPage /></RequireRole>} />
        <Route path="/admin/services" element={<RequireRole roles={STAFF}><ServicesPage /></RequireRole>} />
        <Route path="/admin/users" element={<RequireRole roles={['ADMIN']}><UsersPage /></RequireRole>} />

        <Route path="*" element={<Navigate to={user ? homeFor(user.role) : '/'} replace />} />
      </Route>
    </Routes>
  );
}
