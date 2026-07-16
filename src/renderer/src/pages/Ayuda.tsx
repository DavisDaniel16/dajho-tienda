import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { BookOpen, HelpCircle, Keyboard, FileText, Shield, Database, LifeBuoy, ShoppingCart, Calculator } from 'lucide-react';

export const Ayuda: React.FC = () => {
  const { colors } = useTheme();

  const sections = [
    {
      icon: <BookOpen size={24} />, color: 'buttonPrimary', title: 'Introducción',
      content: `
        DAJHO es un sistema de gestión de ventas y contabilidad para tiendas.
        Funciona completamente sin conexión a internet. Todos los datos se almacenan
        de forma segura en tu computadora.
      `
    },
    {
      icon: <HelpCircle size={24} />, color: 'accent', title: 'Módulos del Sistema',
      content: `
        • Dashboard — Resumen del negocio con indicadores clave
        • Vender — Punto de venta con carrito de compras
        • Inventario — Gestión de productos y stock
        • Clientes — Registro y seguimiento de clientes
        • Proveedores — Gestión de proveedores
        • Empleados — Administración del personal
        • Gastos — Control de gastos del negocio
        • Balance — Ingresos vs egresos
        • Contabilidad — Plan de cuentas, asientos y reportes
        • Categorías — Clasificación de productos
        • Recibos — Historial de recibos emitidos
        • Estadísticas — Análisis de datos del negocio
        • Configuración — Datos del negocio, usuarios, respaldos
      `
    },
    {
      icon: <ShoppingCart size={24} />, color: 'warning', title: 'Cómo Vender',
      content: `
        1. Ve al módulo "Vender"
        2. Busca productos por nombre o código de barras
        3. Haz clic en los productos para agregarlos al carrito
        4. Ajusta cantidades con los botones +/-
        5. Selecciona el método de pago (Efectivo, Tarjeta, Transferencia, Crédito)
        6. Haz clic en "Cobrar" para completar la venta
        7. El stock se descuenta automáticamente
      `
    },
    {
      icon: <Calculator size={24} />, color: '#7c3aed', title: 'Contabilidad',
      content: `
        El módulo de contabilidad incluye:
        
        Plan de Cuentas: Catálogo de cuentas contables organizado
        en jerarquía (Activo, Pasivo, Patrimonio, Ingresos, Gastos).
        
        Asientos Contables: Registro de transacciones contables
        con validación automática (Debe = Haber).
        
        Reportes: Balance de Comprobación, Estado de Resultados,
        Balance General y Libro Mayor por cuenta.
      `
    },
    {
      icon: <Shield size={24} />, color: 'danger', title: 'Seguridad',
      content: `
        • La sesión se almacena de forma segura en el sistema
        • Las contraseñas se guardan encriptadas (bcrypt)
        • Bloqueo automático tras 5 intentos fallidos de login
        • Los empleados tienen acceso limitado a ciertos módulos
        • Todas las operaciones importantes quedan registradas en auditoría
      `
    },
    {
      icon: <Database size={24} />, color: '#0891b2', title: 'Respaldos',
      content: `
        • La base de datos se respalda automáticamente al iniciar la app
        • Puedes crear respaldos manuales desde Configuración > Respaldos
        • Los respaldos se almacenan junto a la base de datos
        • Puedes restaurar un respaldo anterior si es necesario
      `
    },
    {
      icon: <LifeBuoy size={24} />, color: 'textMuted', title: 'Soporte',
      content: `
        Credenciales por defecto:
        • Usuario: admin
        • Contraseña: admin123
        
        Para cualquier consulta, contacta al administrador del sistema.
      `
    },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 800 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading, marginBottom: 8 }}>Ayuda</h1>
      <p style={{ color: colors.textMuted, marginBottom: 24 }}>Guía de uso del sistema DAJHO</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {sections.map((s, i) => (
          <details key={i} style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
            <summary style={{
              padding: '16px 20px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12,
              color: colors.textHeading, fontWeight: 600, fontSize: 15,
            }}>
              <span style={{ color: (colors as any)[s.color] || s.color }}>{s.icon}</span>
              {s.title}
            </summary>
            <div style={{ padding: '0 20px 20px 20px', color: colors.textPrimary, fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-line', borderTop: `1px solid ${colors.borderLight}`, paddingTop: 16, marginTop: 0 }}>
              {s.content}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
};


