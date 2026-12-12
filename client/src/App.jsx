// Defines application routes: public Home/Auth pages and role-protected workspaces.
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { ToastProvider } from './components/Toast';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Clients from './pages/Clients';
import ClientDetail from './pages/ClientDetail';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Invoice from './pages/Invoice';
import Calendar from './pages/Calendar';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import BookVideo from './pages/BookVideo';
import ClientPortal from './pages/ClientPortal';
import BookSession from './pages/BookSession';
import AdminAppointments from './pages/AdminAppointments';
import Payments from './pages/Payments';
import History from './pages/History';
import Portfolio from './pages/Portfolio';
import AdminPortfolio from './pages/AdminPortfolio';

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/clients/:id" element={<ClientDetail />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/projects/:id/invoice" element={<Invoice />} />
            <Route path="/appointments" element={<AdminAppointments />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/history" element={<History />} />
            <Route path="/portfolio/manage" element={<AdminPortfolio />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['client']} />}>
          <Route element={<Layout />}>
            <Route path="/portal" element={<ClientPortal />} />
            <Route path="/portal/projects/:id" element={<ClientPortal />} />
            <Route path="/portal/projects/:id/invoice" element={<Invoice />} />
            <Route path="/book-video" element={<BookVideo />} />
            <Route path="/book-session" element={<BookSession />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/payments" element={<Payments />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider>
  );
}
