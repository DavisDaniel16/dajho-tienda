import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Search, Eye, X, Calendar, DollarSign, ShoppingCart } from 'lucide-react';
import type { Sale, SaleItem } from '../../../shared/types';

export const SalesHistory: React.FC = () => {
  const { colors } = useTheme();
  const [sales, setSales] = useState<Sale[]>([]);
  const [search, setSearch] = useState('');
  const [viewSale, setViewSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await window.dajhoAPI.sales.getAll();
      setSales(data);
    } catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = sales.filter(s =>
    s.id.toString().includes(search) ||
    s.date.includes(search) ||
    s.client_name?.toLowerCase().includes(search.toLowerCase())
  );

  const viewDetail = async (id: number) => {
    const sale = await window.dajhoAPI.sales.getById(id);
    setViewSale(sale as Sale);
  };

  const todaySales = filtered.filter(s => s.date === new Date().toISOString().split('T')[0]);
  const todayTotal = todaySales.reduce((sum, s) => sum + s.total, 0);
  const totalAmount = filtered.reduce((sum, s) => sum + s.total, 0);

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Historial de Ventas</h1>
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: colors.textMuted, fontSize: 11 }}>Hoy</div>
            <div style={{ color: colors.accent, fontWeight: 700, fontSize: 16 }}>${todayTotal.toFixed(2)}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: colors.textMuted, fontSize: 11 }}>Total mostrado</div>
            <div style={{ color: colors.textHeading, fontWeight: 700, fontSize: 16 }}>${totalAmount.toFixed(2)}</div>
          </div>
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: 16 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por #venta, fecha o cliente..." style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
      </div>

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['# Venta', 'Fecha', 'Hora', 'Cliente', 'Productos', 'Pago', 'Total', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(s => (
              <tr key={s.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 600, fontSize: 14 }}>#{s.id}</td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>
                  <Calendar size={12} style={{ marginRight: 4 }} />{s.date}
                </td>
                <td style={{ padding: '10px 14px', color: colors.textMuted, fontSize: 13 }}>{s.time || '-'}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>{s.client_name || 'Consumidor Final'}</td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{s.items_count || 0} items</td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary, fontSize: 13 }}>{s.payment_method}</td>
                <td style={{ padding: '10px 14px', color: colors.accent, fontWeight: 700, fontSize: 15 }}>${(s.total || 0).toFixed(2)}</td>
                <td style={{ padding: '10px 14px' }}>
                  <button onClick={() => viewDetail(s.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}>
                    <Eye size={16} />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: colors.textMuted }}>
                <ShoppingCart size={40} style={{ marginBottom: 8, opacity: 0.3 }} /><br />No hay ventas registradas
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Detail Modal */}
      {viewSale && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 560, maxHeight: '90vh', overflow: 'auto', border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>Venta #{viewSale.id}</h3>
                <span style={{ color: colors.textSecondary, fontSize: 13 }}>{viewSale.date} {viewSale.time}</span>
              </div>
              <button onClick={() => setViewSale(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20, padding: '12px 16px', background: colors.bgTertiary, borderRadius: 8 }}>
              <div>
                <div style={{ color: colors.textMuted, fontSize: 11 }}>Cliente</div>
                <div style={{ color: colors.textHeading, fontSize: 14 }}>{viewSale.client_name || 'Consumidor Final'}</div>
              </div>
              <div>
                <div style={{ color: colors.textMuted, fontSize: 11 }}>Método de pago</div>
                <div style={{ color: colors.textHeading, fontSize: 14 }}>{viewSale.payment_method}</div>
              </div>
              <div>
                <div style={{ color: colors.textMuted, fontSize: 11 }}>Empleado</div>
                <div style={{ color: colors.textHeading, fontSize: 14 }}>{viewSale.employee_name || '-'}</div>
              </div>
              <div>
                <div style={{ color: colors.textMuted, fontSize: 11 }}>Estado</div>
                <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600 }}>Completada</span>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 16 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${colors.border}` }}>
                  <th style={{ padding: '8px', textAlign: 'left', color: colors.textSecondary, fontSize: 12 }}>Producto</th>
                  <th style={{ padding: '8px', textAlign: 'center', color: colors.textSecondary, fontSize: 12 }}>Cant</th>
                  <th style={{ padding: '8px', textAlign: 'right', color: colors.textSecondary, fontSize: 12 }}>Precio</th>
                  <th style={{ padding: '8px', textAlign: 'right', color: colors.textSecondary, fontSize: 12 }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(viewSale.items || []).map((item: SaleItem) => (
                  <tr key={item.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                    <td style={{ padding: '8px', color: colors.textPrimary, fontSize: 13 }}>{item.product_name || `Producto #${item.product_id}`}</td>
                    <td style={{ padding: '8px', textAlign: 'center', color: colors.textPrimary, fontSize: 13 }}>{item.quantity}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: colors.textPrimary, fontSize: 13 }}>${(item.price || 0).toFixed(2)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: colors.textPrimary, fontSize: 13, fontWeight: 600 }}>${(item.subtotal || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ borderTop: `2px solid ${colors.border}`, fontWeight: 700 }}>
                  <td colSpan={3} style={{ padding: '8px', textAlign: 'right', color: colors.textHeading, fontSize: 14 }}>TOTAL</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: colors.accent, fontSize: 16 }}>${(viewSale.total || 0).toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>
            <button onClick={() => setViewSale(null)} style={{ width: '100%', padding: '10px', background: colors.buttonSecondary, color: colors.textHeading, border: `1px solid ${colors.buttonSecondaryBorder}`, borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
