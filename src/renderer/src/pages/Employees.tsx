import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Search, Edit3, Trash2, X, Phone, Mail, DollarSign, Key, User } from 'lucide-react';
import type { Employee, EmployeeInput } from '../../../shared/types';

export const Employees: React.FC = () => {
  const { colors } = useTheme();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState<EmployeeInput & { username?: string; password?: string }>({ name: '', phone: '', email: '', role: 'employee', salary: 0, notes: '', username: '', password: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setEmployees(await window.dajhoAPI.employees.getAll()); }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = employees.filter(e =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.phone?.includes(search)
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await window.dajhoAPI.employees.update(editing.id, form);
      } else {
        // Crear empleado
        await window.dajhoAPI.employees.create({ name: form.name, phone: form.phone, email: form.email, role: 'employee', salary: form.salary, notes: form.notes });
        // Crear usuario para el empleado
        const username = form.username || form.name.toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9.]/g, '');
        const password = form.password || 'empleado123';
        const userResult = await window.dajhoAPI.users.create({
          name: form.name,
          username,
          email: form.email || `${username}@dajho.com`,
          password,
          role: 'employee',
        });
        if (!userResult.success) {
          setError('Error al crear usuario. Verifica que el username no esté duplicado.');
          return;
        }
      }
      setShowForm(false); setEditing(null);
      setForm({ name: '', phone: '', email: '', role: 'employee', salary: 0, notes: '', username: '', password: '' });
      load();
    } catch (err: any) { setError(err.message || 'Error al guardar'); }
  };

  const handleEdit = (e: Employee) => {
    setEditing(e);
    setForm({ name: e.name, phone: e.phone, email: e.email, role: 'employee', salary: e.salary, notes: e.notes });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar este empleado?')) return;
    await window.dajhoAPI.employees.delete(id);
    load();
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Empleados</h1>
        <button onClick={() => { setEditing(null); setError(''); setForm({ name: '', phone: '', email: '', role: 'employee', salary: 0, notes: '', username: '', password: '' }); setShowForm(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nuevo Empleado
        </button>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', background: '#fef2f2', color: colors.danger, borderRadius: 8, marginBottom: 16, fontSize: 13 }}>
          {error}
        </div>
      )}

      <div style={{ position: 'relative', marginBottom: 16 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar empleado..." style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
      </div>

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 480, border: `1px solid ${colors.border}`, maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Empleado' : 'Nuevo Empleado'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Nombre*</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Teléfono</label>
              <input type="text" value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Email</label>
              <input type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            {/* Rol fijo: solo Empleado */}
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Rol</label>
              <div style={{ padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgTertiary, color: colors.textSecondary }}>
                Empleado (acceso limitado)
              </div>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Salario</label>
              <input type="number" value={form.salary || 0} onChange={e => setForm({ ...form, salary: Number(e.target.value) })} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            {/* Credenciales: solo al crear */}
            {!editing && (
              <>
                <div style={{ marginTop: 16, marginBottom: 12, borderTop: `1px solid ${colors.border}`, paddingTop: 12 }}>
                  <span style={{ color: colors.textSecondary, fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Key size={14} /> Credenciales de acceso
                  </span>
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}><User size={14} style={{ marginRight: 4 }} /> Usuario</label>
                  <input type="text" value={form.username || ''} onChange={e => setForm({ ...form, username: e.target.value })}
                    placeholder={form.name ? form.name.toLowerCase().replace(/\s+/g, '.') : 'nombre.apellido'}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}><Key size={14} style={{ marginRight: 4 }} /> Contraseña</label>
                  <input type="password" value={form.password || ''} onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder="Default: empleado123"
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
                </div>
              </>
            )}
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Notas</label>
              <textarea value={form.notes || ''} onChange={e => setForm({ ...form, notes: e.target.value })} rows={3} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none', resize: 'vertical' }} />
            </div>
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, marginTop: 8 }}>
              {editing ? 'Actualizar' : 'Crear Empleado'}
            </button>
          </form>
        </div>
      )}

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Nombre', 'Teléfono', 'Email', 'Rol', 'Estado', 'Salario', 'Ventas', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(e => (
              <tr key={e.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 500 }}>{e.name}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{e.phone || '-'}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{e.email || '-'}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '2px 8px', borderRadius: 4, fontSize: 12, textTransform: 'capitalize' }}>{e.role}</span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: e.status === 'active' ? '#dcfce7' : '#fef2f2', color: e.status === 'active' ? '#16a34a' : '#dc2626', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>
                    {e.status === 'active' ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>${(e.salary || 0).toFixed(2)}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{e.sales_count || 0}</td>
                <td style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleEdit(e)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={16} /></button>
                    <button onClick={() => handleDelete(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ padding: 24, textAlign: 'center', color: colors.textMuted }}>No hay empleados</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
