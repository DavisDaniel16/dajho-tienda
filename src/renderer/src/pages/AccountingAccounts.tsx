import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Edit3, Trash2, X, ChevronDown, ChevronRight, Calculator, ArrowLeft } from 'lucide-react';
import type { AccountingAccount, AccountingAccountInput } from '../../../shared/types';

const ACCOUNT_TYPES = [
  { value: 'asset', label: 'Activo' },
  { value: 'liability', label: 'Pasivo' },
  { value: 'equity', label: 'Patrimonio' },
  { value: 'income', label: 'Ingreso' },
  { value: 'expense', label: 'Gasto' },
];

const typeLabel = (t: string) => ACCOUNT_TYPES.find(a => a.value === t)?.label || t;

export const AccountingAccounts: React.FC = () => {
  const { colors } = useTheme();
  const navigate = useNavigate();
  const [tree, setTree] = useState<AccountingAccount[]>([]);
  const [accounts, setAccounts] = useState<AccountingAccount[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AccountingAccount | null>(null);
  const [form, setForm] = useState<AccountingAccountInput>({ code: '', name: '', type: 'asset', parent_id: null });
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await window.dajhoAPI.accounting.accounts.getAll();
      setTree(data.tree);
      setAccounts(data.accounts);
    } catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await window.dajhoAPI.accounting.accounts.update(editing.id, form);
      } else {
        await window.dajhoAPI.accounting.accounts.create(form);
      }
      setShowForm(false); setEditing(null);
      setForm({ code: '', name: '', type: 'asset', parent_id: null });
      load();
    } catch (err: any) {
      alert(err.message || 'Error al guardar');
    }
  };

  const handleEdit = (a: AccountingAccount) => {
    setEditing(a);
    setForm({ code: a.code, name: a.name, type: a.type, parent_id: a.parent_id });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar esta cuenta?')) return;
    const result = await window.dajhoAPI.accounting.accounts.delete(id);
    if (!result.success) { alert(result.error); return; }
    load();
  };

  const toggleExpand = (id: number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const renderNode = (node: AccountingAccount, depth: number = 0) => (
    <React.Fragment key={node.id}>
      <tr style={{ borderBottom: `1px solid ${colors.borderLight}`, cursor: 'pointer' }}
        onClick={() => node.children?.length ? toggleExpand(node.id) : null}>
        <td style={{ padding: '8px 14px', paddingLeft: 14 + depth * 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {node.children?.length ? (
              expanded.has(node.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />
            ) : <span style={{ width: 14 }} />}
            <span style={{ color: colors.textHeading, fontWeight: 600, fontFamily: 'monospace', fontSize: 13 }}>{node.code}</span>
          </div>
        </td>
        <td style={{ padding: '8px 14px', color: colors.textHeading, fontWeight: depth === 0 ? 700 : 400, fontSize: depth === 0 ? 14 : 13 }}>{node.name}</td>
        <td style={{ padding: '8px 14px' }}>
          <span style={{
            background: node.type === 'asset' ? '#dbeafe' : node.type === 'liability' ? '#fef2f2' : node.type === 'equity' ? '#f5f3ff' : node.type === 'income' ? '#ecfdf5' : '#fffbeb',
            color: node.type === 'asset' ? colors.buttonPrimary : node.type === 'liability' ? colors.danger : node.type === 'equity' ? '#7c3aed' : node.type === 'income' ? colors.accent : colors.warning,
            padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600,
          }}>{typeLabel(node.type)}</span>
        </td>
        <td style={{ padding: '8px 14px', color: colors.textMuted, fontSize: 12 }}>Nivel {node.level}</td>
        <td style={{ padding: '8px 14px' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={(e) => { e.stopPropagation(); handleEdit(node); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={15} /></button>
            <button onClick={(e) => { e.stopPropagation(); handleDelete(node.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={15} /></button>
          </div>
        </td>
      </tr>
      {node.children?.length && expanded.has(node.id) && node.children.map(child => renderNode(child, depth + 1))}
    </React.Fragment>
  );

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={() => navigate('/contabilidad')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textSecondary, padding: 4 }}>
            <ArrowLeft size={20} />
          </button>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Plan de Cuentas</h1>
        </div>
        <button onClick={() => { setEditing(null); setForm({ code: '', name: '', type: 'asset', parent_id: null }); setShowForm(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nueva Cuenta
        </button>
      </div>

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 460, border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Cuenta' : 'Nueva Cuenta Contable'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Código*</label>
              <input type="text" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} required placeholder="Ej: 1.1.01"
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Nombre*</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required placeholder="Ej: Caja General"
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Tipo*</label>
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as AccountingAccountInput['type'] })} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
                {ACCOUNT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Cuenta Padre</label>
              <select value={form.parent_id || ''} onChange={e => setForm({ ...form, parent_id: e.target.value ? Number(e.target.value) : null })} style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
                <option value="">— Ninguna (cuenta raíz) —</option>
                {accounts.filter(a => a.id !== editing?.id).map(a => (
                  <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              {editing ? 'Actualizar' : 'Crear Cuenta'}
            </button>
          </form>
        </div>
      )}

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Código', 'Nombre', 'Tipo', 'Nivel', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tree.map(node => renderNode(node))}
            {tree.length === 0 && (
              <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>
                <Calculator size={40} style={{ marginBottom: 8, opacity: 0.3 }} /><br />
                No hay cuentas contables. Crea la primera.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
