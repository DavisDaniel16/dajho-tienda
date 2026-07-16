import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { ShoppingCart, DollarSign, TrendingUp, Package, Users, AlertTriangle } from 'lucide-react';
import type { DashboardSummary } from '../../../shared/types';

export const Dashboard: React.FC = () => {
  const { colors } = useTheme();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const summary = await window.dajhoAPI.dashboard.getSummary();
        setData(summary);
      } catch (err) {
        logger.error('Error loading dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh', color: colors.textSecondary }}>
        Cargando dashboard...
      </div>
    );
  }

  const cards = [
    { label: 'Ventas Hoy', value: `$${data?.ventasHoy.toFixed(2) || '0.00'}`, sub: `${data?.cantidadVentasHoy || 0} ventas`, icon: <ShoppingCart size={24} />, color: colors.buttonPrimary },
    { label: 'Gastos Hoy', value: `$${data?.gastosHoy.toFixed(2) || '0.00'}`, sub: 'del día', icon: <DollarSign size={24} />, color: colors.danger },
    { label: 'Ventas Totales', value: `$${data?.totalVentas.toFixed(2) || '0.00'}`, sub: 'histórico', icon: <TrendingUp size={24} />, color: colors.accent },
    { label: 'Productos', value: `${data?.totalProductos || 0}`, sub: `${data?.stockBajo || 0} stock bajo`, icon: <Package size={24} />, color: colors.warning },
    { label: 'Clientes', value: `${data?.totalClientes || 0}`, sub: `$${(data?.deudaClientes || 0).toFixed(2)} en deuda`, icon: <Users size={24} />, color: '#7c3aed' },
    { label: 'Gastos Totales', value: `$${data?.totalGastos.toFixed(2) || '0.00'}`, sub: 'histórico', icon: <DollarSign size={24} />, color: '#0891b2' },
  ];

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading, marginBottom: 24 }}>
        Dashboard
      </h1>

      {/* Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16, marginBottom: 24 }}>
        {cards.map((card, i) => (
          <div key={i} style={{
            background: colors.bgCard, borderRadius: 12, padding: 20,
            border: `1px solid ${colors.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
          }}>
            <div>
              <div style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 4 }}>{card.label}</div>
              <div style={{ color: colors.textHeading, fontSize: 24, fontWeight: 700 }}>{card.value}</div>
              <div style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>{card.sub}</div>
            </div>
            <div style={{ background: colors.bgTertiary, borderRadius: 10, padding: 10, color: card.color }}>
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Ventas Recientes */}
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.border}` }}>
          <h3 style={{ color: colors.textHeading, fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Ventas Recientes</h3>
          {data?.ventasRecientes?.length ? (
            <div>
              {data.ventasRecientes.map(v => (
                <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${colors.borderLight}` }}>
                  <div>
                    <div style={{ color: colors.textPrimary, fontSize: 13 }}>Venta #{v.id}</div>
                    <div style={{ color: colors.textMuted, fontSize: 11 }}>{v.date} - {v.client_name || 'Consumidor Final'}</div>
                  </div>
                  <div style={{ color: colors.accent, fontWeight: 600, fontSize: 14 }}>${v.total.toFixed(2)}</div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: colors.textMuted, fontSize: 13 }}>No hay ventas recientes</p>
          )}
        </div>

        {/* Stock Bajo */}
        <div style={{ background: colors.bgCard, borderRadius: 12, padding: 20, border: `1px solid ${colors.border}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <AlertTriangle size={18} color={colors.warning} />
            <h3 style={{ color: colors.textHeading, fontSize: 16, fontWeight: 600 }}>Productos con Stock Bajo</h3>
          </div>
          {data?.productosStockBajo?.length ? (
            <div>
              {data.productosStockBajo.map(p => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${colors.borderLight}` }}>
                  <span style={{ color: colors.textPrimary, fontSize: 13 }}>{p.name}</span>
                  <span style={{ color: p.stock === 0 ? colors.danger : colors.warning, fontWeight: 600, fontSize: 13 }}>
                    {p.stock} / {p.min_stock}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: colors.textMuted, fontSize: 13 }}>Todo en stock suficiente</p>
          )}
        </div>
      </div>
    </div>
  );
};
