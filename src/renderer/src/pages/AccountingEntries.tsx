import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Search, Eye, X, CheckCircle, AlertCircle, Calculator, ArrowLeft } from 'lucide-react';
import type { AccountingAccount, AccountingEntry, AccountingEntryDetail } from '../../../shared/types';

interface Line { account_id: number; debit: number; credit: number; description: string; }

export const AccountingEntries: React.FC = () => {
  const { colors } = useTheme();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<AccountingEntry[]>([]);
  const [accounts, setAccounts] = useState<AccountingAccount[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [periodFilter, setPeriodFilter] = useState<number | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);
  const [viewEntry, setViewEntry] = useState<AccountingEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ date: new Date().toISOString().split('T')[0], description: '', period_id: undefined as number | undefined });
  const [lines, setLines] = useState<Line[]>([{ account_id: 0, debit: 0, credit: 0, description: '' }]);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [totalEntries, setTotalEntries] = useState(0);
  const PAGE_SIZE = 20;

  const load = useCallback(async () => {
    try {
      const [data, accts, per] = await Promise.all([
        window.dajhoAPI.accounting.entries.getAll(PAGE_SIZE, page * PAGE_SIZE, periodFilter),
        window.dajhoAPI.accounting.accounts.getAll(),
        window.dajhoAPI.accounting.periods.getAll(),
      ]);
      setEntries(data.entries);
      setTotalEntries(data.total);
      setAccounts(accts.accounts);
      setPeriods(per);
    } catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, [page, periodFilter]);

  useEffect(() => { load(); }, [load]);

  const accountOptions = useMemo(() =>
    accounts.filter(a => a.level >= 2).map(a => ({ id: a.id, code: a.code, name: a.name, label: `${a.code} - ${a.name}` })),
    [accounts]
  );

  const { totalDebit, totalCredit } = useMemo(() => {
    const d = Math.round(lines.reduce((s, l) => s + (l.debit || 0), 0) * 100) / 100;
    const c = Math.round(lines.reduce((s, l) => s + (l.credit || 0), 0) * 100) / 100;
    return { totalDebit: d, totalCredit: c };
  }, [lines]);

  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  const addLine = () => setLines([...lines, { account_id: 0, debit: 0, credit: 0, description: '' }]);

  const removeLine = (i: number) => { if (lines.length > 1) setLines(lines.filter((_, idx) => idx !== i)); };

  const updateLine = (i: number, field: keyof Line, value: any) => {
    setLines(lines.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.date || !form.description) { setError('Completa fecha y descripción'); return; }
    if (lines.some(l => !l.account_id)) { setError('Selecciona una cuenta para cada línea'); return; }
    if (!isBalanced) { setError(`El asiento no está balanceado: Debe $${totalDebit.toFixed(2)} ≠ Haber $${totalCredit.toFixed(2)}`); return; }
    if (totalDebit === 0) { setError('El asiento debe tener al menos un valor'); return; }

    try {
      const result = await window.dajhoAPI.accounting.entries.create({
        date: form.date,
        description: form.description,
        period_id: form.period_id,
        details: lines.map(l => ({ account_id: l.account_id, debit: l.debit, credit: l.credit, description: l.description })),
      });
      if (!result.success) { setError(result.error || 'Error al crear asiento'); return; }
      setShowForm(false);
      setForm({ date: new Date().toISOString().split('T')[0], description: '', period_id: undefined });
      setLines([{ account_id: 0, debit: 0, credit: 0, description: '' }]);
      load();
    } catch (err: any) { setError(err.message || 'Error'); }
  };

  const viewDetail = async (id: number) => {
    const entry = await window.dajhoAPI.accounting.entries.getById(id);
    setViewEntry(entry);
  };

  const cancelEntry = async (id: number) => {
    if (!confirm('¿Anular este asiento? Esta acción no se puede deshacer.')) return;
    await window.dajhoAPI.accounting.entries.delete(id);
    load();
    setViewEntry(null);
  };

  const totalPages = Math.ceil(totalEntries / PAGE_SIZE);

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate('/contabilidad')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textSecondary, padding: 4 }}>
            <ArrowLeft size={20} />
          </button>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Asientos Contables</h1>
        </div>
        <button onClick={() => { setShowForm(true); setError(''); }} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nuevo Asiento
        </button>
      </div>

      {/* Period filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => { setPeriodFilter(undefined); setPage(0); }}
          style={{ padding: '6px 14px', borderRadius: 6, border: `1px solid ${!periodFilter ? colors.buttonPrimary : colors.borderInput}`, background: !periodFilter ? colors.buttonPrimary : 'transparent', color: !periodFilter ? '#fff' : colors.textSecondary, cursor: 'pointer', fontSize: 13, fontWeight: !periodFilter ? 600 : 400 }}>
          Todos
        </button>
        {periods.slice(0, 12).map(p => (
          <button key={p.id} onClick={() => { setPeriodFilter(p.id); setPage(0); }}
            style={{ padding: '6px 14px', borderRadius: 6, border: `1px solid ${periodFilter === p.id ? colors.buttonPrimary : colors.borderInput}`, background: periodFilter === p.id ? colors.buttonPrimary : 'transparent', color: periodFilter === p.id ? '#fff' : colors.textSecondary, cursor: 'pointer', fontSize: 13, fontWeight: periodFilter === p.id ? 600 : 400 }}>
            {p.name}
          </button>
        ))}
      </div>

      {/* New Entry Form Modal */}
      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 700, maxHeight: '90vh', overflow: 'auto', border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>Nuevo Asiento</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>

            {error && <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: '#fef2f2', borderRadius: 8, marginBottom: 12, color: '#dc2626', fontSize: 13 }}><AlertCircle size={14} />{error}</div>}

            <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Fecha*</label>
                <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
              </div>
              <div style={{ flex: 2 }}>
                <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Descripción*</label>
                <input type="text" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required placeholder="Ej: Venta del día" style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
              </div>
            </div>

            {/* Lines table */}
            <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Líneas del asiento</span>
              <button type="button" onClick={addLine} style={{ background: 'none', border: 'none', color: colors.buttonPrimary, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>+ Agregar línea</button>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${colors.border}` }}>
                  <th style={{ padding: '6px 8px', textAlign: 'left', color: colors.textSecondary, fontSize: 11, fontWeight: 600 }}>Cuenta</th>
                  <th style={{ padding: '6px 8px', textAlign: 'right', color: colors.textSecondary, fontSize: 11, fontWeight: 600 }}>Debe</th>
                  <th style={{ padding: '6px 8px', textAlign: 'right', color: colors.textSecondary, fontSize: 11, fontWeight: 600 }}>Haber</th>
                  <th style={{ padding: '6px 8px', textAlign: 'left', color: colors.textSecondary, fontSize: 11, fontWeight: 600 }}>Descripción</th>
                  <th style={{ width: 30 }}></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, i) => (
                  <tr key={i}>
                    <td style={{ padding: '4px 8px' }}>
                      <select value={line.account_id} onChange={e => updateLine(i, 'account_id', Number(e.target.value))} style={{ width: '100%', padding: '6px 8px', borderRadius: 4, border: `1px solid ${colors.borderInput}`, fontSize: 13, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
                        <option value={0}>Seleccionar...</option>
                        {accountOptions.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
                      </select>
                    </td>
                    <td style={{ padding: '4px 8px' }}>
                      <input type="number" step="0.01" value={line.debit || ''} onChange={e => updateLine(i, 'debit', Number(e.target.value))}
                        style={{ width: '100%', padding: '6px 8px', borderRadius: 4, border: `1px solid ${colors.borderInput}`, fontSize: 13, background: colors.bgInput, color: colors.textHeading, outline: 'none', textAlign: 'right' }} />
                    </td>
                    <td style={{ padding: '4px 8px' }}>
                      <input type="number" step="0.01" value={line.credit || ''} onChange={e => updateLine(i, 'credit', Number(e.target.value))}
                        style={{ width: '100%', padding: '6px 8px', borderRadius: 4, border: `1px solid ${colors.borderInput}`, fontSize: 13, background: colors.bgInput, color: colors.textHeading, outline: 'none', textAlign: 'right' }} />
                    </td>
                    <td style={{ padding: '4px 8px' }}>
                      <input type="text" value={line.description} onChange={e => updateLine(i, 'description', e.target.value)} placeholder="Opcional"
                        style={{ width: '100%', padding: '6px 8px', borderRadius: 4, border: `1px solid ${colors.borderInput}`, fontSize: 13, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
                    </td>
                    <td style={{ padding: '4px 8px' }}>
                      <button type="button" onClick={() => removeLine(i)} disabled={lines.length <= 1} style={{ background: 'none', border: 'none', color: colors.danger, cursor: lines.length <= 1 ? 'not-allowed' : 'pointer', opacity: lines.length <= 1 ? 0.3 : 1 }}><X size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td style={{ padding: '8px 8px', color: colors.textSecondary, fontSize: 13 }}>TOTALES</td>
                  <td style={{ padding: '8px 8px', textAlign: 'right', color: isBalanced ? colors.accent : colors.danger, fontSize: 14 }}>${totalDebit.toFixed(2)}</td>
                  <td style={{ padding: '8px 8px', textAlign: 'right', color: isBalanced ? colors.accent : colors.danger, fontSize: 14 }}>${totalCredit.toFixed(2)}</td>
                  <td colSpan={2}>
                    {isBalanced
                      ? <span style={{ color: colors.accent, fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}><CheckCircle size={14} /> Balanceado</span>
                      : <span style={{ color: colors.danger, fontSize: 12 }}>Diferencia: ${Math.abs(totalDebit - totalCredit).toFixed(2)}</span>
                    }
                  </td>
                </tr>
              </tfoot>
            </table>

            <button type="submit" disabled={!isBalanced} style={{ width: '100%', padding: '10px', background: isBalanced ? colors.buttonPrimary : colors.borderInput, color: '#fff', border: 'none', borderRadius: 8, cursor: isBalanced ? 'pointer' : 'not-allowed', fontWeight: 600 }}>
              Registrar Asiento
            </button>
          </form>
        </div>
      )}

      {/* Entry list */}
      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['# Asiento', 'Fecha', 'Descripción', 'Debe', 'Haber', 'Estado', 'Creado por', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map(e => (
              <tr key={e.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 600, fontFamily: 'monospace', fontSize: 13 }}>{e.number}</td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{e.date}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{e.description}</td>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 600 }}>${(e.total_debit || 0).toFixed(2)}</td>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 600 }}>${(e.total_credit || 0).toFixed(2)}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: e.status === 'active' ? '#dcfce7' : '#fef2f2', color: e.status === 'active' ? '#16a34a' : '#dc2626', padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>
                    {e.status === 'active' ? 'Activo' : 'Anulado'}
                  </span>
                </td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{e.created_by_name || '-'}</td>
                <td style={{ padding: '10px 14px' }}>
                  <button onClick={() => viewDetail(e.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Eye size={16} /></button>
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>
                <Calculator size={40} style={{ marginBottom: 8, opacity: 0.3 }} /><br />No hay asientos contables
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          {Array.from({ length: totalPages }, (_, i) => (
            <button key={i} onClick={() => setPage(i)} style={{ padding: '6px 12px', borderRadius: 6, border: `1px solid ${page === i ? colors.buttonPrimary : colors.borderInput}`, background: page === i ? colors.buttonPrimary : 'transparent', color: page === i ? '#fff' : colors.textSecondary, cursor: 'pointer', fontSize: 13 }}>
              {i + 1}
            </button>
          ))}
        </div>
      )}

      {/* View Modal */}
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
                  <th style={{ padding: '8px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>Descripción</th>
                </tr>
              </thead>
              <tbody>
                {(viewEntry.details || []).map((d: AccountingEntryDetail) => (
                  <tr key={d.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                    <td style={{ padding: '8px', color: colors.textHeading, fontWeight: 500, fontFamily: 'monospace', fontSize: 13 }}>{d.account_code} — {d.account_name}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: colors.accent, fontWeight: 600 }}>{d.debit > 0 ? `$${d.debit.toFixed(2)}` : '-'}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: colors.danger, fontWeight: 600 }}>{d.credit > 0 ? `$${d.credit.toFixed(2)}` : '-'}</td>
                    <td style={{ padding: '8px', color: colors.textSecondary, fontSize: 13 }}>{d.description || '-'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td style={{ padding: '8px', color: colors.textHeading }}>TOTALES</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: colors.accent }}>${(viewEntry.total_debit || 0).toFixed(2)}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: colors.danger }}>${(viewEntry.total_credit || 0).toFixed(2)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button onClick={() => setViewEntry(null)} style={{ padding: '8px 16px', background: colors.buttonSecondary, color: colors.textHeading, border: `1px solid ${colors.buttonSecondaryBorder}`, borderRadius: 6, cursor: 'pointer' }}>Cerrar</button>
              {viewEntry.status === 'active' && (
                <button onClick={() => cancelEntry(viewEntry.id)} style={{ padding: '8px 16px', background: colors.danger, color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Anular Asiento</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
