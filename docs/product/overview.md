# Visión del Producto

## Propósito

**DAJHO** es un sistema de gestión comercial para pequeños y medianos negocios que funciona como aplicación de escritorio, sin necesidad de conexión a internet.

Permite gestionar:
- Inventario de productos con control de stock
- Ventas (POS con carrito de compras)
- Clientes, proveedores y empleados
- Gastos y balance financiero
- **Contabilidad completa** (plan de cuentas, asientos, libro mayor, estados financieros)
- Recibos con numeración secuencial y PDF
- Dashboard con estadísticas en tiempo real
- Múltiples usuarios con roles (owner, employee)

## Usuarios

- **Usuario primario:** Dueño de negocio (owner) — gestión completa, contabilidad, reportes.
- **Usuario secundario:** Empleado (employee) — ventas, inventario, clientes, recibos.
- **Administrador:** El owner también administra usuarios, configuración y cierre de períodos contables.

## Problemas que Resuelve

1. Reemplazar cuadernos físicos y hojas de cálculo para el control del negocio.
2. Funcionar sin internet (base de datos local SQLite).
3. Generar recibos profesionales en PDF automáticamente.
4. Controlar stock en tiempo real.
5. **Llevar contabilidad completa** con plan de cuentas, asientos y estados financieros.
6. Registrar el historial completo de ventas, gastos, clientes y movimientos contables.

## Flujos Principales

1. **Login y sesión:** Autenticación local con bcrypt + sesión segura en main process.
2. **Vender:** Buscar productos → carrito → cobrar → descuento de stock → recibo PDF.
3. **Gestionar inventario:** CRUD de productos, categorías, control de stock mínimo.
4. **Contabilidad:** Plan de cuentas, asientos contables, balance de comprobación, libro mayor, estado de resultados, balance general.
5. **Balance:** Ver ingresos (ventas) y egresos (gastos) por período.
6. **Reportes:** Dashboard, estadísticas, libros contables.
7. **Configuración:** Datos del negocio, usuarios, IVA, respaldos.

## No-Objetivos

- No es una aplicación web ni requiere backend remoto.
- No tiene integración con pasarelas de pago.
- No tiene app móvil.
- No es un sistema POS con múltiples cajas en red.

## Stack Tecnológico

- **Runtime:** Electron + Node.js
- **Frontend:** React 18 + TypeScript + Vite
- **Backend:** Main process de Electron con IPC
- **Base de datos:** SQLite (better-sqlite3)
- **Estilos:** CSS-in-JS (objetos de estilo)
- **Validación:** Zod
- **PDF:** @react-pdf/renderer
- **Iconos:** lucide-react
- **Package Manager:** pnpm

## Fuente de Verdad

- Modelo de dominio: `docs/product/domain-model.md`
- Glosario: `docs/product/glossary.md`
- Features: `docs/product/features/`
- Arquitectura: `ARCHITECTURE.md`

