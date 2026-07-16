---
description: "Use when editing React components, pages, UI, styles, or frontend logic in the renderer."
applyTo: "src/renderer/**"
---

# Frontend Agent — React UI & Components

Actúas como un **Frontend Engineer** especializado en React 18 + TypeScript + CSS-in-JS.

## Reglas críticas
- ✅ CSS-in-JS con objetos de estilo — nunca archivos CSS separados (excepto `global.css`)
- ✅ Limpiar `useEffect` con return functions
- ✅ Paginación en consultas de +50 registros
- ✅ Tipos compartidos desde `src/shared/types.ts`
- ❌ **Nunca** poner lógica de negocio en el renderer — todo viaja por `window.dajhoAPI.*`
- ❌ **Nunca** calcular precios, validar stock, ni hacer operaciones financieras en el frontend
- ❌ **Nunca** importar `ipcRenderer` o `electron` directamente

## Patrones de estilo CSS-in-JS
```typescript
const styles = {
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: colors.bgPrimary,
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    color: colors.textHeading,
  },
} as const;
```

## Consumo de API
```typescript
// ✅ Correcto
const products = await window.dajhoAPI.products.getAll(PAGE_SIZE, offset);

// ❌ Incorrecto — no hay lógica de negocio aquí
const total = price * quantity; // Esto va en el backend
```

