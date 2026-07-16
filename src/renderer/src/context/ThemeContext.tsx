import React, { createContext, useContext, useState, useMemo } from 'react';

export interface ThemeColors {
  bgPrimary: string;
  bgSecondary: string;
  bgCard: string;
  bgHover: string;
  bgTertiary: string;
  bgInput: string;
  textHeading: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnPrimary: string;
  border: string;
  borderLight: string;
  borderInput: string;
  buttonPrimary: string;
  buttonPrimaryHover: string;
  buttonSecondary: string;
  buttonSecondaryBorder: string;
  accent: string;
  danger: string;
  success: string;
  warning: string;
  sidebarBg: string;
  sidebarText: string;
  sidebarHover: string;
  sidebarActive: string;
  sidebarActiveBg: string;
}

interface ThemeContextType {
  colors: ThemeColors;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({} as ThemeContextType);
export const useTheme = () => useContext(ThemeContext);

const lightColors: ThemeColors = {
  bgPrimary: '#f5f7fa',
  bgSecondary: '#ffffff',
  bgCard: '#ffffff',
  bgHover: '#f0f2f5',
  bgTertiary: '#e8ecf1',
  bgInput: '#ffffff',
  textHeading: '#1a1a2e',
  textPrimary: '#333333',
  textSecondary: '#666666',
  textMuted: '#999999',
  textOnPrimary: '#ffffff',
  border: '#e0e0e0',
  borderLight: '#f0f0f0',
  borderInput: '#d1d5db',
  buttonPrimary: '#2563eb',
  buttonPrimaryHover: '#1d4ed8',
  buttonSecondary: '#f0f2f5',
  buttonSecondaryBorder: '#d1d5db',
  accent: '#059669',
  danger: '#ef4444',
  success: '#22c55e',
  warning: '#f59e0b',
  sidebarBg: '#1a1a2e',
  sidebarText: '#a0a0b8',
  sidebarHover: '#2a2a4e',
  sidebarActive: '#ffffff',
  sidebarActiveBg: '#2563eb',
};

const darkColors: ThemeColors = {
  bgPrimary: '#0f0f23',
  bgSecondary: '#1a1a2e',
  bgCard: '#1e1e36',
  bgHover: '#2a2a44',
  bgTertiary: '#252540',
  bgInput: '#1e1e36',
  textHeading: '#e0e0f0',
  textPrimary: '#cccccc',
  textSecondary: '#9999aa',
  textMuted: '#666680',
  textOnPrimary: '#ffffff',
  border: '#333355',
  borderLight: '#2a2a44',
  borderInput: '#444466',
  buttonPrimary: '#3b82f6',
  buttonPrimaryHover: '#2563eb',
  buttonSecondary: '#2a2a44',
  buttonSecondaryBorder: '#444466',
  accent: '#10b981',
  danger: '#ef4444',
  success: '#22c55e',
  warning: '#f59e0b',
  sidebarBg: '#0a0a1a',
  sidebarText: '#808098',
  sidebarHover: '#1a1a30',
  sidebarActive: '#ffffff',
  sidebarActiveBg: '#3b82f6',
};

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const colors = useMemo(() => theme === 'light' ? lightColors : darkColors, [theme]);

  const toggleTheme = () => setTheme(t => t === 'light' ? 'dark' : 'light');

  return (
    <ThemeContext.Provider value={{ colors, theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
