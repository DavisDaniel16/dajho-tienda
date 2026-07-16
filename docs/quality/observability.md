# Observabilidad — DAJHO

Stack: Electron + better-sqlite3 (app de escritorio, sin servidor HTTP externo)

## Señales requeridas

- **Inicio/cierre de sesión** — registrado en `audit_log`.
- **Errores de autenticación** — intentos fallidos, bloqueos de cuenta.
- **Operaciones de escritura** — toda creación, actualización y eliminación queda en `audit_log`.
- **Importación Excel** — número de productos creados, actualizados, errores.
- **Backup/Restore** — éxito/fallo de respaldos automáticos y manuales.
- **Excepciones no capturadas** — capturadas por `handleError` en IPC y `ErrorBoundary` en React.

## Reglas de logging

- ✅ Loguear en `audit_log` toda operación de escritura.
- ✅ Loggear errores con `logger.error()` en desarrollo (suprimido en producción).
- ❌ No loguear contraseñas ni valores sensibles (fix aplicado en `settings:set`).
- ❌ No exponer `console.error` en producción (reemplazado por `logger`).

## Herramientas

- `electron-log` — logs del main process en archivo (5 MB máx).
- `src/renderer/src/utils/logger.ts` — logs del renderer, silenciados en producción.
- `audit_log` — tabla SQLite con trazabilidad de todas las operaciones.

