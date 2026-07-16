import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { logger } from '../utils/logger';
import type { Session } from '../../../shared/types';

interface AuthContextType {
  user: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string; blocked?: boolean; message?: string }>;
  logout: () => Promise<void>;
  hasPermission: (module: string) => boolean;
  inactivityWarning: boolean;
  resetInactivityTimer: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

const DEFAULT_TIMEOUT = 30; // minutos

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [inactivityWarning, setInactivityWarning] = useState(false);
  const [timeoutMinutes, setTimeoutMinutes] = useState(DEFAULT_TIMEOUT);
  const inactivityRef = useRef<ReturnType<typeof setTimeout>>();
  const warningRef = useRef<ReturnType<typeof setTimeout>>();

  // Leer timeout desde settings
  useEffect(() => {
    if (user) {
      window.dajhoAPI.settings.get('inactivity_timeout').then(val => {
        const mins = val ? parseInt(val, 10) : DEFAULT_TIMEOUT;
        setTimeoutMinutes(mins > 0 ? mins : DEFAULT_TIMEOUT);
      }).catch(() => {});
    }
  }, [user]);

  const timeoutsRef = useRef({ warningMs: 0, timeoutMs: 30 * 60 * 1000 });
  timeoutsRef.current = {
    warningMs: Math.max((timeoutMinutes - 2), 0) * 60 * 1000,
    timeoutMs: timeoutMinutes * 60 * 1000,
  };

  const resetInactivityTimer = useCallback(() => {
    if (inactivityRef.current) clearTimeout(inactivityRef.current);
    if (warningRef.current) clearTimeout(warningRef.current);
    setInactivityWarning(false);

    if (user) {
      const { warningMs, timeoutMs } = timeoutsRef.current;
      warningRef.current = setTimeout(() => setInactivityWarning(true), warningMs);
      inactivityRef.current = setTimeout(async () => {
        await window.dajhoAPI.session.logout();
        setUser(null);
      }, timeoutMs);
    }
  }, [user]);

  useEffect(() => {
    const init = async () => {
      try {
        const session = await window.dajhoAPI.session.get();
        if (session) setUser(session);
      } catch (err) {
        logger.error('Error al obtener sesión:', err);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    resetInactivityTimer();
    const events = ['mousedown', 'keydown', 'mousemove', 'scroll', 'click'];
    for (const event of events) {
      window.addEventListener(event, resetInactivityTimer);
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, resetInactivityTimer);
      }
      if (inactivityRef.current) clearTimeout(inactivityRef.current);
      if (warningRef.current) clearTimeout(warningRef.current);
    };
  }, [resetInactivityTimer]);

  const login = async (username: string, password: string) => {
    try {
      const result = await window.dajhoAPI.users.login(username, password);
      if (!result) return { success: false, error: 'Usuario o contraseña incorrectos' };
      if ('blocked' in result && result.blocked) {
        return { success: false, blocked: true, message: result.message || 'Cuenta bloqueada' };
      }
      await window.dajhoAPI.session.login({
        id: result.id, name: result.name, username: result.username,
        email: result.email, role: result.role,
      });
      setUser({ id: result.id, name: result.name, username: result.username, email: result.email, role: result.role });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error de conexión' };
    }
  };

  const logout = async () => {
    await window.dajhoAPI.session.logout();
    setUser(null);
  };

  const hasPermission = (module: string): boolean => {
    if (!user) return false;
    if (user.role === 'owner') return true;
    // Empleado: solo Dashboard, Vender y Recibos
    const allowedModules = ['dashboard', 'vender', 'recibos', 'historial'];
    return allowedModules.includes(module);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, logout, hasPermission, inactivityWarning, resetInactivityTimer }}>
      {children}
    </AuthContext.Provider>
  );
};
