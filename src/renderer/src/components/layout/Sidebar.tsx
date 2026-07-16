import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useSidebar } from '../../context/SidebarContext';
import {
  LayoutDashboard, ShoppingCart, Package, Users, Truck, UserCircle, Wallet,
  FileText, BarChart3, BookOpen, Receipt, Settings, HelpCircle, LogOut,
  ChevronLeft, ChevronRight, Menu, Calculator, TrendingUp, Contact
} from 'lucide-react';

interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  module?: string;
}

export const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const { colors } = useTheme();
  const { collapsed, toggle } = useSidebar();

  const mainMenu: MenuItem[] = [
    { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, module: 'dashboard' },
    { path: '/vender', label: 'Vender', icon: <ShoppingCart size={20} />, module: 'vender' },
    { path: '/inventario', label: 'Inventario', icon: <Package size={20} />, module: 'inventario' },

    { path: '/clientes', label: 'Clientes', icon: <Contact size={20} />, module: 'clientes' },
    { path: '/proveedores', label: 'Proveedores', icon: <Truck size={20} />, module: 'proveedores' },
    { path: '/empleados', label: 'Empleados', icon: <UserCircle size={20} />, module: 'empleados' },
    { path: '/gastos', label: 'Gastos', icon: <Wallet size={20} />, module: 'gastos' },
    { path: '/balance', label: 'Balance', icon: <BarChart3 size={20} />, module: 'balance' },
    { path: '/contabilidad', label: 'Contabilidad', icon: <Calculator size={20} />, module: 'contabilidad' },
    { path: '/categorias', label: 'Categorías', icon: <BookOpen size={20} />, module: 'categorias' },
    { path: '/historial', label: 'Historial', icon: <Receipt size={20} />, module: 'recibos' },
    { path: '/estadisticas', label: 'Estadísticas', icon: <TrendingUp size={20} />, module: 'estadisticas' },
  ];

  const bottomMenu: MenuItem[] = [
    { path: '/configuracion', label: 'Configuración', icon: <Settings size={20} />, module: 'configuracion' },
    { path: '/ayuda', label: 'Ayuda', icon: <HelpCircle size={20} /> },
  ];

  const handleNavigation = (path: string) => {
    navigate(path);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div style={{
      width: collapsed ? 60 : 240,
      height: '100vh',
      backgroundColor: colors.sidebarBg,
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      left: 0,
      top: 0,
      zIndex: 100,
      transition: 'width 0.2s ease',
      overflow: 'hidden',
    }}>
      {/* Logo */}
      <div style={{
        height: 56,
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'space-between',
        padding: collapsed ? '0' : '0 16px',
        borderBottom: `1px solid ${colors.sidebarHover}`,
      }}>
        {!collapsed && (
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 18, letterSpacing: 1 }}>DAJHO</span>
        )}
        <button onClick={toggle} style={{
          background: 'none', border: 'none', color: colors.sidebarText, cursor: 'pointer',
          padding: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* Main Menu */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {mainMenu.map(item => {
          if (item.module && !hasPermission(item.module)) return null;
          const active = isActive(item.path);
          return (
            <button key={item.path} onClick={() => handleNavigation(item.path)} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 12,
              padding: collapsed ? '10px 0' : '10px 16px',
              background: active ? colors.sidebarActiveBg : 'transparent',
              color: active ? colors.sidebarActive : colors.sidebarText,
              border: 'none', cursor: 'pointer', fontSize: 14,
              justifyContent: collapsed ? 'center' : 'flex-start',
              transition: 'all 0.15s',
            }}>
              {item.icon}
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </div>

      {/* Bottom Menu */}
      <div style={{ borderTop: `1px solid ${colors.sidebarHover}`, padding: '8px 0' }}>
        {bottomMenu.map(item => {
          if (item.module && !hasPermission(item.module)) return null;
          const active = isActive(item.path);
          return (
            <button key={item.path} onClick={() => handleNavigation(item.path)} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 12,
              padding: collapsed ? '10px 0' : '10px 16px',
              background: active ? colors.sidebarActiveBg : 'transparent',
              color: active ? colors.sidebarActive : colors.sidebarText,
              border: 'none', cursor: 'pointer', fontSize: 14,
              justifyContent: collapsed ? 'center' : 'flex-start',
            }}>
              {item.icon}
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
        <button onClick={handleLogout} style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 12,
          padding: collapsed ? '10px 0' : '10px 16px',
          color: colors.danger, border: 'none', cursor: 'pointer', fontSize: 14,
          background: 'transparent', justifyContent: collapsed ? 'center' : 'flex-start',
        }}>
          <LogOut size={20} />
          {!collapsed && <span>Cerrar Sesión</span>}
        </button>
      </div>
    </div>
  );
};
