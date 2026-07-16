# DAJHO — Sistema de Gestión de Ventas y Contabilidad

![Electron](https://img.shields.io/badge/Electron-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React_18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_7-646CFF?logo=vite&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![better--sqlite3](https://img.shields.io/badge/better--sqlite3-3B6B8A)
![License](https://img.shields.io/badge/license-MIT-green)

Aplicación de escritorio para la gestión integral de tiendas. Funciona **100% offline** — todos los datos se almacenan localmente en SQLite. Construida con Electron + React + TypeScript.

## 🚀 Características

| Módulo | Descripción |
|--------|-------------|
| **Dashboard** | Resumen del negocio con KPIs, ventas del día, productos con stock bajo |
| **Ventas (POS)** | Punto de venta con carrito, escáner de código de barras y generación automática de recibos |
| **Inventario** | CRUD de productos, importación desde Excel, control de stock mínimo |
| **Clientes** | Registro y gestión de clientes con historial de deudas y compras |
| **Proveedores** | Administración de proveedores |
| **Empleados** | Gestión del personal con creación automática de usuarios |
| **Gastos** | Control de gastos del negocio por categoría |
| **Balance** | Ingresos vs egresos por período |
| **Contabilidad** | Plan de cuentas, asientos contables, balance de comprobación, estado de resultados, balance general y libro mayor |
| **Categorías** | Clasificación de productos |
| **Estadísticas** | Análisis de ventas semanales y KPIs del negocio |
| **Configuración** | Datos del negocio, usuarios, roles, respaldos |

## 🛡️ Seguridad

- Autenticación con **bcrypt** (sin texto plano)
- **Rate limiting** en handlers críticos (login 5/min, backup 1/min)
- **Bloqueo de cuenta** tras 5 intentos fallidos (15 min)
- **Permisos por rol**: `owner` (dueño) y `employee` (empleado)
- **Soft delete** en todas las entidades (nunca `DELETE FROM`)
- **Auditoría** completa de todas las operaciones de escritura
- `contextIsolation: true` + `sandbox: true` + `nodeIntegration: false`
- Sin sourcemaps en producción

## 🧰 Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Runtime | **Electron** (escritorio) |
| Frontend | **React 18** + **TypeScript** |
| Bundler | **Vite 7** |
| Base de datos | **better-sqlite3** (SQLite local) |
| Validación | **Zod** |
| Iconos | **lucide-react** |
| PDFs | **@react-pdf/renderer** |
| Tests | **Vitest** (51 tests) |
| Package manager | **pnpm** |

## 📦 Instalación

```bash
# Clonar el repositorio
git clone https://github.com/DavisDaniel16/dajho-tienda.git
cd dajho-tienda

# Instalar dependencias
pnpm install

# Build y ejecución
pnpm build
pnpm start

# O en modo desarrollo (hot reload)
pnpm dev
```

## 🔧 Scripts Disponibles

| Script | Descripción |
|--------|-------------|
| `pnpm dev` | Desarrollo con hot reload |
| `pnpm build` | Build completo (main + renderer) |
| `pnpm start` | Ejecutar la app empaquetada |
| `pnpm dist` | Generar instalador (NSIS, DMG, AppImage) |
| `pnpm test` | Ejecutar tests unitarios |
| `pnpm test:watch` | Tests en modo watch |
| `pnpm typecheck` | Verificación estricta de tipos TypeScript |

## 🧪 Tests

```
 Test Files  2 passed (2)
      Tests  51 passed (51)
   Duration  320ms
```

- **Seguridad**: Permisos por rol y rate limiting (24 tests)
- **Schemas Zod**: Validación de 7 esquemas (27 tests)

## 🏗️ Arquitectura

```
Renderer (React) → Preload (contextBridge) → Main Process (Electron)
```

- El **renderer** solo hace UI y llama al backend vía `window.dajhoAPI.*`
- El **preload** expone métodos mediante `contextBridge` con whitelist
- El **main process** maneja toda la lógica de negocio, base de datos y seguridad

## 👤 Credenciales por Defecto

| Rol | Usuario | Contraseña |
|-----|---------|------------|
| Dueño | `admin` | `admin123` |

## 📄 Licencia

MIT
