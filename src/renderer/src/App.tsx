import React, { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SidebarProvider, useSidebar } from './context/SidebarContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Ban } from 'lucide-react';

// Lazy load pages
const Inventory = lazy(() => import('./pages/Inventory').then(m => ({ default: m.Inventory })));
const Sales = lazy(() => import('./pages/Sales').then(m => ({ default: m.Sales })));
const Suppliers = lazy(() => import('./pages/Suppliers').then(m => ({ default: m.Suppliers })));
const Clients = lazy(() => import('./pages/Clients').then(m => ({ default: m.Clients })));
const Employees = lazy(() => import('./pages/Employees').then(m => ({ default: m.Employees })));
const Expenses = lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })));
const Categories = lazy(() => import('./pages/Categories').then(m => ({ default: m.Categories })));
const Balance = lazy(() => import('./pages/Balance').then(m => ({ default: m.Balance })));
const SalesHistory = lazy(() => import('./pages/SalesHistory').then(m => ({ default: m.SalesHistory })));
const AccountingMenu = lazy(() => import('./pages/AccountingMenu').then(m => ({ default: m.AccountingMenu })));
const Statistics = lazy(() => import('./pages/Statistics').then(m => ({ default: m.Statistics })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const Ayuda = lazy(() => import('./pages/Ayuda').then(m => ({ default: m.Ayuda })));

const PageLoader = () => {
  const { colors } = useTheme();
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 'calc(100vh - 64px)', color: colors.textSecondary }}>
      Cargando...
    </div>
  );
};

const ProtectedRoute = ({ children, module }: { children: React.ReactNode; module?: string }) => {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();
  const { colors } = useTheme();

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: colors.textSecondary }}>Cargando...</div>;
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (module && !hasPermission(module)) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 'calc(100vh - 64px)', gap: 12 }}>
        <Ban size={48} color="#ef4444" />
        <h2 style={{ color: colors.textHeading }}>Acceso denegado</h2>
        <p style={{ color: colors.textSecondary }}>No tienes permisos para esta sección.</p>
      </div>
    );
  }
  return <>{children}</>;
};

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { sidebarWidth } = useSidebar();
  return (
    <div style={{ display: 'flex', height: '100vh', backgroundColor: colors.bgPrimary }}>
      <Sidebar />
      <div style={{ flex: 1, marginLeft: sidebarWidth, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <TopBar user={user} />
        <div style={{ flex: 1, overflow: 'auto', backgroundColor: colors.bgPrimary }}>{children}</div>
      </div>
    </div>
  );
};

const AppContent = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { colors } = useTheme();

  if (isLoading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: colors.textSecondary }}>Cargando...</div>;
  }

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/" element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />} />

      {/* Main routes */}
      {[
        { path: '/dashboard', module: 'dashboard', component: <Dashboard /> },
        { path: '/vender', module: 'vender', component: <Sales /> },
        { path: '/inventario', module: 'inventario', component: <Inventory /> },

        { path: '/clientes', module: 'clientes', component: <Clients /> },
        { path: '/proveedores', module: 'proveedores', component: <Suppliers /> },
        { path: '/empleados', module: 'empleados', component: <Employees /> },
        { path: '/gastos', module: 'gastos', component: <Expenses /> },
        { path: '/balance', module: 'balance', component: <Balance /> },
        { path: '/contabilidad', module: 'contabilidad', component: <AccountingMenu /> },
        { path: '/categorias', module: 'categorias', component: <Categories /> },
        { path: '/historial', module: 'recibos', component: <SalesHistory /> },
        { path: '/estadisticas', module: 'estadisticas', component: <Statistics /> },
        { path: '/configuracion', module: 'configuracion', component: <Settings /> },
        { path: '/ayuda', component: <Ayuda /> },
      ].map(route => (
        <Route key={route.path} path={route.path} element={
          <ProtectedRoute module={route.module}>
            <MainLayout>
              <Suspense fallback={<PageLoader />}>
                {(route as any).component}
              </Suspense>
            </MainLayout>
          </ProtectedRoute>
        } />
      ))}
    </Routes>
  );
};

export const App = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <SidebarProvider>
            <HashRouter>
              <AppContent />
            </HashRouter>
          </SidebarProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};
