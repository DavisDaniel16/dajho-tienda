import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { logger } from '../utils/logger';
import type { ThemeColors } from '../context/ThemeContext';
import { Building, Users as UsersIcon, Database, Save, Trash2, Shield, Unlock, RefreshCw } from 'lucide-react';
import type { Business, User, BackupInfo } from '../../../shared/types';

type Tab = 'business' | 'users' | 'backup';

export const Settings: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('business');

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'business', label: 'Negocio', icon: <Building size={16} /> },
    { key: 'users', label: 'Usuarios', icon: <UsersIcon size={16} /> },
    { key: 'backup', label: 'Respaldos', icon: <Database size={16} /> },
  ];

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading, marginBottom: 20 }}>Configuración</h1>

      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: `1px solid ${colors.border}`, paddingBottom: 0 }}>
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            background: tab === t.key ? colors.buttonPrimary : 'transparent',
            color: tab === t.key ? '#fff' : colors.textSecondary, border: 'none', borderRadius: '8px 8px 0 0',
          }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'business' && <BusinessSettings colors={colors} />}
      {tab === 'users' && <UserSettings colors={colors} />}
      {tab === 'backup' && <BackupSettings colors={colors} />}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
// BUSINESS SETTINGS
// ═══════════════════════════════════════════════════════════

