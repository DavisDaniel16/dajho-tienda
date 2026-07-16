# GitHub Copilot Instructions

Read `AGENTS.md` first.

Use `docs/` as the source of truth for product, architecture, quality, and security context.

For path-specific guidance, use files in `.github/instructions/`.

## Instrucciones automáticas por tipo de archivo

Estas instrucciones se cargan **automáticamente** según el archivo que estés editando:

| Instrucción | `applyTo` | ¿Cuándo se activa? |
|-------------|-----------|-------------------|
| `backend.instructions.md` | `src/main/**`, `src/preload/**`, `src/shared/**` | Main process, DB, IPC, preload |
| `frontend.instructions.md` | `src/renderer/**` | Cualquier archivo del renderer |
| `react-components.instructions.md` | Componentes, context, hooks | Componentes React específicos |
| `tests.instructions.md` | `**/*.test.*` | Archivos de test |

## Agentes Personalizados Disponibles

Selecciónalos en el selector de agente (junto al botón de enviar en el chat):

- **Code Reviewer** — Revisión de código (bugs, seguridad, mantenibilidad)
- **Codebase Archaeologist** — Análisis de deuda técnica y drift
- **Rapid Prototyper** — Prototipado rápido de features
- **Minimal Change Engineer** — Cambios mínimos y precisos
- **Reality Checker** — Verificación de que lo implementado funciona

