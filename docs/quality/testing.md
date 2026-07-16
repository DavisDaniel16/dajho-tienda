# Testing Strategy — DAJHO

Stack: Electron + React + better-sqlite3 + bcrypt + Zod

## Pirámide de Tests

- **Unitarios**: Lógica de negocio pura (handlers IPC, validación Zod).
- **Integración**: Handlers IPC con base de datos SQLite real.
- **E2E**: Flujos críticos del usuario (login, venta, inventario).

## Qué debe probarse

- **Handlers IPC**: Cada handler con esquemas Zod válidos e inválidos.
- **Seguridad**: Rate limiting, permisos por rol, bloqueo de cuenta.
- **Transacciones DB**: Consistencia multi-tabla, rollback en errores.
- **Soft delete**: Que active=0 no rompa consultas JOIN.
- **Importación Excel**: Columnas mal formadas, duplicados, archivos vacíos.
- **Contabilidad**: Balance Debe=Haber, reportes financieros.

## Datos de prueba

- Usar fixtures deterministas (ej. seed con `admin/admin123`).
- Base de datos SQLite en memoria para tests de integración.
- No mockear el IPC — probar el handler real contra la BD.
