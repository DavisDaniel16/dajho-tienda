import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Bell, User } from 'lucide-react';
import type { Session } from '../../../../shared/types';

interface TopBarProps {
  user: Session | null;
}

export const TopBar: React.FC<TopBarProps> = ({ user }) => {
  const { colors } = useTheme();

  return (
    <div style={{
      height: 56,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
      borderBottom: `1px solid ${colors.border}`,
      backgroundColor: colors.bgSecondary,
    }}>
      <div />
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button style={{ background: 'none', border: 'none', color: colors.textSecondary, cursor: 'pointer' }}>
          <Bell size={20} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 32, height: 32, borderRadius: '50%',
            backgroundColor: colors.buttonPrimary, color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 600,
          }}>
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <div style={{ color: colors.textHeading, fontSize: 13, fontWeight: 600 }}>{user?.name || 'Usuario'}</div>
            <div style={{ color: colors.textMuted, fontSize: 11, textTransform: 'capitalize' }}>{user?.role || ''}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
