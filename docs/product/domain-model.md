# Modelo de Dominio

## Entidades Principales

### Product
- Gestión de inventario con stock, precio, costo, talla, color, código de barras.
- Soft delete.
- Relación con categorías (N:1), sale_items (1:N).

### Sale (Venta)
- Registro de transacción con items, subtotal, IVA, total.
- Soft delete.
- Relación con sale_items (1:N), clientes (N:1), empleados (N:1).
- Genera asiento contable automático.

### SaleItem
- Línea de producto en una venta.
- Precio congelado al momento de la venta.

### Client
- Cliente con datos de contacto, deuda total, compras totales.
- Soft delete.

### Employee
- Empleado con rol, salario, estado, fecha de contratación.
- Soft delete.

### Supplier
- Proveedor con datos de contacto, ciudad, tipo de productos.
- Soft delete.

### Expense (Gasto)
- Gasto del negocio con categoría, monto, método de pago.
- Soft delete.

### Category
- Categoría de productos.
- Soft delete.

### User
- Usuario del sistema con rol (owner, employee) y credenciales bcrypt.
- Soft delete.

### AccountingAccount (Cuenta Contable)
- Catálogo de cuentas del plan de cuentas contable.
- Estructura jerárquica (niveles 1-3). Tipos: asset, liability, equity, income, expense.

### AccountingPeriod (Período Contable)
- Período mensual para agrupar asientos contables.
- Se crea automáticamente. Se puede abrir/cerrar.

### AccountingEntry (Asiento Contable)
- Registro contable con líneas de debe y haber.
- Numeración secuencial (YYYYMMDD-XXXX). Debe = Haber.

### AccountingEntryDetail (Detalle de Asiento)
- Línea individual: cuenta + debe o haber + descripción.

### Recibo
- Comprobante de venta en PDF con numeración secuencial.

### AuditLog
- Registro de auditoría de todas las operaciones de escritura.

## Reglas de Negocio

1. **Stock**: No vender más stock del disponible.
2. **Precio**: El precio de venta viene de la BD, no del frontend.
3. **IVA**: Se calcula en el backend desde la configuración.
4. **Soft delete**: Ninguna entidad se elimina físicamente.
5. **Transacciones**: Las ventas usan `db.transaction()`.
6. **Contabilidad**: Todo asiento debe estar balanceado (debe = haber).
7. **Períodos**: No se pueden registrar asientos en períodos cerrados.
8. **Auditoría**: Toda operación de escritura se registra.

