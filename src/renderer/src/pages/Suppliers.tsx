import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Search, Edit3, Trash2, X, Phone, MapPin } from 'lucide-react';
import type { Supplier, SupplierInput } from '../../../shared/types';

export const Suppliers: React.FC = () => {
  const { colors } = useTheme();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<SupplierInput>({ name: '', phone: '', contact_person: '', city: '', address: '', products_type: '', notes: '' });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setSuppliers(await window.dajhoAPI.suppliers.getAll()); }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.contact_person?.toLowerCase().includes(search.toLowerCase()) ||
    s.city?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await window.dajhoAPI.suppliers.update(editing.id, form);
      } else {
        await window.dajhoAPI.suppliers.create(form);
      }
      setShowForm(false); setEditing(null);
      setForm({ name: '', phone: '', contact_person: '', city: '', address: '', products_type: '', notes: '' });
      load();
    } catch (err) { logger.error(err); }
  };

  const handleEdit = (s: Supplier) => {
    setEditing(s);
    setForm({ name: s.name, phone: s.phone, contact_person: s.contact_person, city: s.city, address: s.address, products_type: s.products_type, notes: s.notes });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar este proveedor?')) return;
    await window.dajhoAPI.suppliers.delete(id);
    load();
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Proveedores</h1>
        <button onClick={() => { setEditing(null); setForm({ name: '', phone: '', contact_person: '', city: '', address: '', products_type: '', notes: '' }); setShowForm(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nuevo Proveedor
        </button>
      </div>

      <div style={{ position: 'relative', marginBottom: 16 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar proveedor..." style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
      </div>

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 500, border: `1px solid ${colors.border}`, maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Proveedor' : 'Nuevo Proveedor'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            {[
              { key: 'name', label: 'Nombre*', type: 'text' },
              { key: 'contact_person', label: 'Persona de Contacto', type: 'text' },
              { key: 'phone', label: 'Teléfono', type: 'text' },
              { key: 'city', label: 'Ciudad', type: 'text' },
              { key: 'address', label: 'Dirección', type: 'text' },
              { key: 'products_type', label: 'Tipo de Productos', type: 'text' },
              { key: 'notes', label: 'Notas', type: 'text' },
            ].map(f => (
              <div key={f.key} style={{ marginBottom: 10 }}>
                <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>{f.label}</label>
                <input type={f.type} value={(form as any)[f.key] || ''} onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                  required={f.key === 'name'}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
              </div>
            ))}
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, marginTop: 8 }}>
              {editing ? 'Actualizar' : 'Crear Proveedor'}
            </button>
          </form>
        </div>
      )}

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Nombre', 'Contacto', 'Teléfono', 'Ciudad', 'Tipo Productos', 'Compras', 'Pendiente', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(s => (
              <tr key={s.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 500 }}>{s.name}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{s.contact_person || '-'}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}><Phone size={12} style={{ marginRight: 4 }} />{s.phone || '-'}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}><MapPin size={12} style={{ marginRight: 4 }} />{s.city || '-'}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{s.products_type || '-'}</td>
                <td style={{ padding: '10px 14px', color: colors.accent, fontWeight: 600 }}>${(s.total_purchases || 0).toFixed(2)}</td>
                <td style={{ padding: '10px 14px', color: colors.danger, fontWeight: 600 }}>${(s.total_pending || 0).toFixed(2)}</td>
                <td style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleEdit(s)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={16} /></button>
                    <button onClick={() => handleDelete(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ padding: 24, textAlign: 'center', color: colors.textMuted }}>No hay proveedores</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
