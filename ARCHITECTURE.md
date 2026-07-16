# Mapa Arquitectónico — DAJHO

## Estilo del Sistema

Aplicación de escritorio modular con tres capas aisladas:

```
┌─────────────────────────────────────────────┐
│              RENDERER (React)                │
│  UI components, estado local, llamadas IPC   │
│  window.dajhoAPI.* → preload bridge          │
└──────────────────┬──────────────────────────┘
                   │ contextBridge (IPC invoke)
┌──────────────────▼──────────────────────────┐
│              PRELOAD (contextBridge)          │
│  Whitelist de métodos permitidos             │
│  Protección: ALLOWED_METHODS Set             │
└──────────────────┬──────────────────────────┘
                   │ ipcMain.handle()
┌──────────────────▼──────────────────────────┐
│              MAIN PROCESS (Electron)         │
│  ┌─────────────┐  ┌───────────────────┐    │
│  │ database.ts │  │  ipc-handlers.ts  │    │
│  │ (SQLite)    │  │  (lógica negocio) │    │
│  └─────────────┘  └───────────────────┘    │
│  ┌─────────────┐  ┌───────────────────┐    │
│  │ security.ts │  │    index.ts       │    │
│  │ (permisos,  │  │ (BrowserWindow)   │    │
│  │  rate limit)│  └───────────────────┘    │
│  └─────────────┘                           │
└─────────────────────────────────────────────┘
```

## Componentes Principales

| Capa | Ruta | Responsabilidad |
|------|------|-----------------|
| Main | `src/main/index.ts` | Creación de ventana, ciclo de vida de Electron |
| Main | `src/main/database.ts` | Conexión SQLite, migraciones, datos iniciales |
| Main | `src/main/ipc-handlers.ts` | Handlers IPC, lógica de negocio, validación Zod |
| Main | `src/main/security.ts` | Permisos por rol, rate limiting |
| Preload | `src/preload/index.ts` | `contextBridge`, whitelist de métodos |
| Renderer | `src/renderer/src/pages/` | Pantallas (Dashboard, Sales, Inventory, etc.) |
| Renderer | `src/renderer/src/context/` | Contextos (Auth, Theme, Sidebar) |
| Shared | `src/shared/types.ts` | Tipos TypeScript compartidos |

## Dirección de Dependencias

```
Renderer → Preload (contextBridge) → Main (IPC)
```

- El renderer **nunca** accede directamente a Node.js, Electron ni SQLite.
- Toda comunicación pasa por `ipcMain.handle()` / `ipcRenderer.invoke()`.
- El preload valida contra `ALLOWED_METHODS` antes de invocar.

## Límites Arquitectónicos

1. **Autenticación**: Sesión en main process, nunca confiar en rol del frontend.
2. **IPC**: Solo métodos en `ALLOWED_METHODS` pueden ser invocados.
3. **Base de datos**: Consultas parametrizadas, soft delete, transacciones.
4. **Validación**: Todo input del renderer pasa por esquemas Zod.
5. **UI**: Sin lógica de negocio en componentes React.

## Documentos Detallados

- Stack: `docs/architecture/stack.md`
