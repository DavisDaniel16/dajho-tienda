import React, { createContext, useContext, useState } from 'react';

interface SidebarContextType {
  collapsed: boolean;
  toggle: () => void;
  sidebarWidth: number;
}

const SidebarContext = createContext<SidebarContextType>({} as SidebarContextType);
export const useSidebar = () => useContext(SidebarContext);

export const SidebarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const toggle = () => setCollapsed(c => !c);
  const sidebarWidth = collapsed ? 60 : 240;

  return (
    <SidebarContext.Provider value={{ collapsed, toggle, sidebarWidth }}>
      {children}
    </SidebarContext.Provider>
  );
};
