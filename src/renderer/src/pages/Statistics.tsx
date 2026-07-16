import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { BarChart3, TrendingUp, TrendingDown, Package, Users, DollarSign, ShoppingCart } from 'lucide-react';
import type { DashboardSummary } from '../../../shared/types';

export const Statistics: React.FC = () => {
  const { colors } = useTheme();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setData(await window.dajhoAPI.dashboard.getSummary()); }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;
  if (!data) return <div style={{ padding: 24, color: colors.textSecondary }}>Sin datos disponibles</div>;

  const maxVenta = Math.max(...data.ventasSemana.map(v => v.total), 1);

  const kpiCards = [
    { label: 'Ventas Totales', value: `$${data.totalVentas.toFixed(2)}`, icon: <DollarSign size={20} />, color: colors.accent },
    { label: 'Gastos Totales', value: `$${data.totalGastos.toFixed(2)}`, icon: <TrendingDown size={20} />, color: colors.danger },
    { label: 'Productos', value: `${data.totalProductos}`, icon: <Package size={20} />, color: colors.buttonPrimary },
    { label: 'Clientes', value: `${data.totalClientes}`, icon: <Users size={20} />, color: '#7c3aed' },
    { label: 'Stock Bajo', value: `${data.stockBajo}`, icon: <Package size={20} />, color: colors.warning },
    { label: 'Sin Stock', value: `${data.sinStock}`, icon: <ShoppingCart size={20} />, color: colors.danger },
  ];

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading, marginBottom: 24 }}>Estadísticas</h1>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
        {kpiCards.map((k, i) => (
          <div key={i} style={{ background: colors.bgCard, borderRadius: 12, padding: 16, border: `1px solid ${colors.border}` }}>
            <div style={{ color: k.color, marginBottom: 8 }}>{k.icon}</div>
            <div style={{ color: colors.textHeading, fontSize: 20, fontWeight: 700 }}>{k.value}</div>
            <div style={{ color: colors.textMuted, fontSize: 12 }}>{k.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Weekly Sales Chart */}
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.border}` }}>
          <h3 style={{ color: colors.textHeading, fontSize: 15, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} color={colors.accent} /> Ventas de la Semana
          </h3>
          {data.ventasSemana.length > 0 ? (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 160, paddingTop: 20 }}>
              {data.ventasSemana.map((v, i) => (
                <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                  <div style={{ color: colors.textSecondary, fontSize: 11, marginBottom: 4 }}>${v.total.toFixed(0)}</div>
                  <div style={{
                    width: '100%', borderRadius: '6px 6px 0 0',
                    background: i === data.ventasSemana.length - 1 ? colors.accent : colors.buttonPrimary,
                    height: `${Math.max((v.total / maxVenta) * 120, 8)}px`,
                    transition: 'height 0.3s',
                    opacity: 0.85,
                  }} />
                  <div style={{ color: colors.textMuted, fontSize: 10, marginTop: 4 }}>{new Date(v.date).toLocaleDateString('es', { weekday: 'short' })}</div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', color: colors.textMuted, padding: 40 }}>No hay ventas esta semana</div>
          )}
        </div>

        {/* Today's Summary */}
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.border}` }}>
          <h3 style={{ color: colors.textHeading, fontSize: 15, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarChart3 size={18} color={colors.buttonPrimary} /> Resumen del Día
          </h3>
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#ecfdf5', borderRadius: 8 }}>
              <span style={{ color: '#166534', fontWeight: 500 }}>Ventas de hoy</span>
              <span style={{ color: '#16a34a', fontWeight: 700, fontSize: 16 }}>${data.ventasHoy.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#fef2f2', borderRadius: 8 }}>
              <span style={{ color: '#991b1b', fontWeight: 500 }}>Gastos de hoy</span>
              <span style={{ color: '#dc2626', fontWeight: 700, fontSize: 16 }}>${data.gastosHoy.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#eff6ff', borderRadius: 8 }}>
              <span style={{ color: '#1e40af', fontWeight: 500 }}>Cantidad ventas</span>
              <span style={{ color: '#2563eb', fontWeight: 700, fontSize: 16 }}>{data.cantidadVentasHoy}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#f5f3ff', borderRadius: 8 }}>
              <span style={{ color: '#5b21b6', fontWeight: 500 }}>Deuda clientes</span>
              <span style={{ color: '#7c3aed', fontWeight: 700, fontSize: 16 }}>${data.deudaClientes.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#fffbeb', borderRadius: 8 }}>
              <span style={{ color: '#92400e', fontWeight: 500 }}>Productos stock bajo</span>
              <span style={{ color: '#d97706', fontWeight: 700, fontSize: 16 }}>{data.stockBajo + data.sinStock}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Low stock products */}
      {data.productosStockBajo.length > 0 && (
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.border}`, marginTop: 16 }}>
          <h3 style={{ color: colors.textHeading, fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Productos con Stock Bajo</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8 }}>
            {data.productosStockBajo.map(p => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: p.stock === 0 ? '#fef2f2' : '#fffbeb', borderRadius: 8 }}>
                <span style={{ color: colors.textPrimary, fontSize: 13 }}>{p.name}</span>
                <span style={{ color: p.stock === 0 ? colors.danger : colors.warning, fontWeight: 700, fontSize: 13 }}>
                  {p.stock} / {p.min_stock}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
