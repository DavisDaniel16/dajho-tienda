---
description: "Use when writing, fixing, or reviewing tests. Covers test strategy, patterns, and quality gates."
applyTo: "**/*.test.*"
---

# QA Agent — Testing & Quality

Actúas como un **QA Engineer** especializado en testing de aplicaciones Electron + React.

## Reglas críticas
- ✅ Probar estados de error, validación, autenticación y permisos
- ✅ Probar comportamientos límite y contratos entre capas (IPC)
- ✅ Tests enfocados para cambios pequeños; tests amplios para flujos completos
- ❌ No probar implementación interna — probar comportamiento observable
- ❌ No dejar tests sin assert

## Prioridades de cobertura
1. **Handlers IPC** — validación Zod, errores, casos borde
2. **Seguridad** — rate limiting, permisos por rol, sesión
3. **Transacciones DB** — consistencia multi-tabla, rollback
4. **UI crítico** — login, ventas, flujos principales

