import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { TrendingUp, TrendingDown, DollarSign, Filter, Calendar } from 'lucide-react';

interface Transaction {
  id: number;
  date: string;
  time: string;
  concept: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
}

type Period = 'today' | 'week' | 'month' | 'all';

export const Balance: React.FC = () => {
  const { colors } = useTheme();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [period, setPeriod] = useState<Period>('month');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setTransactions(await window.dajhoAPI.balance.getTransactions(period));
    } catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const { totalIncome, totalExpenses, balance } = useMemo(() => {
    const inc = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { totalIncome: inc, totalExpenses: exp, balance: inc - exp };
  }, [transactions]);

  const periodLabels: Record<Period, string> = { today: 'Hoy', week: 'Últimos 7 días', month: 'Último mes', all: 'Todo el historial' };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Balance</h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Filter size={16} color={colors.textMuted} />
          {(['today', 'week', 'month', 'all'] as Period[]).map(p => (
            <button key={p} onClick={() => setPeriod(p)} style={{
              padding: '6px 14px', borderRadius: 6, border: `1px solid ${period === p ? colors.buttonPrimary : colors.borderInput}`,
              background: period === p ? colors.buttonPrimary : 'transparent',
              color: period === p ? '#fff' : colors.textSecondary, cursor: 'pointer', fontSize: 13, fontWeight: period === p ? 600 : 400,
            }}>{periodLabels[p]}</button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.success}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <TrendingUp size={18} color={colors.success} />
            <span style={{ color: colors.success, fontSize: 13 }}>Ingresos</span>
          </div>
          <div style={{ color: colors.success, fontSize: 26, fontWeight: 700 }}>${totalIncome.toFixed(2)}</div>
        </div>
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.danger}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <TrendingDown size={18} color={colors.danger} />
            <span style={{ color: colors.danger, fontSize: 13 }}>Egresos</span>
          </div>
          <div style={{ color: colors.danger, fontSize: 26, fontWeight: 700 }}>${totalExpenses.toFixed(2)}</div>
        </div>
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${balance >= 0 ? colors.accent : colors.danger}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <DollarSign size={18} color={balance >= 0 ? colors.accent : colors.danger} />
            <span style={{ color: balance >= 0 ? colors.accent : colors.danger, fontSize: 13 }}>Balance</span>
          </div>
          <div style={{ color: balance >= 0 ? colors.accent : colors.danger, fontSize: 26, fontWeight: 700 }}>
            {balance >= 0 ? '+' : ''}${balance.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Transactions table */}
      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <div style={{ padding: '14px 16px', borderBottom: `1px solid ${colors.border}`, color: colors.textSecondary, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Calendar size={14} /> {transactions.length} movimientos
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Fecha', 'Concepto', 'Categoría', 'Tipo', 'Monto'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {transactions.map(t => (
              <tr key={`${t.type}-${t.id}`} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{t.date}</td>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 500 }}>{t.concept}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: t.type === 'income' ? '#dcfce7' : '#fef3c7', color: t.type === 'income' ? '#16a34a' : colors.warning, padding: '2px 8px', borderRadius: 4, fontSize: 12 }}>{t.category}</span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ color: t.type === 'income' ? '#16a34a' : '#dc2626', fontSize: 13, fontWeight: 600, textTransform: 'capitalize' }}>{t.type === 'income' ? 'Ingreso' : 'Gasto'}</span>
                </td>
                <td style={{ padding: '10px 14px', fontWeight: 700, fontSize: 14, color: t.type === 'income' ? colors.accent : colors.danger }}>
                  {t.type === 'income' ? '+' : '-'}${t.amount.toFixed(2)}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', color: colors.textMuted }}>No hay movimientos en este período</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
