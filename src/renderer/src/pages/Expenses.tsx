import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Search, Edit3, Trash2, X, Wallet, Calendar } from 'lucide-react';
import type { Expense, ExpenseInput } from '../../../shared/types';

const CATEGORIES = ['Alquiler', 'Servicios', 'Sueldos', 'Publicidad', 'Transporte', 'Útiles', 'Mantenimiento', 'Impuestos', 'Otros'];
const PAYMENT_METHODS = ['Efectivo', 'Tarjeta', 'Transferencia', 'Crédito'];

export const Expenses: React.FC = () => {
  const { colors } = useTheme();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseInput>({ date: new Date().toISOString().split('T')[0], category: '', description: '', amount: 0, payment_method: 'Efectivo', notes: '' });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setExpenses(await window.dajhoAPI.expenses.getAll()); }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = expenses.filter(e =>
    e.description.toLowerCase().includes(search.toLowerCase()) ||
    e.category.toLowerCase().includes(search.toLowerCase())
  );

  const totalAmount = filtered.reduce((sum, e) => sum + e.amount, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await window.dajhoAPI.expenses.update(editing.id, form);
      } else {
        await window.dajhoAPI.expenses.create(form);
      }
      setShowForm(false); setEditing(null);
      setForm({ date: new Date().toISOString().split('T')[0], category: '', description: '', amount: 0, payment_method: 'Efectivo', notes: '' });
      load();
    } catch (err) { logger.error(err); }
  };

  const handleEdit = (e: Expense) => {
    setEditing(e);
    setForm({ date: e.date, category: e.category, description: e.description, amount: e.amount, payment_method: e.payment_method, notes: e.notes });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar este gasto?')) return;
    await window.dajhoAPI.expenses.delete(id);
    load();
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Gastos</h1>
        <button onClick={() => { setEditing(null); setForm({ date: new Date().toISOString().split('T')[0], category: '', description: '', amount: 0, payment_method: 'Efectivo', notes: '' }); setShowForm(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nuevo Gasto
        </button>
      </div>

      {/* Summary card */}
      <div style={{ background: colors.bgCard, borderRadius: 12, padding: '16px 20px', marginBottom: 16, border: `1px solid ${colors.danger}`, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Wallet size={24} color={colors.danger} />
        <div>
          <div style={{ color: colors.danger, fontSize: 13 }}>Total mostrado</div>
          <div style={{ color: colors.danger, fontSize: 24, fontWeight: 700 }}>${totalAmount.toFixed(2)}</div>
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: 16 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar gasto..." style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
      </div>

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 480, border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Gasto' : 'Nuevo Gasto'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Fecha*</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Categoría*</label>
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} required style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
                <option value="">Seleccionar...</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Descripción*</label>
              <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Monto*</label>
              <input type="number" step="0.01" value={form.amount || ''} onChange={e => setForm({ ...form, amount: Number(e.target.value) })} required style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Método de Pago</label>
              <select value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
                {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Notas</label>
              <textarea value={form.notes || ''} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none', resize: 'vertical' }} />
            </div>
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, marginTop: 8 }}>
              {editing ? 'Actualizar' : 'Registrar Gasto'}
            </button>
          </form>
        </div>
      )}

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Fecha', 'Categoría', 'Descripción', 'Método', 'Monto', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(e => (
              <tr key={e.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>
                  <Calendar size={12} style={{ marginRight: 4 }} />{e.date}
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>{e.category}</span>
                </td>
                <td style={{ padding: '10px 14px', color: colors.textHeading }}>{e.description}</td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{e.payment_method}</td>
                <td style={{ padding: '10px 14px', color: colors.danger, fontWeight: 700, fontSize: 15 }}>- ${e.amount.toFixed(2)}</td>
                <td style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleEdit(e)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={16} /></button>
                    <button onClick={() => handleDelete(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: colors.textMuted }}>No hay gastos registrados</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