const BusinessSettings: React.FC<{ colors: ThemeColors }> = ({ colors }) => {
  const [business, setBusiness] = useState<Business>({ id: 0, name: '', owner: '', phone: '', email: '', address: '', city: '', ruc: '' });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    window.dajhoAPI.business.getFirst().then(b => { if (b) setBusiness(b); });
  }, []);

  const handleSave = async () => {
    setSaving(true); setMsg('');
    try {
      await window.dajhoAPI.business.update(business);
      setMsg('Datos guardados correctamente');
    } catch { setMsg('Error al guardar'); }
    finally { setSaving(false); }
  };

  const fields = [
    { key: 'name', label: 'Nombre del Negocio*' }, { key: 'owner', label: 'Propietario' },
    { key: 'ruc', label: 'RUC' }, { key: 'phone', label: 'Teléfono' },
    { key: 'email', label: 'Email' }, { key: 'city', label: 'Ciudad' },
    { key: 'address', label: 'Dirección' },
  ];

  return (
    <div style={{ background: colors.bgCard, borderRadius: 12, padding: 24, border: `1px solid ${colors.border}`, maxWidth: 560 }}>
      <h3 style={{ color: colors.textHeading, fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Información del Negocio</h3>
      {fields.map(f => (
        <div key={f.key} style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>{f.label}</label>
          <input type="text" value={(business as any)[f.key] || ''} onChange={e => setBusiness({ ...business, [f.key]: e.target.value })}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
        </div>
      ))}
      <button onClick={handleSave} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, marginTop: 8 }}>
        <Save size={16} /> {saving ? 'Guardando...' : 'Guardar'}
      </button>
      {msg && <div style={{ marginTop: 8, color: msg.includes('Error') ? colors.danger : colors.accent, fontSize: 13 }}>{msg}</div>}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
// USER SETTINGS
// ═══════════════════════════════════════════════════════════

const UserSettings: React.FC<{ colors: ThemeColors }> = ({ colors }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [lockedUsers, setLockedUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setUsers(await window.dajhoAPI.users.getAll());
      setLockedUsers(await window.dajhoAPI.users.getLocked());
    } catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar este usuario?')) return;
    const result = await window.dajhoAPI.users.delete(id);
    if (!result.success) { alert(result.error); return; }
    load();
  };

  const handleUnlock = async (userId: number) => {
    await window.dajhoAPI.users.unlock(userId);
    load();
  };

  if (loading) return <div style={{ color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ color: colors.textHeading, fontSize: 16, fontWeight: 600 }}>Usuarios del Sistema</h3>
        <p style={{ color: colors.textMuted, fontSize: 13, marginTop: 4 }}>Crea nuevos empleados desde el módulo <strong>Empleados</strong> — allí se genera automáticamente su usuario y contraseña.</p>
      </div>

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Nombre', 'Usuario', 'Email', 'Rol', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 500 }}>{u.name}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{u.username}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{u.email}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: u.role === 'owner' ? '#fef3c7' : '#dcfce7', color: u.role === 'owner' ? '#92400e' : '#16a34a', padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600 }}>
                    {u.role === 'owner' ? 'Propietario' : 'Empleado'}
                  </span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <button onClick={() => handleDelete(u.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Locked users */}
      {lockedUsers.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <h4 style={{ color: colors.textHeading, fontSize: 14, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Shield size={16} color={colors.warning} /> Usuarios Bloqueados
          </h4>
          <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: colors.bgTertiary }}>
                  {['Nombre', 'Usuario', 'Intentos', 'Bloqueado hasta', 'Acciones'].map(h => (
                    <th key={h} style={{ padding: '8px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lockedUsers.map((u: any) => (
                  <tr key={u.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                    <td style={{ padding: '8px 14px', color: colors.textHeading }}>{u.name}</td>
                    <td style={{ padding: '8px 14px', color: colors.textPrimary }}>{u.username}</td>
                    <td style={{ padding: '8px 14px', color: colors.danger }}>{u.login_attempts}/5</td>
                    <td style={{ padding: '8px 14px', color: colors.textSecondary, fontSize: 13 }}>{new Date(u.locked_until).toLocaleString()}</td>
                    <td style={{ padding: '8px 14px' }}>
                      <button onClick={() => handleUnlock(u.id)} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', color: colors.warning, cursor: 'pointer', fontSize: 13 }}>
                        <Unlock size={14} /> Desbloquear
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
// BACKUP SETTINGS
// ═══════════════════════════════════════════════════════════

const BackupSettings: React.FC<{ colors: ThemeColors }> = ({ colors }) => {
  const [info, setInfo] = useState<BackupInfo | null>(null);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setInfo(await window.dajhoAPI.backup.info());
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleManual = async () => {
    setMsg('');
    const result = await window.dajhoAPI.backup.manual();
    if (result.success) { setMsg('Backup creado exitosamente'); load(); }
    else setMsg('Error: ' + result.error);
  };

  const handleRestore = async () => {
    if (!confirm('¿Restaurar backup? Se perderán los datos actuales. La app se reiniciará.')) return;
    const result = await window.dajhoAPI.backup.restore();
    setMsg(result.message || result.error || '');
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div style={{ background: colors.bgCard, borderRadius: 12, padding: 24, border: `1px solid ${colors.border}`, maxWidth: 480 }}>
      <h3 style={{ color: colors.textHeading, fontSize: 16, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Database size={18} /> Respaldo de Base de Datos
      </h3>

      {info && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ padding: '12px 16px', background: colors.bgTertiary, borderRadius: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: colors.textSecondary, fontSize: 13 }}>Base de datos</span>
              <span style={{ color: colors.textHeading, fontWeight: 600, fontSize: 13 }}>{formatSize(info.mainDbSize)}</span>
            </div>
            {info.dbPath && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: colors.textSecondary, fontSize: 13 }}>Ubicación</span>
                <span style={{ color: colors.textMuted, fontSize: 11, wordBreak: 'break-all', textAlign: 'right', maxWidth: '60%' }}>{info.dbPath}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: colors.textSecondary, fontSize: 13 }}>Backup</span>
              <span style={{ color: info.exists ? colors.accent : colors.textMuted, fontWeight: 600, fontSize: 13 }}>
                {info.exists ? formatSize(info.size) : 'No existe'}
              </span>
            </div>
            {info.exists && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: colors.textSecondary, fontSize: 13 }}>Último backup</span>
                <span style={{ color: colors.textHeading, fontSize: 13 }}>{info.modified}</span>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 12 }}>
        <button onClick={handleManual} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
          <Database size={16} /> Crear Backup
        </button>
        <button onClick={handleRestore} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', background: colors.warning, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
          <RefreshCw size={16} /> Restaurar
        </button>
      </div>

      {msg && <div style={{ marginTop: 12, color: msg.includes('Error') ? colors.danger : colors.accent, fontSize: 13 }}>{msg}</div>}
    </div>
  );
};
