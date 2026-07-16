# DAJHO — Guía para Agentes

## Proyecto

**DAJHO** es un sistema de gestión de ventas y contabilidad para tiendas, construido como aplicación de escritorio con:

- **Electron** como runtime de escritorio.
- **React 18** + **TypeScript** para la interfaz.
- **Vite 7** como bundler.
- **better-sqlite3** como base de datos local.
- **Zod** para validación de datos.
- **lucide-react** para iconos.
- **@react-pdf/renderer** para PDFs.
- **pnpm** como package manager.

## Módulos

| Módulo | Estado |
|--------|--------|
| Dashboard | ✅ |
| Ventas (POS) | ✅ |
| Inventario | ✅ |
| Clientes | ✅ |
| Proveedores | ✅ |
| Empleados | ✅ |
| Gastos | ✅ |
| Balance | ✅ |
| **Contabilidad** | ✅ Plan de cuentas, asientos, reportes |
| Categorías | ✅ |
| Recibos | ✅ |
| Estadísticas | ✅ |
| Configuración | ✅ |
| Usuarios/Roles | ✅ Backend completo |

## Reglas del Proyecto

### Arquitectura
- El **proceso main** (`src/main/`) maneja TODA la lógica de negocio.
- El **preload** (`src/preload/`) usa `contextBridge`, nunca expone `ipcRenderer` directamente.
- El **renderer** (`src/renderer/`) solo hace UI y llama al backend vía `window.dajhoAPI`.

### Seguridad
- Validar TODO input del renderer con esquemas Zod.
- La sesión se almacena en el main process (`currentSession`).
- Rate limiting en handlers IPC críticos.
- No hay lógica de negocio en el renderer.

### Base de datos
- Soft delete ONLY (`active=1`, `deleted_at`).
- No usar `ON DELETE CASCADE`.
- Siempre consultas parametrizadas (placeholders `?`).
- Usar `db.transaction()` para operaciones multi-tabla.
- Auditoría en `audit_log` para toda escritura.

### Código
- CSS-in-JS con objetos de estilo.
- Paginación en consultas de +50 registros.
- Limpiar `useEffect` con return functions.
- Tipos compartidos en `src/shared/types.ts`.

## Antes de trabajar

- `docs/product/overview.md` — Visión del producto.
- `ARCHITECTURE.md` — Mapa arquitectónico.
- `docs/architecture/stack.md` — Stack técnico.
- `docs/plans/active/` — Planes activos.

## Verificación

- Build completo: `pnpm build`

## Anti-patrones clave

- ❌ Nunca exponer ipcRenderer directamente en preload.
- ❌ Nunca poner lógica de negocio en el renderer.
- ❌ Nunca hard delete (soft delete only).
- ❌ Nunca confiar en datos del frontend sin validación en backend.
- ❌ Nunca usar npm (usar pnpm).
