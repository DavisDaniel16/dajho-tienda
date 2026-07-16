import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { BarChart3, TrendingUp, Scale, BookOpen, Calculator, ArrowLeft } from 'lucide-react';
import type { AccountingAccount, TrialBalanceRow, IncomeStatementRow, BalanceSheetRow, LedgerEntry, AccountingPeriod } from '../../../shared/types';

type Tab = 'trial' | 'income' | 'balance' | 'ledger';

export const AccountingReports: React.FC = () => {
  const { colors } = useTheme();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('trial');
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [periodId, setPeriodId] = useState<number | undefined>(undefined);
  const [accounts, setAccounts] = useState<AccountingAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Trial Balance
  const [trialData, setTrialData] = useState<{ rows: TrialBalanceRow[]; totals: { total_debit: number; total_credit: number } } | null>(null);

  // Income Statement
  const [incomeData, setIncomeData] = useState<{ rows: IncomeStatementRow[]; totalIncome: number; totalExpenses: number; netIncome: number } | null>(null);

  // Balance Sheet
  const [balanceData, setBalanceData] = useState<{ rows: BalanceSheetRow[]; totalAssets: number; totalLiabilities: number; totalEquity: number } | null>(null);

  // Ledger
  const [ledgerAccountId, setLedgerAccountId] = useState<number | undefined>(undefined);
  const [ledgerData, setLedgerData] = useState<{ entries: LedgerEntry[]; account: AccountingAccount | undefined; finalBalance: number } | null>(null);

  const loadPeriods = useCallback(async () => {
    const p = await window.dajhoAPI.accounting.periods.getAll();
    setPeriods(p);
  }, []);

  const loadAccounts = useCallback(async () => {
    const a = await window.dajhoAPI.accounting.accounts.getAll();
    setAccounts(a.accounts);
  }, []);

  useEffect(() => {
    Promise.all([loadPeriods(), loadAccounts()]).finally(() => setLoading(false));
  }, [loadPeriods, loadAccounts]);

  const loadTrialBalance = useCallback(async () => {
    setTrialData(await window.dajhoAPI.accounting.reports.trialBalance(periodId));
  }, [periodId]);

  const loadIncomeStatement = useCallback(async () => {
    setIncomeData(await window.dajhoAPI.accounting.reports.incomeStatement(periodId));
  }, [periodId]);

  const loadBalanceSheet = useCallback(async () => {
    setBalanceData(await window.dajhoAPI.accounting.reports.balanceSheet(periodId));
  }, [periodId]);

  const loadLedger = useCallback(async () => {
    if (!ledgerAccountId) return;
    setLedgerData(await window.dajhoAPI.accounting.reports.ledger(ledgerAccountId, periodId));
  }, [ledgerAccountId, periodId]);

  useEffect(() => { if (tab === 'trial') loadTrialBalance(); }, [tab, loadTrialBalance]);
  useEffect(() => { if (tab === 'income') loadIncomeStatement(); }, [tab, loadIncomeStatement]);
  useEffect(() => { if (tab === 'balance') loadBalanceSheet(); }, [tab, loadBalanceSheet]);
  useEffect(() => { if (tab === 'ledger' && ledgerAccountId) loadLedger(); }, [tab, ledgerAccountId, loadLedger]);

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'trial', label: 'Balance Comprobación', icon: <Scale size={16} /> },
    { key: 'income', label: 'Estado Resultados', icon: <TrendingUp size={16} /> },
    { key: 'balance', label: 'Balance General', icon: <BarChart3 size={16} /> },
    { key: 'ledger', label: 'Libro Mayor', icon: <BookOpen size={16} /> },
  ];

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate('/contabilidad')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textSecondary, padding: 4 }}>
            <ArrowLeft size={20} />
          </button>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Reportes Contables</h1>
        </div>
        <select value={periodId || ''} onChange={e => setPeriodId(e.target.value ? Number(e.target.value) : undefined)} style={{ padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
          <option value="">Todos los períodos</option>
          {periods.map(p => <option key={p.id} value={p.id}>{p.name} {p.is_closed ? '🔒' : '🔓'}</option>)}
        </select>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: `1px solid ${colors.border}`, paddingBottom: 0 }}>
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', cursor: 'pointer', fontSize: 13, fontWeight: 600,
            background: tab === t.key ? colors.buttonPrimary : 'transparent',
            color: tab === t.key ? '#fff' : colors.textSecondary,
            border: 'none', borderRadius: '8px 8px 0 0', transition: 'all 0.15s',
          }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Trial Balance */}
      {tab === 'trial' && (
        <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${colors.border}`, color: colors.textHeading, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Scale size={18} /> Balance de Comprobación
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: colors.bgTertiary }}>
                {['Código', 'Cuenta', 'Tipo', 'Debe', 'Haber', 'Saldo Neto'].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(trialData?.rows || []).map(r => (
                <tr key={r.account_id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                  <td style={{ padding: '8px 14px', color: colors.textHeading, fontFamily: 'monospace', fontWeight: 600, fontSize: 13 }}>{r.account_code}</td>
                  <td style={{ padding: '8px 14px', color: colors.textHeading }}>{r.account_name}</td>
                  <td style={{ padding: '8px 14px' }}>
                    <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '2px 8px', borderRadius: 4, fontSize: 11 }}>{r.account_type}</span>
                  </td>
                  <td style={{ padding: '8px 14px', color: colors.accent, fontWeight: 600, textAlign: 'right' }}>${r.debit_balance.toFixed(2)}</td>
                  <td style={{ padding: '8px 14px', color: colors.danger, fontWeight: 600, textAlign: 'right' }}>${r.credit_balance.toFixed(2)}</td>
                  <td style={{ padding: '8px 14px', color: colors.textHeading, fontWeight: 700, textAlign: 'right' }}>${r.net_balance.toFixed(2)}</td>
                </tr>
              ))}
              {(trialData?.rows || []).length === 0 && (
                <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>No hay datos</td></tr>
              )}
            </tbody>
            {trialData && trialData.rows.length > 0 && (
              <tfoot>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td colSpan={3} style={{ padding: '10px 14px', color: colors.textHeading }}>TOTALES</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.accent }}>${trialData.totals.total_debit.toFixed(2)}</td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.danger }}>${trialData.totals.total_credit.toFixed(2)}</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {/* Income Statement */}
      {tab === 'income' && (
        <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${colors.border}`, color: colors.textHeading, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} /> Estado de Resultados
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: colors.bgTertiary }}>
                {['Código', 'Cuenta', 'Tipo', 'Saldo'].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(incomeData?.rows || []).map(r => (
                <tr key={`${r.account_type}-${r.account_id}`} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                  <td style={{ padding: '8px 14px', color: colors.textHeading, fontFamily: 'monospace', fontSize: 13 }}>{r.account_code}</td>
                  <td style={{ padding: '8px 14px', color: colors.textHeading }}>{r.account_name}</td>
                  <td style={{ padding: '8px 14px' }}>
                    <span style={{ background: r.account_type === 'income' ? '#dcfce7' : '#fef3c7', color: r.account_type === 'income' ? '#16a34a' : '#92400e', padding: '2px 8px', borderRadius: 4, fontSize: 11 }}>
                      {r.account_type === 'income' ? 'Ingreso' : 'Gasto'}
                    </span>
                  </td>
                  <td style={{ padding: '8px 14px', fontWeight: 600, textAlign: 'right', color: r.account_type === 'income' ? colors.accent : colors.danger }}>
                    ${r.balance.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
            {incomeData && (
              <tfoot>
                <tr style={{ borderTop: `1px solid ${colors.border}`, fontWeight: 600 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textSecondary }}>Total Ingresos</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.accent }}>${incomeData.totalIncome.toFixed(2)}</td>
                </tr>
                <tr style={{ fontWeight: 600 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textSecondary }}>Total Gastos</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.danger }}>-${incomeData.totalExpenses.toFixed(2)}</td>
                </tr>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textHeading, fontSize: 16 }}>Resultado Neto</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: incomeData.netIncome >= 0 ? colors.accent : colors.danger, fontSize: 18 }}>
                    ${incomeData.netIncome.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
          {(!incomeData || incomeData.rows.length === 0) && (
            <div style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>No hay datos</div>
          )}
        </div>
      )}

      {/* Balance Sheet */}
      {tab === 'balance' && (
        <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${colors.border}`, color: colors.textHeading, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={18} /> Balance General
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: colors.bgTertiary }}>
                {['Código', 'Cuenta', 'Tipo', 'Saldo'].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(balanceData?.rows || []).map(r => (
                <tr key={`${r.account_type}-${r.account_id}`} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                  <td style={{ padding: '8px 14px', color: colors.textHeading, fontFamily: 'monospace', fontSize: 13 }}>{r.account_code}</td>
                  <td style={{ padding: '8px 14px', color: colors.textHeading }}>{r.account_name}</td>
                  <td style={{ padding: '8px 14px' }}>
                    <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '2px 8px', borderRadius: 4, fontSize: 11 }}>{r.account_type}</span>
                  </td>
                  <td style={{ padding: '8px 14px', fontWeight: 600, textAlign: 'right' }}>${r.balance.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            {balanceData && (
              <tfoot>
                <tr style={{ borderTop: `1px solid ${colors.border}`, fontWeight: 600 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textSecondary }}>Total Activos</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.accent, fontSize: 16 }}>${balanceData.totalAssets.toFixed(2)}</td>
                </tr>
                <tr style={{ fontWeight: 600 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textSecondary }}>Total Pasivos</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.danger, fontSize: 16 }}>${balanceData.totalLiabilities.toFixed(2)}</td>
                </tr>
                <tr style={{ fontWeight: 600 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textSecondary }}>Total Patrimonio</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: '#7c3aed', fontSize: 16 }}>${balanceData.totalEquity.toFixed(2)}</td>
                </tr>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td colSpan={2} style={{ padding: '10px 14px', color: colors.textHeading, fontSize: 16 }}>Pasivo + Patrimonio</td>
                  <td></td>
                  <td style={{ padding: '10px 14px', textAlign: 'right', color: colors.textHeading, fontSize: 18 }}>
                    ${(balanceData.totalLiabilities + balanceData.totalEquity).toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
          {(!balanceData || balanceData.rows.length === 0) && (
            <div style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>No hay datos</div>
          )}
        </div>
      )}

      {/* Ledger */}
      {tab === 'ledger' && (
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <select value={ledgerAccountId || ''} onChange={e => setLedgerAccountId(e.target.value ? Number(e.target.value) : undefined)} style={{ flex: 1, padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
              <option value="">Seleccionar cuenta...</option>
              {accounts.filter(a => a.level >= 2).map(a => (
                <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
              ))}
            </select>
            <button onClick={loadLedger} disabled={!ledgerAccountId} style={{ padding: '8px 20px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600, opacity: ledgerAccountId ? 1 : 0.5 }}>
              Consultar
            </button>
          </div>

          {ledgerData && (
            <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', borderBottom: `1px solid ${colors.border}`, color: colors.textHeading, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span><BookOpen size={16} style={{ marginRight: 8 }} />Libro Mayor: {ledgerData.account?.code} — {ledgerData.account?.name}</span>
                <span style={{ color: colors.accent, fontSize: 16 }}>Saldo final: ${ledgerData.finalBalance.toFixed(2)}</span>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: colors.bgTertiary }}>
                    {['Fecha', '# Asiento', 'Descripción', 'Debe', 'Haber', 'Saldo'].map(h => (
                      <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ledgerData.entries.map(e => (
                    <tr key={e.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                      <td style={{ padding: '8px 14px', color: colors.textSecondary, fontSize: 13 }}>{e.date}</td>
                      <td style={{ padding: '8px 14px', color: colors.textHeading, fontFamily: 'monospace', fontWeight: 600, fontSize: 13 }}>{e.entry_number}</td>
                      <td style={{ padding: '8px 14px', color: colors.textPrimary }}>{e.description}</td>
                      <td style={{ padding: '8px 14px', textAlign: 'right', color: colors.accent, fontWeight: 600 }}>{e.debit > 0 ? `$${e.debit.toFixed(2)}` : '-'}</td>
                      <td style={{ padding: '8px 14px', textAlign: 'right', color: colors.danger, fontWeight: 600 }}>{e.credit > 0 ? `$${e.credit.toFixed(2)}` : '-'}</td>
                      <td style={{ padding: '8px 14px', textAlign: 'right', color: colors.textHeading, fontWeight: 700 }}>${e.balance.toFixed(2)}</td>
                    </tr>
                  ))}
                  {ledgerData.entries.length === 0 && (
                    <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>No hay movimientos para esta cuenta</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          {!ledgerData && (
            <div style={{ textAlign: 'center', color: colors.textMuted, padding: 60 }}>
              <Calculator size={48} style={{ marginBottom: 12, opacity: 0.3 }} />
              <p>Selecciona una cuenta y haz clic en "Consultar"</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
