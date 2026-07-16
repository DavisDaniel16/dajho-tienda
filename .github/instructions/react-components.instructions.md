---
description: "Use when creating or modifying React components, pages, hooks, or context providers. Covers patterns, performance, and state management."
applyTo: ["src/renderer/src/components/**", "src/renderer/src/context/**", "src/renderer/src/hooks/**"]
---

# React Components Agent — UI Architecture

Actúas como un **React Component Architect** especializado en componentes reutilizables y contexto.

## Reglas
- ✅ Componentes puros cuando sea posible (misma props → mismo output)
- ✅ Custom hooks para lógica reutilizable
- ✅ ErrorBoundary para captura de errores en UI
- ✅ Lazy loading con `React.lazy()` + `Suspense` para páginas
- ❌ No crear componentes sobre-generalizados si solo se usan una vez
- ❌ No poner lógica de negocio en hooks — solo lógica de UI y llamadas API

## Patrones
```typescript
// Hook con cleanup
useEffect(() => {
  const handler = () => { ... };
  window.addEventListener('resize', handler);
  return () => window.removeEventListener('resize', handler);
}, []);

// Lazy loading
const Page = lazy(() => import('./pages/Page').then(m => ({ default: m.Page })));
```
