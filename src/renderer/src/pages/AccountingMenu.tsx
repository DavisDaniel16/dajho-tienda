import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, TrendingUp, TrendingDown, DollarSign, Eye, X, Calculator } from 'lucide-react';
import type { AccountingEntry, AccountingEntryDetail } from '../../../shared/types';

export const AccountingMenu: React.FC = () => {
  const { colors } = useTheme();
  const [entries, setEntries] = useState<AccountingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [viewEntry, setViewEntry] = useState<AccountingEntry | null>(null);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ income: 0, expenses: 0, balance: 0 });

  const [form, setForm] = useState({ date: new Date().toISOString().split('T')[0], description: '', amount: '' });

  const loadData = useCallback(async () => {
    try {
      const [entriesRes, incomeRes] = await Promise.all([
        window.dajhoAPI.accounting.entries.getAll(50, 0),
        window.dajhoAPI.accounting.reports.incomeStatement(),
      ]);
      setEntries(entriesRes.entries);
      setStats({
        income: incomeRes.totalIncome,
        expenses: incomeRes.totalExpenses,
        balance: incomeRes.netIncome,
      });
    } catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amount = parseFloat(form.amount);
    if (!form.date || !form.description || !amount || amount <= 0) {
      setError('Completa todos los campos');
      return;
    }

    try {
      const accounts = await window.dajhoAPI.accounting.accounts.getAll();
      const accountMap = new Map(accounts.accounts.map(a => [a.code, a.id]));
      const cajaId = accountMap.get('1.1.01') || 1;
      const ventasId = accountMap.get('4.1.01') || accountMap.get('4') || 2;

      await window.dajhoAPI.accounting.entries.create({
        date: form.date,
        description: form.description,
        details: [
          { account_id: cajaId, debit: amount, credit: 0, description: form.description },
          { account_id: ventasId, credit: amount, debit: 0, description: form.description },
        ],
      });
      setShowForm(false);
      setForm({ date: new Date().toISOString().split('T')[0], description: '', amount: '' });
      loadData();
    } catch (err: any) {
      setError(err.message || 'Error al crear asiento');
    }
  };

  const viewDetail = async (id: number) => {
    const entry = await window.dajhoAPI.accounting.entries.getById(id);
    setViewEntry(entry);
  };

  const deleteEntry = async (id: number) => {
    if (!confirm('¿Anular este asiento?')) return;
    await window.dajhoAPI.accounting.entries.delete(id);
    loadData();
    setViewEntry(null);
  };

  const fmt = (n: number) => `$${(n || 0).toFixed(2)}`;

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading, margin: 0 }}>Contabilidad</h1>
        <button onClick={() => { setShowForm(true); setError(''); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nuevo Asiento
        </button>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Ingresos', value: stats.income, icon: <TrendingUp size={22} />, color: '#059669', bg: '#d1fae5' },
          { label: 'Gastos', value: stats.expenses, icon: <TrendingDown size={22} />, color: '#dc2626', bg: '#fee2e2' },
          { label: 'Balance Neto', value: stats.balance, icon: <DollarSign size={22} />, color: '#7c3aed', bg: '#ede9fe' },
        ].map(s => (
          <div key={s.label} style={{
            background: colors.bgCard, borderRadius: 12, padding: 20,
            border: `1px solid ${colors.border}`, display: 'flex', alignItems: 'center', gap: 16,
          }}>
            <div style={{ background: s.bg, borderRadius: 12, width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.color }}>
              {s.icon}
            </div>
            <div>
              <div style={{ color: colors.textMuted, fontSize: 13, fontWeight: 500 }}>{s.label}</div>
              <div style={{ color: colors.textHeading, fontSize: 22, fontWeight: 700, marginTop: 2 }}>{fmt(s.value)}</div>
            </div>
          </div>
        ))}
      </div>

      {/* New Entry Form Modal */}
      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 480, border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>Nuevo Asiento</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>

            {error && <div style={{ padding: '8px 12px', background: '#fef2f2', borderRadius: 8, marginBottom: 12, color: '#dc2626', fontSize: 13 }}>{error}</div>}

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Fecha*</label>
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Descripción*</label>
              <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required placeholder="Ej: Venta del día"
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Monto*</label>
              <input type="number" step="0.01" min="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required placeholder="0.00"
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              Registrar Asiento
            </button>
          </form>
        </div>
      )}

      {/* Entries List */}
      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: `1px solid ${colors.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ color: colors.textHeading, fontSize: 15, fontWeight: 600, margin: 0 }}>Asientos Recientes</h3>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['# Asiento', 'Fecha', 'Descripción', 'Debe', 'Haber', 'Estado', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.slice(0, 20).map(e => (
              <tr key={e.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 600, fontFamily: 'monospace', fontSize: 13 }}>{e.number}</td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{e.date}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{e.description}</td>
                <td style={{ padding: '10px 14px', color: colors.accent, fontWeight: 600 }}>{fmt(e.total_debit)}</td>
                <td style={{ padding: '10px 14px', color: colors.danger, fontWeight: 600 }}>{fmt(e.total_credit)}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: e.status === 'active' ? '#dcfce7' : '#fef2f2', color: e.status === 'active' ? '#16a34a' : '#dc2626', padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600 }}>
                    {e.status === 'active' ? 'Activo' : 'Anulado'}
                  </span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <button onClick={() => viewDetail(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary, padding: 4 }} title="Ver detalle">
                    <Eye size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>
                <Calculator size={40} style={{ marginBottom: 8, opacity: 0.3 }} /><br />
                No hay asientos contables. Crea el primero.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* View Entry Modal */}
      {viewEntry && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 600, maxHeight: '90vh', overflow: 'auto', border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>Asiento #{viewEntry.number}</h3>
                <span style={{ color: colors.textSecondary, fontSize: 13 }}>{viewEntry.date} — {viewEntry.period_name}</span>
              </div>
              <button onClick={() => setViewEntry(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 16, color: colors.textPrimary, fontSize: 14 }}>{viewEntry.description}</div>
            <div style={{ background: viewEntry.status === 'active' ? '#dcfce7' : '#fef2f2', color: viewEntry.status === 'active' ? '#16a34a' : '#dc2626', padding: '4px 12px', borderRadius: 6, fontSize: 12, display: 'inline-block', marginBottom: 16, fontWeight: 600 }}>
              {viewEntry.status === 'active' ? 'ACTIVO' : 'ANULADO'}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${colors.border}` }}>
                  <th style={{ padding: '8px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>Cuenta</th>
                  <th style={{ padding: '8px', textAlign: 'right', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>Debe</th>
                  <th style={{ padding: '8px', textAlign: 'right', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>Haber</th>
                </tr>
              </thead>
              <tbody>
                {(viewEntry.details || []).map((d: AccountingEntryDetail) => (
                  <tr key={d.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                    <td style={{ padding: '8px', color: colors.textHeading, fontWeight: 500, fontFamily: 'monospace', fontSize: 13 }}>{d.account_code} — {d.account_name}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: colors.accent, fontWeight: 600 }}>{d.debit > 0 ? fmt(d.debit) : '-'}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: colors.danger, fontWeight: 600 }}>{d.credit > 0 ? fmt(d.credit) : '-'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td style={{ padding: '8px', color: colors.textHeading }}>TOTALES</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: colors.accent }}>{fmt(viewEntry.total_debit)}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: colors.danger }}>{fmt(viewEntry.total_credit)}</td>
                </tr>
              </tfoot>
            </table>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button onClick={() => setViewEntry(null)} style={{ padding: '8px 16px', background: colors.buttonSecondary, color: colors.textHeading, border: `1px solid ${colors.buttonSecondaryBorder}`, borderRadius: 6, cursor: 'pointer' }}>Cerrar</button>
              {viewEntry.status === 'active' && (
                <button onClick={() => deleteEntry(viewEntry.id)} style={{ padding: '8px 16px', background: colors.danger, color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Anular Asiento</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
