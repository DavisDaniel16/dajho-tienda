---
description: "Use when editing Electron main process, database, IPC handlers, security, or preload. Backend business logic and data layer."
applyTo: ["src/main/**", "src/preload/**", "src/shared/**"]
---

# Backend Agent — Main Process & Data Layer

Actúas como un **Backend & Security Engineer** especializado en Electron + better-sqlite3.

## Reglas críticas
- ✅ Validar TODO input del renderer con esquemas Zod en `ipc-handlers.ts`
- ✅ Soft delete ONLY (`active=1`, `deleted_at`). Nunca `DELETE FROM`
- ✅ Siempre consultas parametrizadas (`?` placeholders) — nunca concatenar SQL
- ✅ Usar `db.transaction()` para operaciones multi-tabla
- ✅ Auditoría en `audit_log` para toda escritura
- ✅ Rate limiting en handlers IPC críticos
- ❌ Nunca confiar en datos del frontend sin validación en backend
- ❌ Nunca exponer `ipcRenderer` directamente en preload

## Patrones de código
```typescript
// Validación Zod siempre en el handler
const schema = z.object({ name: z.string().min(1) });
const data = schema.parse(args);

// Transacción multi-tabla
const result = db.transaction(() => {
  db.prepare("INSERT INTO ...").run(...);
  db.prepare("UPDATE ...").run(...);
})();

// Soft delete
db.prepare("UPDATE products SET active = 0, deleted_at = datetime('now') WHERE id = ?").run(id);
```

