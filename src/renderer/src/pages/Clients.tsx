import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Search, Edit3, Trash2, X, Phone, Mail, User } from 'lucide-react';
import type { Client, ClientInput } from '../../../shared/types';

const PAGE_SIZE = 50;

export const Clients: React.FC = () => {
  const { colors } = useTheme();
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<ClientInput>({ name: '', phone: '', email: '', document: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setClients(await window.dajhoAPI.clients.getAll(PAGE_SIZE, (page - 1) * PAGE_SIZE)); }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const filtered = clients.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search) ||
    c.email?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await window.dajhoAPI.clients.update(editing.id, form);
      } else {
        await window.dajhoAPI.clients.create(form);
      }
      setShowForm(false); setEditing(null);
      setForm({ name: '', phone: '', email: '', document: '' });
      load();
    } catch (err) { logger.error(err); }
  };

  const handleEdit = (c: Client) => {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone, email: c.email, document: c.document });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar este cliente?')) return;
    await window.dajhoAPI.clients.delete(id);
    load();
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Clientes</h1>
        <button onClick={() => { setEditing(null); setForm({ name: '', phone: '', email: '', document: '' }); setShowForm(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nuevo Cliente
        </button>
      </div>

      <div style={{ position: 'relative', marginBottom: 16 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente..."
          style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
      </div>

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 440, border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Cliente' : 'Nuevo Cliente'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>

            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Nombre*</label>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>

            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Teléfono</label>
              <input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>

            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Email</label>
              <input type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Documento/RUC</label>
              <input value={form.document || ''} onChange={e => setForm({ ...form, document: e.target.value })}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>

            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              {editing ? 'Guardar Cambios' : 'Crear Cliente'}
            </button>
          </form>
        </div>
      )}

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Nombre', 'Teléfono', 'Email', 'Documento', 'Deuda', 'Compras', ''].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(c => (
              <tr key={c.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <User size={16} color={colors.textMuted} />
                  <span style={{ color: colors.textHeading, fontWeight: 500 }}>{c.name}</span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: colors.textSecondary, fontSize: 13 }}>
                    <Phone size={12} /> {c.phone || '—'}
                  </span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: colors.textSecondary, fontSize: 13 }}>
                    <Mail size={12} /> {c.email || '—'}
                  </span>
                </td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{c.document || '—'}</td>
                <td style={{ padding: '10px 14px', color: c.total_debt > 0 ? colors.danger : colors.textSecondary, fontWeight: c.total_debt > 0 ? 600 : 400, fontSize: 13 }}>
                  ${c.total_debt.toFixed(2)}
                </td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>${c.total_purchases.toFixed(2)}</td>
                <td style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleEdit(c)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={15} /></button>
                    <button onClick={() => handleDelete(c.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: 40, color: colors.textMuted }}>
            <User size={40} style={{ marginBottom: 8, opacity: 0.3 }} />
            <p>{search ? 'No hay clientes con ese criterio' : 'No hay clientes registrados'}</p>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
        <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
          style={{ padding: '6px 14px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, background: page === 1 ? colors.bgTertiary : colors.bgCard, color: page === 1 ? colors.textMuted : colors.textHeading, cursor: page === 1 ? 'not-allowed' : 'pointer', fontSize: 13 }}>
          Anterior
        </button>
        <span style={{ padding: '6px 14px', color: colors.textSecondary, fontSize: 13 }}>Página {page}</span>
        <button onClick={() => setPage(p => p + 1)} disabled={clients.length < PAGE_SIZE}
          style={{ padding: '6px 14px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, background: clients.length < PAGE_SIZE ? colors.bgTertiary : colors.bgCard, color: clients.length < PAGE_SIZE ? colors.textMuted : colors.textHeading, cursor: clients.length < PAGE_SIZE ? 'not-allowed' : 'pointer', fontSize: 13 }}>
          Siguiente
        </button>
      </div>
    </div>
  );
};
