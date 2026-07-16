# Stack Baseline — DAJHO

> **ADVERTENCIA:** Este proyecto **no sigue** el stack web por defecto. Es una aplicación de escritorio Electron. Ver ADR-001.

## Package Manager

- **pnpm** (usar `pnpm`, no npm ni yarn).

## Runtime

- **Electron** — Escritorio multiplataforma.
- **Node.js** — Proceso principal (main process).
- **Chromium** — Renderizado (renderer process).

## Backend (Main Process)

- TypeScript.
- **better-sqlite3** para base de datos local.
- **bcryptjs** para hash de contraseñas.
- **Zod** para validación de entrada.
- **electron-log** para logging.

## Frontend (Renderer)

- **React 18** con TypeScript.
- **Vite 7** como bundler.
- **React Router DOM** para navegación.
- **lucide-react** para iconos.
- **Zod** para validación de formularios.
- **@react-pdf/renderer** para generación de PDFs.
- **CSS-in-JS** (objetos de estilo, sin Tailwind ni archivos CSS externos).

## Base de Datos

- **SQLite** vía better-sqlite3.
- Base de datos local en `userData` de Electron.
- Sin servidor de base de datos remoto.
- Backup automático al iniciar la aplicación.

## Autenticación

- Sistema propio basado en bcrypt.
- Sesión almacenada en main process (`currentSession`).
- Roles: `owner` (dueño) y `employee` (empleado).
- Bloqueo por intentos fallidos (5 intentos → 15 min).
- Rate limiting en handlers IPC críticos.

## Seguridad

- `contextIsolation: true` — el renderer no accede a Node.js.
- `nodeIntegration: false` — no hay integración directa.
- `contextBridge` con whitelist de métodos permitidos.
- Toda la lógica de negocio en el main process.
- Soft delete en todas las entidades (active=1, deleted_at).
- Auditoría de todas las operaciones de escritura.

## Estructura de Capas

```
Renderer (React) → Preload (contextBridge) → Main Process (IPC)
```

- El renderer **nunca** accede directamente a Node.js, Electron ni SQLite.
- Toda comunicación pasa por `ipcMain.handle()` / `ipcRenderer.invoke()`.
- El preload valida contra `ALLOWED_METHODS`.

## Empaquetado

- **electron-builder** para empaquetar la aplicación.
- Targets: NSIS (Windows), DMG (macOS), AppImage (Linux).

