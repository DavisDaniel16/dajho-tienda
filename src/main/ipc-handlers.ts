import { ipcMain, dialog, app } from 'electron';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import * as XLSX from 'xlsx';
import { db } from './database.js';
import { HANDLER_PERMISSIONS, validatePermission, checkRateLimit } from './security.js';
import type {
  AccountingAccount, AccountingEntry, AccountingEntryDetail,
  TrialBalanceRow, IncomeStatementRow, BalanceSheetRow, LedgerEntry
} from '../shared/types.js';

const SALT_ROUNDS = 10;

// ═══════════════════════════════════════════════════════════
// ESQUEMAS DE VALIDACIÓN (Zod)
// ═══════════════════════════════════════════════════════════

const productSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  price: z.number().positive('Precio debe ser positivo'),
  cost: z.number().min(0, 'Costo no puede ser negativo'),
  stock: z.number().int().min(0, 'Stock no puede ser negativo').default(0),
  category: z.string().max(100).default(''),
  barcode: z.string().max(100).default(''),
  min_stock: z.number().int().min(0).default(5),
});

const clientSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  phone: z.string().max(50).default(''),
  email: z.string().max(100).default(''),
  document: z.string().max(50).default(''),
  total_debt: z.number().min(0).default(0),
  total_purchases: z.number().min(0).default(0),
});

const employeeSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  phone: z.string().max(50).default(''),
  email: z.string().max(100).default(''),
  role: z.string().max(50).default('employee'),
  status: z.string().max(20).default('active'),
  hire_date: z.string().max(20).default(() => new Date().toISOString().split('T')[0]),
  salary: z.number().min(0).default(0),
  notes: z.string().max(500).default(''),
});

const supplierSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  phone: z.string().max(50).default(''),
  contact_person: z.string().max(100).default(''),
  city: z.string().max(100).default(''),
  address: z.string().max(200).default(''),
  products_type: z.string().max(200).default(''),
  notes: z.string().max(500).default(''),
  total_purchases: z.number().min(0).default(0),
  total_pending: z.number().min(0).default(0),
  last_purchase: z.string().nullable().default(null),
});

const expenseSchema = z.object({
  date: z.string().min(1, 'Fecha requerida'),
  category: z.string().min(1, 'Categoría requerida').max(100).trim(),
  description: z.string().min(1, 'Descripción requerida').max(300).trim(),
  amount: z.number().positive('Monto debe ser positivo'),
  payment_method: z.string().max(50).default('cash'),
  supplier_id: z.number().int().nullable().default(null),
  city: z.string().max(100).default(''),
  notes: z.string().max(500).default(''),
});

const categorySchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(100).trim(),
});

const saleItemSchema = z.object({
  product_id: z.number().int().positive(),
  quantity: z.number().int().positive('Cantidad debe ser positiva'),
  price: z.number().positive().optional(),
  subtotal: z.number().optional(),
});

const saleSchema = z.object({
  date: z.string().min(1, 'Fecha requerida'),
  time: z.string().optional().default(''),
  client_id: z.number().int().nullable().default(null),
  employee_id: z.number().int().nullable().default(null),
  payment_method: z.string().max(50).default('Efectivo'),
  payment_reference: z.string().max(100).default(''),
  status: z.string().max(20).default('completed'),
  items: z.array(saleItemSchema).min(1, 'Debe haber al menos un producto'),
});

const userSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(100).trim(),
  username: z.string().min(3, 'Usuario debe tener al menos 3 caracteres').max(50).trim().toLowerCase(),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Contraseña debe tener al menos 6 caracteres'),
  role: z.enum(['owner', 'employee']).default('employee'),
});

const reciboSchema = z.object({
  id: z.string().optional(),
  numero: z.string().optional(),
  fecha: z.string().optional(),
  fechaRaw: z.string().optional(),
  hora: z.string().optional(),
  cliente: z.string().max(200).default('Consumidor Final'),
  productos: z.any().default([]),
  subtotal: z.number().default(0),
  iva: z.number().default(0),
  total: z.number().default(0),
  metodoPago: z.string().max(50).default('Efectivo'),
  vendedor: z.string().max(100).default('Vendedor'),
  negocioNombre: z.string().max(200).default(''),
  negocioRuc: z.string().max(100).default(''),
});

const accountSchema = z.object({
  code: z.string().min(1, 'Código requerido').max(20).trim(),
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  type: z.enum(['asset', 'liability', 'equity', 'income', 'expense']),
  parent_id: z.number().int().nullable().optional().default(null),
});

const entryDetailSchema = z.object({
  account_id: z.number().int().positive(),
  debit: z.number().min(0),
  credit: z.number().min(0),
  description: z.string().max(300).default(''),
});

const entrySchema = z.object({
  date: z.string().min(1, 'Fecha requerida'),
  description: z.string().min(1, 'Descripción requerida').max(500).trim(),
  period_id: z.number().int().optional(),
  reference_type: z.string().max(50).optional().default(''),
  reference_id: z.number().int().nullable().optional().default(null),
  details: z.array(entryDetailSchema).min(2, 'Debe tener al menos 2 líneas'),
});

// ═══════════════════════════════════════════════════════════
// SESIÓN
// ═══════════════════════════════════════════════════════════

let currentSession: { id: number; name: string; username: string; email: string; role: string } | null = null;

function getCurrentRole(): string | null {
  return currentSession?.role || null;
}

function auditLog(action: string, details: string = ''): void {
  try {
    if (!currentSession) return;
    db.prepare(
      'INSERT INTO audit_log (user_id, user_name, action, details) VALUES (?, ?, ?, ?)'
    ).run(currentSession.id, currentSession.name, action, details);
  } catch (err) {
    console.error('Error al escribir auditoría:', err);
  }
}

function handleError<T>(handler: (...args: any[]) => T) {
  return async (...args: any[]) => {
    try {
      const event = args[0];
      const channel = event?.channel || '';

      if (channel && !checkRateLimit(channel)) {
        return { success: false, error: 'Demasiadas peticiones. Intenta de nuevo en un minuto.' };
      }
      const role = getCurrentRole();
      if (!validatePermission(channel, role)) {
        console.warn(`[SEGURIDAD] Acceso denegado a '${channel}': rol '${role || 'ninguno'}'`);
        return { success: false, error: 'No tienes permisos para realizar esta operación' };
      }
      return await handler(...args);
    } catch (err: unknown) {
      if (err instanceof z.ZodError) {
        const messages = err.issues.map((e: any) => `${e.path.join('.')}: ${e.message}`).join('; ');
        console.warn(`[VALIDACIÓN] Error: ${messages}`);
        return { success: false, error: `Datos inválidos: ${messages}` };
      }
      const error = err instanceof Error ? err : new Error(String(err));
      console.error('Error en IPC handler:', error);
      return { success: false, error: error.message || 'Error interno' };
    }
  };
}

// ═══════════════════════════════════════════════════════════
// SESIÓN IPC
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:session:login', handleError(async (_, user: { id: number; name: string; username: string; email: string; role: string }) => {
  currentSession = user;
  console.log(`Sesión iniciada: ${user.name} (${user.role})`);
  return { success: true };
}));

ipcMain.handle('db:session:logout', handleError(async () => {
  currentSession = null;
  return { success: true };
}));

ipcMain.handle('db:session:get', handleError(async () => currentSession));

// ═══════════════════════════════════════════════════════════
// USUARIOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:users:login', handleError(async (_, username: string, password: string) => {
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as Record<string, unknown> | undefined;
  if (!user || user.active === 0) return null;

  const loginAttempts = (user.login_attempts as number) || 0;
  const lockedUntil = user.locked_until as string | null;

  if (lockedUntil) {
    if (Date.now() < new Date(lockedUntil).getTime()) {
      const minutesLeft = Math.ceil((new Date(lockedUntil).getTime() - Date.now()) / 60000);
      return { blocked: true, message: `Cuenta bloqueada. Intenta en ${minutesLeft} minuto(s).` };
    } else {
      db.prepare('UPDATE users SET login_attempts = 0, locked_until = NULL WHERE id = ?').run(user.id);
    }
  }

  const storedPassword = user.password as string;

  // Si la contraseña almacenada no está hasheada con bcrypt, migrarla
  let passwordHash = storedPassword;
  if (passwordHash && !passwordHash.startsWith('$2')) {
    passwordHash = bcrypt.hashSync(passwordHash, SALT_ROUNDS);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(passwordHash, user.id);
  }

  const passwordMatch = passwordHash ? bcrypt.compareSync(password, passwordHash) : false;

  if (!passwordMatch) {
    const newAttempts = loginAttempts + 1;
    if (newAttempts >= 5) {
      const lockTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.prepare('UPDATE users SET login_attempts = ?, locked_until = ? WHERE id = ?').run(newAttempts, lockTime, user.id);
      auditLog('Bloqueo de cuenta', `Usuario ${username} bloqueado 15 min`);
      return { blocked: true, message: 'Cuenta bloqueada 15 min por intentos fallidos.' };
    }
    db.prepare('UPDATE users SET login_attempts = ? WHERE id = ?').run(newAttempts, user.id);
    return null;
  }

  db.prepare('UPDATE users SET login_attempts = 0, locked_until = NULL WHERE id = ?').run(user.id);
  auditLog('Inicio de sesión', `Usuario ${username} inició sesión`);
  return { id: user.id, name: user.name, username: user.username, email: user.email, role: user.role };
}));

ipcMain.handle('db:users:create', handleError(async (_, data) => {
  const parsed = userSchema.parse(data);
  const hashed = bcrypt.hashSync(parsed.password, SALT_ROUNDS);
  const result = db.prepare('INSERT INTO users (name, username, email, password, role) VALUES (?, ?, ?, ?, ?)')
    .run(parsed.name, parsed.username, parsed.email, hashed, parsed.role);
  auditLog('Crear usuario', `Creó a "${parsed.name}" (${parsed.role})`);
  return { success: true, id: result.lastInsertRowid };
}));

ipcMain.handle('db:users:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit
    ? 'SELECT id, name, username, email, role, active, created_at FROM users WHERE active = 1 ORDER BY name LIMIT ? OFFSET ?'
    : 'SELECT id, name, username, email, role, active, created_at FROM users WHERE active = 1 ORDER BY name';
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:users:update', handleError(async (_, id: number, data) => {
  const parsed = userSchema.partial().parse(data);
  const updates: string[] = [];
  const params: any[] = [];
  if (parsed.name !== undefined) { updates.push('name = ?'); params.push(parsed.name); }
  if (parsed.username !== undefined) { updates.push('username = ?'); params.push(parsed.username); }
  if (parsed.email !== undefined) { updates.push('email = ?'); params.push(parsed.email); }
  if (parsed.role !== undefined) { updates.push('role = ?'); params.push(parsed.role); }
  if (parsed.password !== undefined) {
    updates.push('password = ?');
    params.push(bcrypt.hashSync(parsed.password, SALT_ROUNDS));
  }
  if (updates.length === 0) return { success: true };
  params.push(id);
  const result = db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:users:delete', handleError(async (_, id: number) => {
  const user = db.prepare('SELECT name, role FROM users WHERE id = ?').get(id) as { name: string; role: string } | undefined;
  if (!user) return { success: false, error: 'Usuario no encontrado' };
  if (user.role === 'owner') return { success: false, error: 'No puedes desactivar al propietario' };
  if (currentSession?.id === id) return { success: false, error: 'No puedes desactivarte a ti mismo' };
  db.prepare('UPDATE users SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar usuario', `Desactivó a "${user.name}"`);
  return { success: true };
}));

ipcMain.handle('db:users:findByUsername', handleError(async (_, username: string) => {
  return db.prepare('SELECT id, name, username, email, role FROM users WHERE username = ? AND active = 1').get(username) || null;
}));

ipcMain.handle('db:users:getByEmail', handleError(async (_, email: string) => {
  return db.prepare('SELECT id, name, username, email, role FROM users WHERE email = ? AND active = 1').get(email);
}));

ipcMain.handle('db:users:unlock', handleError(async (_, userId: number) => {
  db.prepare('UPDATE users SET login_attempts = 0, locked_until = NULL WHERE id = ?').run(userId);
  auditLog('Desbloquear cuenta', `Desbloqueó usuario ID: ${userId}`);
  return { success: true };
}));

ipcMain.handle('db:users:getLocked', handleError(async () => {
  return db.prepare(
    "SELECT id, name, username, login_attempts, locked_until FROM users WHERE locked_until IS NOT NULL AND locked_until > ?"
  ).all(new Date().toISOString());
}));

// ═══════════════════════════════════════════════════════════
// NEGOCIO
const businessSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  owner: z.string().max(200).default(''),
  phone: z.string().max(50).default(''),
  email: z.string().max(100).default(''),
  address: z.string().max(300).default(''),
  city: z.string().max(100).default(''),
  ruc: z.string().max(50).default(''),
});

ipcMain.handle('db:business:getFirst', handleError(async () => {
  return db.prepare('SELECT * FROM business LIMIT 1').get() || null;
}));

ipcMain.handle('db:business:update', handleError(async (_, data) => {
  const parsed = businessSchema.parse(data);
  const existing = db.prepare('SELECT id FROM business LIMIT 1').get() as { id: number } | undefined;
  if (existing) {
    db.prepare('UPDATE business SET name=?, owner=?, phone=?, email=?, address=?, city=?, ruc=? WHERE id=?')
      .run(parsed.name, parsed.owner, parsed.phone, parsed.email, parsed.address, parsed.city, parsed.ruc, existing.id);
  } else {
    db.prepare('INSERT INTO business (name, owner, phone, email, address, city, ruc) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(parsed.name, parsed.owner, parsed.phone, parsed.email, parsed.address, parsed.city, parsed.ruc);
  }
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// PRODUCTOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:products:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit
    ? 'SELECT * FROM products WHERE active = 1 ORDER BY name LIMIT ? OFFSET ?'
    : 'SELECT * FROM products WHERE active = 1 ORDER BY name';
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:products:getById', handleError(async (_, id) => {
  return db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(id);
}));

ipcMain.handle('db:products:create', handleError(async (_, data) => {
  const parsed = productSchema.parse(data);
  const result = db.prepare(
    'INSERT INTO products (name, price, cost, stock, category, barcode, min_stock) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(parsed.name, parsed.price, parsed.cost, parsed.stock, parsed.category, parsed.barcode, parsed.min_stock);
  auditLog('Crear producto', `Creó "${parsed.name}"`);
  return result.lastInsertRowid;
}));

ipcMain.handle('db:products:update', handleError(async (_, id, data) => {
  const parsed = productSchema.partial().parse(data);
  const updates: string[] = [];
  const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);
  const result = db.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:products:delete', handleError(async (_, id) => {
  const prod = db.prepare('SELECT name FROM products WHERE id = ? AND active = 1').get(id) as { name: string } | undefined;
  if (!prod) return { success: false, error: 'Producto no encontrado' };
  db.prepare('UPDATE products SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar producto', `Desactivó "${prod.name}"`);
  return { success: true };
}));

ipcMain.handle('db:products:updateStock', handleError(async (_, id, stock) => {
  if (typeof stock !== 'number' || stock < 0 || !Number.isInteger(stock)) {
    return { success: false, error: 'Stock debe ser entero no negativo' };
  }
  const result = db.prepare('UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND active = 1').run(stock, id);
  return { success: result.changes > 0 };
}));

// ═══════════════════════════════════════════════════════════
// PRODUCTOS — IMPORTAR DESDE EXCEL
// ═══════════════════════════════════════════════════════════

const COLUMN_ALIASES: Record<string, string[]> = {
  name: ['nombre', 'producto', 'product', 'descripcion', 'description', 'artículo', 'articulo', 'item'],
  price: ['precio', 'price', 'pvp', 'precio venta', 'precio de venta'],
  cost: ['costo', 'cost', 'precio costo', 'precio de costo', 'coste'],
  stock: ['stock', 'cantidad', 'quantity', 'existencia', 'existencias', 'inventario'],
  category: ['categoría', 'categoria', 'category', 'categoria producto'],
  barcode: ['código barras', 'codigo barras', 'código de barras', 'codigo de barras', 'barcode', 'ean', 'código', 'codigo', 'sku'],
  min_stock: ['stock mínimo', 'stock minimo', 'min stock', 'mínimo', 'minimo', 'min_stock'],
};

function detectColumn(headers: string[]): Record<string, number> {
  const mapping: Record<string, number> = {};
  const lowerHeaders = headers.map(h => h.trim().toLowerCase());

  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    for (let i = 0; i < lowerHeaders.length; i++) {
      if (aliases.includes(lowerHeaders[i])) {
        mapping[field] = i;
        break;
      }
    }
  }
  return mapping;
}

const excelProductSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  price: z.number().positive('Precio debe ser positivo').optional().default(0),
  cost: z.number().min(0, 'Costo no puede ser negativo').optional().default(0),
  stock: z.number().int().min(0, 'Stock no puede ser negativo').optional().default(0),
  category: z.string().max(100).optional().default(''),
  barcode: z.string().max(100).optional().default(''),
  min_stock: z.number().int().min(0).optional().default(5),
});

ipcMain.handle('db:products:importExcel', handleError(async () => {
  const result = await dialog.showOpenDialog({
    title: 'Seleccionar archivo Excel',
    filters: [
      { name: 'Excel', extensions: ['xlsx', 'xls'] },
      { name: 'Todos', extensions: ['*'] },
    ],
    properties: ['openFile'],
  });

  if (result.canceled || !result.filePaths?.length) {
    return { success: false, canceled: true };
  }

  const filePath = result.filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  if (ext !== '.xlsx' && ext !== '.xls') {
    return { success: false, error: 'Solo se admiten archivos .xlsx y .xls' };
  }

  // Leer workbook
  let workbook: XLSX.WorkBook;
  try {
    const fileBuffer = fs.readFileSync(filePath);
    workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  } catch (err: any) {
    console.error('[EXCEL IMPORT] Error al leer archivo:', err);
    return { success: false, error: `No se pudo leer el archivo: ${err?.message || err || 'Error desconocido'}. Verifica que sea un Excel .xlsx válido.` };
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return { success: false, error: 'El archivo Excel no contiene hojas' };
  }

  const sheet = workbook.Sheets[sheetName];
  const rawData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  if (!rawData || rawData.length === 0) {
    return { success: false, error: 'El archivo está vacío' };
  }

  // Detectar columnas desde la primera fila
  const headers = Object.keys(rawData[0]);
  const colMap = detectColumn(headers);

  if (colMap.name === undefined) {
    return {
      success: false,
      error: `No se encontró una columna de "Nombre". Columnas detectadas: ${headers.join(', ')}.
Columnas esperadas: nombre, producto, descripción, precio, costo, stock, categoría, código de barras.`,
    };
  }

  const imported: any[] = [];
  const skipped: Array<{ row: number; reason: string }> = [];
  const errors: Array<{ row: number; error: string }> = [];

  const parseValue = (val: unknown): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const cleaned = val.replace(/[^0-9.,-]/g, '').replace(',', '.');
      const num = parseFloat(cleaned);
      return isNaN(num) ? 0 : num;
    }
    return 0;
  };

  const doImport = db.transaction(() => {
    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      const rowNum = i + 2; // +2 porque fila 1 es header, Excel es 1-indexed

      try {
        const rawName = String(row[headers[colMap.name]] || '').trim();
        if (!rawName) {
          skipped.push({ row: rowNum, reason: 'Nombre vacío' });
          continue;
        }

        const productData: Record<string, any> = {
          name: rawName,
          price: colMap.price !== undefined ? parseValue(row[headers[colMap.price]]) : 0,
          cost: colMap.cost !== undefined ? parseValue(row[headers[colMap.cost]]) : 0,
          stock: colMap.stock !== undefined ? Math.round(parseValue(row[headers[colMap.stock]])) : 0,
          category: colMap.category !== undefined ? String(row[headers[colMap.category]] || '').trim() : '',
          barcode: colMap.barcode !== undefined ? String(row[headers[colMap.barcode]] || '').trim() : '',
          min_stock: colMap.min_stock !== undefined ? Math.round(parseValue(row[headers[colMap.min_stock]])) : 5,
        };

        const parsed = excelProductSchema.parse(productData);

        // Verificar si ya existe por nombre o código de barras
        const existing = parsed.barcode
          ? db.prepare('SELECT id FROM products WHERE (name = ? OR barcode = ?) AND active = 1').get(parsed.name, parsed.barcode)
          : db.prepare('SELECT id FROM products WHERE name = ? AND active = 1').get(parsed.name);

        // Sincronizar categoría con la tabla categories si no existe
        if (parsed.category) {
          const existingCat = db.prepare('SELECT id FROM categories WHERE name = ? AND active = 1').get(parsed.category);
          if (!existingCat) {
            db.prepare('INSERT INTO categories (name) VALUES (?)').run(parsed.category);
          }
        }

        if (existing) {
          // Actualizar existente
          db.prepare(`UPDATE products SET price=?, cost=?, stock=?, category=?, barcode=?, min_stock=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND active=1`)
            .run(parsed.price, parsed.cost, parsed.stock, parsed.category, parsed.barcode, parsed.min_stock, (existing as any).id);
          imported.push({ row: rowNum, name: parsed.name, action: 'actualizado' });
        } else {
          // Insertar nuevo
          db.prepare(
            'INSERT INTO products (name, price, cost, stock, category, barcode, min_stock) VALUES (?, ?, ?, ?, ?, ?, ?)'
          ).run(parsed.name, parsed.price, parsed.cost, parsed.stock, parsed.category, parsed.barcode, parsed.min_stock);
          imported.push({ row: rowNum, name: parsed.name, action: 'creado' });
        }
      } catch (err: any) {
        if (err instanceof z.ZodError) {
          const msgs = err.issues.map(e => `${e.path.join('.')}: ${e.message}`).join('; ');
          errors.push({ row: rowNum, error: msgs });
        } else {
          errors.push({ row: rowNum, error: err.message || 'Error desconocido' });
        }
      }
    }
  });

  try {
    doImport();
  } catch (err: any) {
    return { success: false, error: `Error al importar: ${err.message}` };
  }

  auditLog('Importar Excel', `Importó ${imported.length} productos desde Excel (${errors.length} errores, ${skipped.length} saltados)`);

  return {
    success: true,
    imported: imported.length,
    updated: imported.filter(i => i.action === 'actualizado').length,
    created: imported.filter(i => i.action === 'creado').length,
    skipped: skipped.length,
    errors: errors.length,
    details: { imported, skipped, errors },
  };
}));

// ═══════════════════════════════════════════════════════════
// PRODUCTOS — SINCRONIZAR CATEGORÍAS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:products:syncCategories', handleError(async () => {
  const productCategories = db.prepare(
    "SELECT DISTINCT category FROM products WHERE active = 1 AND category != '' AND category IS NOT NULL"
  ).all() as Array<{ category: string }>;

  let created = 0;
  let skipped = 0;

  for (const { category } of productCategories) {
    const existing = db.prepare('SELECT id FROM categories WHERE name = ? AND active = 1').get(category);
    if (!existing) {
      db.prepare('INSERT INTO categories (name) VALUES (?)').run(category);
      created++;
    } else {
      skipped++;
    }
  }

  auditLog('Sincronizar categorías', `Sincronizó ${created + skipped} categorías (${created} nuevas, ${skipped} existentes)`);

  return { success: true, created, skipped, total: productCategories.length };
}));

// ═══════════════════════════════════════════════════════════
// CLIENTES
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:clients:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit
    ? 'SELECT * FROM clients WHERE active = 1 ORDER BY name LIMIT ? OFFSET ?'
    : 'SELECT * FROM clients WHERE active = 1 ORDER BY name';
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:clients:getById', handleError(async (_, id) => {
  return db.prepare('SELECT * FROM clients WHERE id = ? AND active = 1').get(id);
}));

ipcMain.handle('db:clients:create', handleError(async (_, data) => {
  const parsed = clientSchema.parse(data);
  const result = db.prepare(
    'INSERT INTO clients (name, phone, email, document, total_debt, total_purchases) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(parsed.name, parsed.phone, parsed.email, parsed.document, parsed.total_debt, parsed.total_purchases);
  auditLog('Crear cliente', `Creó a "${parsed.name}"`);
  return result.lastInsertRowid;
}));

ipcMain.handle('db:clients:update', handleError(async (_, id, data) => {
  const parsed = clientSchema.partial().parse(data);
  const updates: string[] = [];
  const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);
  const result = db.prepare(`UPDATE clients SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:clients:delete', handleError(async (_, id) => {
  const client = db.prepare('SELECT name FROM clients WHERE id = ? AND active = 1').get(id) as { name: string } | undefined;
  if (!client) return { success: false, error: 'Cliente no encontrado' };
  db.prepare('UPDATE clients SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar cliente', `Desactivó a "${client.name}"`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// VENTAS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:sales:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit
    ? `SELECT s.*, c.name as client_name, e.name as employee_name,
       (SELECT COALESCE(SUM(quantity), 0) FROM sale_items WHERE sale_id = s.id) as items_count
     FROM sales s LEFT JOIN clients c ON s.client_id = c.id LEFT JOIN employees e ON s.employee_id = e.id
     WHERE s.active = 1 ORDER BY s.date DESC, s.id DESC LIMIT ? OFFSET ?`
    : `SELECT s.*, c.name as client_name, e.name as employee_name,
       (SELECT COALESCE(SUM(quantity), 0) FROM sale_items WHERE sale_id = s.id) as items_count
     FROM sales s LEFT JOIN clients c ON s.client_id = c.id LEFT JOIN employees e ON s.employee_id = e.id
     WHERE s.active = 1 ORDER BY s.date DESC, s.id DESC`;
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:sales:getById', handleError(async (_, id) => {
  const sale = db.prepare(
    `SELECT s.*, c.name as client_name, e.name as employee_name FROM sales s
     LEFT JOIN clients c ON s.client_id = c.id LEFT JOIN employees e ON s.employee_id = e.id
     WHERE s.id = ? AND s.active = 1`
  ).get(id) as Record<string, unknown> | undefined;
  if (!sale) return null;
  const items = db.prepare(
    'SELECT si.*, p.name as product_name FROM sale_items si JOIN products p ON si.product_id = p.id WHERE si.sale_id = ?'
  ).all(id);
  return { ...sale, items };
}));

ipcMain.handle('db:sales:create', handleError(async (_, data) => {
  const parsed = saleSchema.parse(data);
  const insertSale = db.transaction((saleData: z.infer<typeof saleSchema>) => {
    // Preparar datos del producto con nombre para el recibo
    const productDetails: Array<{ product_id: number; name: string; quantity: number; price: number; subtotal: number }> = [];
    for (const item of saleData.items) {
      const product = db.prepare('SELECT id, name, price, cost, stock FROM products WHERE id = ? AND active = 1').get(item.product_id) as any;
      if (!product) throw new Error(`Producto ID ${item.product_id} no encontrado`);
      if (product.stock < item.quantity) throw new Error(`Stock insuficiente para "${product.name}"`);
      item.price = product.price;
      item.subtotal = Math.round(product.price * item.quantity * 100) / 100;
      productDetails.push({ product_id: item.product_id, name: product.name, quantity: item.quantity, price: item.price!, subtotal: item.subtotal! });
    }
    const subtotal = Math.round(saleData.items.reduce((sum: number, i: any) => sum + i.subtotal, 0) * 100) / 100;
    const ivaPct = parseFloat((db.prepare("SELECT value FROM settings WHERE key = 'iva_porcentaje'").get() as any)?.value || '0');
    const iva = Math.round(subtotal * ivaPct / 100 * 100) / 100;
    const total = subtotal + iva;

    // 1. Insertar venta
    const result = db.prepare(
      'INSERT INTO sales (date, time, client_id, employee_id, subtotal, iva, total, payment_method, payment_reference, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(saleData.date, saleData.time || '', saleData.client_id, saleData.employee_id, subtotal, iva, total, saleData.payment_method, saleData.payment_reference, saleData.status);
    const saleId = result.lastInsertRowid;

    // 2. Insertar items y actualizar stock
    for (const item of saleData.items) {
      db.prepare('INSERT INTO sale_items (sale_id, product_id, quantity, price, subtotal) VALUES (?, ?, ?, ?, ?)').run(saleId, item.product_id, item.quantity, item.price, item.subtotal);
      db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(item.quantity, item.product_id);
    }

    // 3. Generar recibo automático
    const business = db.prepare('SELECT * FROM business LIMIT 1').get() as any || {};
    // Resolver employee_id desde la sesión actual (por nombre coincidente)
    let employeeName = currentSession?.name || 'Vendedor';
    if (currentSession) {
      const emp = db.prepare('SELECT id FROM employees WHERE name = ? AND active = 1').get(currentSession.name) as any;
      if (emp) saleData.employee_id = emp.id;
    }
    const nextRow = db.prepare("SELECT value FROM settings WHERE key = 'recibo_secuencial'").get() as any;
    const nextNum = nextRow ? parseInt(nextRow.value, 10) + 1 : 1;
    db.prepare("UPDATE settings SET value = ? WHERE key = 'recibo_secuencial'").run(String(nextNum));
    const reciboNum = `001-001-${String(nextNum).padStart(6, '0')}`;
    const now = new Date();
    const reciboId = `RCP-${saleId}-${Date.now()}`;

    const productosJSON = JSON.stringify(productDetails.map(p => ({
      name: p.name,
      quantity: p.quantity,
      price: p.price,
      subtotal: p.subtotal,
    })));

    db.prepare(`INSERT INTO recibos (id, numero, fecha, fecha_raw, hora, cliente, productos, subtotal, iva, total, metodo_pago, vendedor, negocio_nombre, negocio_ruc)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      reciboId,
      reciboNum,
      saleData.date,
      new Date(saleData.date).toISOString(),
      saleData.time || now.toLocaleTimeString(),
      'Consumidor Final',
      productosJSON,
      subtotal, iva, total,
      saleData.payment_method,
      employeeName,
      business.name || 'DAJHO',
      business.ruc || ''
    );

    return { saleId, total, reciboNum };
  });
  const { saleId, total, reciboNum } = insertSale(parsed);
  auditLog('Registrar venta', `Venta #${saleId} por $${total} - Recibo ${reciboNum}`);
  return { success: true, data: { saleId, total, reciboNum } };
}));

ipcMain.handle('db:sales:getByDate', handleError(async (_, date, limit?: number, offset?: number) => {
  const query = limit
    ? `SELECT s.*, c.name as client_name FROM sales s LEFT JOIN clients c ON s.client_id = c.id WHERE s.date = ? AND s.active = 1 ORDER BY s.id DESC LIMIT ? OFFSET ?`
    : `SELECT s.*, c.name as client_name FROM sales s LEFT JOIN clients c ON s.client_id = c.id WHERE s.date = ? AND s.active = 1 ORDER BY s.id DESC`;
  return limit ? db.prepare(query).all(date, limit, offset || 0) : db.prepare(query).all(date);
}));

ipcMain.handle('db:sales:getByDateRange', handleError(async (_, start, end, limit?: number, offset?: number) => {
  const query = limit
    ? `SELECT s.*, c.name as client_name FROM sales s LEFT JOIN clients c ON s.client_id = c.id WHERE s.date BETWEEN ? AND ? AND s.active = 1 ORDER BY s.date DESC LIMIT ? OFFSET ?`
    : `SELECT s.*, c.name as client_name FROM sales s LEFT JOIN clients c ON s.client_id = c.id WHERE s.date BETWEEN ? AND ? AND s.active = 1 ORDER BY s.date DESC`;
  return limit ? db.prepare(query).all(start, end, limit, offset || 0) : db.prepare(query).all(start, end);
}));

ipcMain.handle('db:sales:delete', handleError(async (_, id: number) => {
  const deleteSale = db.transaction((saleId: number) => {
    const sale = db.prepare('SELECT id FROM sales WHERE id = ? AND active = 1').get(saleId) as { id: number } | undefined;
    if (!sale) throw new Error('Venta no encontrada');
    const items = db.prepare('SELECT product_id, quantity FROM sale_items WHERE sale_id = ?').all(saleId) as Array<{ product_id: number; quantity: number }>;
    for (const item of items) {
      db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(item.quantity, item.product_id);
    }
    db.prepare('UPDATE sales SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(saleId);
  });
  deleteSale(id);
  auditLog('Anular venta', `Anuló venta #${id}`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// EMPLEADOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:employees:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit ? 'SELECT * FROM employees WHERE active = 1 ORDER BY name LIMIT ? OFFSET ?' : 'SELECT * FROM employees WHERE active = 1 ORDER BY name';
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:employees:getById', handleError(async (_, id) => {
  return db.prepare('SELECT * FROM employees WHERE id = ? AND active = 1').get(id);
}));

ipcMain.handle('db:employees:create', handleError(async (_, data) => {
  const parsed = employeeSchema.parse(data);
  const result = db.prepare(
    'INSERT INTO employees (name, phone, email, role, status, hire_date, salary, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(parsed.name, parsed.phone, parsed.email, parsed.role, parsed.status, parsed.hire_date, parsed.salary, parsed.notes);
  auditLog('Crear empleado', `Creó a "${parsed.name}"`);
  return result.lastInsertRowid;
}));

ipcMain.handle('db:employees:update', handleError(async (_, id, data) => {
  const parsed = employeeSchema.partial().parse(data);
  const updates: string[] = []; const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  updates.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id);
  const result = db.prepare(`UPDATE employees SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:employees:delete', handleError(async (_, id) => {
  const emp = db.prepare('SELECT name FROM employees WHERE id = ? AND active = 1').get(id) as { name: string } | undefined;
  if (!emp) return { success: false, error: 'Empleado no encontrado' };
  db.prepare('UPDATE employees SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar empleado', `Desactivó a "${emp.name}"`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// PROVEEDORES
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:suppliers:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit ? 'SELECT * FROM suppliers WHERE active = 1 ORDER BY name LIMIT ? OFFSET ?' : 'SELECT * FROM suppliers WHERE active = 1 ORDER BY name';
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:suppliers:getById', handleError(async (_, id) => {
  return db.prepare('SELECT * FROM suppliers WHERE id = ? AND active = 1').get(id);
}));

ipcMain.handle('db:suppliers:create', handleError(async (_, data) => {
  const parsed = supplierSchema.parse(data);
  const result = db.prepare(
    'INSERT INTO suppliers (name, phone, contact_person, city, address, products_type, notes, total_purchases, total_pending, last_purchase) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(parsed.name, parsed.phone, parsed.contact_person, parsed.city, parsed.address, parsed.products_type, parsed.notes, parsed.total_purchases, parsed.total_pending, parsed.last_purchase);
  auditLog('Crear proveedor', `Creó a "${parsed.name}"`);
  return result.lastInsertRowid;
}));

ipcMain.handle('db:suppliers:update', handleError(async (_, id, data) => {
  const parsed = supplierSchema.partial().parse(data);
  const updates: string[] = []; const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  updates.push('updated_at = CURRENT_TIMESTAMP'); params.push(id);
  const result = db.prepare(`UPDATE suppliers SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  auditLog('Actualizar proveedor', `Actualizó proveedor ID: ${id}`);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:suppliers:delete', handleError(async (_, id) => {
  const sup = db.prepare('SELECT name FROM suppliers WHERE id = ? AND active = 1').get(id) as { name: string } | undefined;
  if (!sup) return { success: false, error: 'Proveedor no encontrado' };
  db.prepare('UPDATE suppliers SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar proveedor', `Desactivó a "${sup.name}"`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// GASTOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:expenses:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit ? 'SELECT * FROM expenses WHERE active = 1 ORDER BY date DESC LIMIT ? OFFSET ?' : 'SELECT * FROM expenses WHERE active = 1 ORDER BY date DESC';
  return limit ? db.prepare(query).all(limit, offset || 0) : db.prepare(query).all();
}));

ipcMain.handle('db:expenses:getById', handleError(async (_, id: number) => {
  return db.prepare('SELECT * FROM expenses WHERE id = ? AND active = 1').get(id);
}));

ipcMain.handle('db:expenses:create', handleError(async (_, data) => {
  const parsed = expenseSchema.parse(data);
  const result = db.prepare(
    'INSERT INTO expenses (date, category, description, amount, payment_method, supplier_id, city, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(parsed.date, parsed.category, parsed.description, parsed.amount, parsed.payment_method, parsed.supplier_id, parsed.city, parsed.notes);
  auditLog('Registrar gasto', `Gasto "${parsed.description}" $${parsed.amount}`);
  return result.lastInsertRowid;
}));

ipcMain.handle('db:expenses:update', handleError(async (_, id, data) => {
  const parsed = expenseSchema.partial().parse(data);
  const updates: string[] = []; const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  params.push(id);
  const result = db.prepare(`UPDATE expenses SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:expenses:delete', handleError(async (_, id) => {
  const exp = db.prepare('SELECT description FROM expenses WHERE id = ? AND active = 1').get(id) as { description: string } | undefined;
  if (!exp) return { success: false, error: 'Gasto no encontrado' };
  db.prepare('UPDATE expenses SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar gasto', `Desactivó "${exp.description}"`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// CATEGORÍAS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:categories:getAll', handleError(async () => {
  return db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY name').all();
}));

ipcMain.handle('db:categories:create', handleError(async (_, data) => {
  const parsed = categorySchema.parse(data);
  const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(parsed.name);
  auditLog('Crear categoría', `Creó "${parsed.name}"`);
  return result.lastInsertRowid;
}));

ipcMain.handle('db:categories:update', handleError(async (_, id, data) => {
  const parsed = categorySchema.partial().parse(data);
  const updates: string[] = []; const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  params.push(id);
  const result = db.prepare(`UPDATE categories SET ${updates.join(', ')} WHERE id = ? AND active = 1`).run(...params);
  auditLog('Actualizar categoría', `Actualizó categoría ID: ${id}`);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:categories:delete', handleError(async (_, id) => {
  const cat = db.prepare('SELECT name FROM categories WHERE id = ? AND active = 1').get(id) as { name: string } | undefined;
  if (!cat) return { success: false, error: 'Categoría no encontrada' };
  db.prepare('UPDATE categories SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  auditLog('Desactivar categoría', `Desactivó "${cat.name}"`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// CONTABILIDAD — PLAN DE CUENTAS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:accounting:accounts:getAll', handleError(async () => {
  const accounts = db.prepare('SELECT * FROM accounting_accounts WHERE is_active = 1 ORDER BY code').all() as AccountingAccount[];
  const map = new Map<number, AccountingAccount>();
  const roots: AccountingAccount[] = [];
  for (const acct of accounts) map.set(acct.id, { ...acct, children: [] });
  for (const acct of accounts) {
    const node = map.get(acct.id)!;
    if (acct.parent_id && map.has(acct.parent_id)) map.get(acct.parent_id)!.children!.push(node);
    else if (!acct.parent_id) roots.push(node);
  }
  return { accounts, tree: roots };
}));

ipcMain.handle('db:accounting:accounts:create', handleError(async (_, data) => {
  const parsed = accountSchema.parse(data);
  const existing = db.prepare('SELECT id FROM accounting_accounts WHERE code = ?').get(parsed.code);
  if (existing) return { success: false, error: `El código "${parsed.code}" ya existe` };
  let level = 1;
  if (parsed.parent_id) {
    const parent = db.prepare('SELECT level FROM accounting_accounts WHERE id = ?').get(parsed.parent_id) as { level: number } | undefined;
    if (parent) level = parent.level + 1;
  }
  const result = db.prepare('INSERT INTO accounting_accounts (code, name, type, parent_id, level) VALUES (?, ?, ?, ?, ?)')
    .run(parsed.code, parsed.name, parsed.type, parsed.parent_id, level);
  auditLog('Crear cuenta contable', `Creó "${parsed.code} - ${parsed.name}"`);
  return { success: true, id: result.lastInsertRowid };
}));

ipcMain.handle('db:accounting:accounts:update', handleError(async (_, id: number, data) => {
  const parsed = accountSchema.partial().parse(data);
  const updates: string[] = []; const params: any[] = [];
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== undefined) { updates.push(`${key} = ?`); params.push(value); }
  }
  if (updates.length === 0) return { success: true };
  updates.push('updated_at = CURRENT_TIMESTAMP'); params.push(id);
  const result = db.prepare(`UPDATE accounting_accounts SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:accounting:accounts:delete', handleError(async (_, id: number) => {
  const children = db.prepare('SELECT COUNT(*) as count FROM accounting_accounts WHERE parent_id = ? AND is_active = 1').get(id) as { count: number };
  if (children.count > 0) return { success: false, error: 'Tiene cuentas hijas activas' };
  const movements = db.prepare('SELECT COUNT(*) as count FROM accounting_entry_details WHERE account_id = ?').get(id) as { count: number };
  if (movements.count > 0) return { success: false, error: 'Tiene movimientos contables' };
  db.prepare('UPDATE accounting_accounts SET is_active = 0 WHERE id = ?').run(id);
  auditLog('Eliminar cuenta contable', `Eliminó cuenta ID: ${id}`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// CONTABILIDAD — PERÍODOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:accounting:periods:getAll', handleError(async () => {
  return db.prepare('SELECT * FROM accounting_periods ORDER BY year DESC, month DESC').all();
}));

ipcMain.handle('db:accounting:periods:open', handleError(async (_, id: number) => {
  db.prepare('UPDATE accounting_periods SET is_open = 1, is_closed = 0, closed_at = NULL, closed_by = NULL WHERE id = ?').run(id);
  auditLog('Abrir período', `Abrió período ID: ${id}`);
  return { success: true };
}));

ipcMain.handle('db:accounting:periods:close', handleError(async (_, id: number) => {
  db.prepare('UPDATE accounting_periods SET is_open = 0, is_closed = 1, closed_at = CURRENT_TIMESTAMP, closed_by = ? WHERE id = ?')
    .run(currentSession?.id || null, id);
  auditLog('Cerrar período', `Cerró período ID: ${id}`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// CONTABILIDAD — ASIENTOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:accounting:entries:getAll', handleError(async (_, limit: number = 50, offset: number = 0, periodId?: number) => {
  let entries: any[];
  let total: number;
  if (periodId) {
    entries = db.prepare(`
      SELECT e.*, u.name as created_by_name, p.name as period_name FROM accounting_entries e
      LEFT JOIN users u ON e.created_by = u.id LEFT JOIN accounting_periods p ON e.period_id = p.id
      WHERE e.period_id = ? ORDER BY e.date DESC, e.id DESC LIMIT ? OFFSET ?
    `).all(periodId, limit, offset);
    total = (db.prepare('SELECT COUNT(*) as count FROM accounting_entries WHERE period_id = ?').get(periodId) as { count: number }).count;
  } else {
    entries = db.prepare(`
      SELECT e.*, u.name as created_by_name, p.name as period_name FROM accounting_entries e
      LEFT JOIN users u ON e.created_by = u.id LEFT JOIN accounting_periods p ON e.period_id = p.id
      ORDER BY e.date DESC, e.id DESC LIMIT ? OFFSET ?
    `).all(limit, offset);
    total = (db.prepare('SELECT COUNT(*) as count FROM accounting_entries').get() as { count: number }).count;
  }
  return { entries, total };
}));

ipcMain.handle('db:accounting:entries:getById', handleError(async (_, id: number) => {
  const entry = db.prepare(`
    SELECT e.*, u.name as created_by_name, p.name as period_name FROM accounting_entries e
    LEFT JOIN users u ON e.created_by = u.id LEFT JOIN accounting_periods p ON e.period_id = p.id
    WHERE e.id = ?
  `).get(id) as AccountingEntry | undefined;
  if (!entry) return null;
  const details = db.prepare(`
    SELECT d.*, a.code as account_code, a.name as account_name
    FROM accounting_entry_details d JOIN accounting_accounts a ON d.account_id = a.id
    WHERE d.entry_id = ?
  `).all(id) as AccountingEntryDetail[];
  return { ...entry, details };
}));

ipcMain.handle('db:accounting:entries:create', handleError(async (_, data) => {
  const parsed = entrySchema.parse(data);
  if (!currentSession) return { success: false, error: 'No hay sesión activa' };

  const totalDebit = Math.round(parsed.details.reduce((sum, d) => sum + d.debit, 0) * 100) / 100;
  const totalCredit = Math.round(parsed.details.reduce((sum, d) => sum + d.credit, 0) * 100) / 100;

  if (totalDebit !== totalCredit) {
    return { success: false, error: `No balanceado: Debe $${totalDebit.toFixed(2)} ≠ Haber $${totalCredit.toFixed(2)}` };
  }
  if (totalDebit === 0) return { success: false, error: 'Debe tener al menos un valor positivo' };

  for (const d of parsed.details) {
    if (d.debit > 0 && d.credit > 0) return { success: false, error: 'Cada línea: solo Debe o Haber, no ambos' };
    if (d.debit === 0 && d.credit === 0) return { success: false, error: 'Cada línea debe tener Debe o Haber' };
    const account = db.prepare('SELECT id, is_active FROM accounting_accounts WHERE id = ?').get(d.account_id) as any;
    if (!account) return { success: false, error: `Cuenta ID ${d.account_id} no encontrada` };
    if (!account.is_active) return { success: false, error: `Cuenta ID ${d.account_id} inactiva` };
  }

  try {
    const result = db.transaction(() => {
      const dateStr = parsed.date.replace(/-/g, '');
      const lastNum = db.prepare("SELECT number FROM accounting_entries WHERE number LIKE ? ORDER BY id DESC LIMIT 1").get(`${dateStr}-%`) as { number: string } | undefined;
      const seq = lastNum ? parseInt(lastNum.number.split('-')[2] || '0', 10) + 1 : 1;
      const number = `${dateStr}-${String(seq).padStart(4, '0')}`;

      let periodId = parsed.period_id;
      if (!periodId) {
        const d = new Date(parsed.date);
        const period = db.prepare('SELECT id FROM accounting_periods WHERE year = ? AND month = ? AND is_open = 1').get(d.getFullYear(), d.getMonth() + 1) as { id: number } | undefined;
        if (!period) throw new Error('No hay período abierto para esta fecha');
        periodId = period.id;
      }

      const entryResult = db.prepare(
        'INSERT INTO accounting_entries (number, date, description, period_id, total_debit, total_credit, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(number, parsed.date, parsed.description, periodId, totalDebit, totalCredit, currentSession!.id);
      const entryId = entryResult.lastInsertRowid;

      const detailStmt = db.prepare('INSERT INTO accounting_entry_details (entry_id, account_id, debit, credit, description) VALUES (?, ?, ?, ?, ?)');
      for (const d of parsed.details) {
        detailStmt.run(entryId, d.account_id, d.debit, d.credit, d.description || '');
      }
      return { entryId, number };
    })();

    auditLog('Crear asiento', `Asiento #${result.number} por $${totalDebit.toFixed(2)}`);
    return { success: true, id: result.entryId, number: result.number };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}));

ipcMain.handle('db:accounting:entries:update', handleError(async (_, id: number, data) => {
  const entry = db.prepare('SELECT status FROM accounting_entries WHERE id = ?').get(id) as { status: string } | undefined;
  if (!entry) return { success: false, error: 'Asiento no encontrado' };
  if (entry.status === 'cancelled') return { success: false, error: 'No se puede modificar un asiento anulado' };
  const parsed = entrySchema.partial().parse(data);
  const updates: string[] = []; const params: any[] = [];
  if (parsed.date !== undefined) { updates.push('date = ?'); params.push(parsed.date); }
  if (parsed.description !== undefined) { updates.push('description = ?'); params.push(parsed.description); }
  if (parsed.period_id !== undefined) { updates.push('period_id = ?'); params.push(parsed.period_id); }
  if (updates.length === 0) return { success: true };
  params.push(id);
  const result = db.prepare(`UPDATE accounting_entries SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  return { success: result.changes > 0 };
}));

ipcMain.handle('db:accounting:entries:delete', handleError(async (_, id: number) => {
  const entry = db.prepare('SELECT number, status FROM accounting_entries WHERE id = ?').get(id) as { number: string; status: string } | undefined;
  if (!entry) return { success: false, error: 'Asiento no encontrado' };
  if (entry.status === 'cancelled') return { success: false, error: 'El asiento ya está anulado' };
  db.prepare('UPDATE accounting_entries SET status = \'cancelled\', cancelled_at = CURRENT_TIMESTAMP, cancelled_by = ? WHERE id = ?')
    .run(currentSession?.id || null, id);
  auditLog('Anular asiento', `Anuló asiento #${entry.number}`);
  return { success: true };
}));

// ═══════════════════════════════════════════════════════════
// CONTABILIDAD — REPORTES
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:accounting:reports:trialBalance', handleError(async (_, periodId?: number) => {
  const filter = periodId ? 'AND e.period_id = ? AND e.status = \'active\'' : 'AND e.status = \'active\'';
  const params = periodId ? [periodId] : [];
  const rows = db.prepare(`
    SELECT a.id as account_id, a.code as account_code, a.name as account_name,
           a.type as account_type, a.level,
           COALESCE(SUM(d.debit), 0) as debit_balance,
           COALESCE(SUM(d.credit), 0) as credit_balance
    FROM accounting_accounts a
    LEFT JOIN accounting_entry_details d ON d.account_id = a.id
    LEFT JOIN accounting_entries e ON d.entry_id = e.id
    WHERE a.is_active = 1 ${filter}
    GROUP BY a.id ORDER BY a.code
  `).all(...params) as TrialBalanceRow[];

  const result = rows.map(row => {
    const netBalance = ['asset', 'expense'].includes(row.account_type)
      ? row.debit_balance - row.credit_balance
      : row.credit_balance - row.debit_balance;
    return { ...row, net_balance: Math.round(netBalance * 100) / 100 };
  });

  const totals = result.reduce((acc, row) => ({
    total_debit: acc.total_debit + row.debit_balance,
    total_credit: acc.total_credit + row.credit_balance,
  }), { total_debit: 0, total_credit: 0 });

  return { rows: result, totals };
}));

ipcMain.handle('db:accounting:reports:incomeStatement', handleError(async (_, periodId?: number) => {
  const filter = periodId ? 'AND e.period_id = ? AND e.status = \'active\'' : 'AND e.status = \'active\'';
  const params = periodId ? [periodId] : [];
  const rows = db.prepare(`
    SELECT a.id as account_id, a.code as account_code, a.name as account_name,
           a.type as account_type, a.level,
           CASE WHEN a.type = 'income' THEN COALESCE(SUM(d.credit - d.debit), 0)
                ELSE COALESCE(SUM(d.debit - d.credit), 0) END as balance
    FROM accounting_accounts a
    LEFT JOIN accounting_entry_details d ON d.account_id = a.id
    LEFT JOIN accounting_entries e ON d.entry_id = e.id
    WHERE a.is_active = 1 AND a.type IN ('income', 'expense') ${filter}
    GROUP BY a.id ORDER BY a.code
  `).all(...params) as IncomeStatementRow[];

  const totalIncome = rows.filter(r => r.account_type === 'income').reduce((s, r) => s + r.balance, 0);
  const totalExpenses = rows.filter(r => r.account_type === 'expense').reduce((s, r) => s + r.balance, 0);
  const netIncome = Math.round((totalIncome - totalExpenses) * 100) / 100;

  return { rows, totalIncome, totalExpenses, netIncome };
}));

ipcMain.handle('db:accounting:reports:balanceSheet', handleError(async (_, periodId?: number) => {
  const filter = periodId ? 'AND e.period_id = ? AND e.status = \'active\'' : 'AND e.status = \'active\'';
  const params = periodId ? [periodId] : [];
  const rows = db.prepare(`
    SELECT a.id as account_id, a.code as account_code, a.name as account_name,
           a.type as account_type, a.level,
           CASE WHEN a.type = 'asset' THEN COALESCE(SUM(d.debit - d.credit), 0)
                WHEN a.type IN ('liability', 'equity') THEN COALESCE(SUM(d.credit - d.debit), 0)
                ELSE 0 END as balance
    FROM accounting_accounts a
    LEFT JOIN accounting_entry_details d ON d.account_id = a.id
    LEFT JOIN accounting_entries e ON d.entry_id = e.id
    WHERE a.is_active = 1 AND a.type IN ('asset', 'liability', 'equity') ${filter}
    GROUP BY a.id ORDER BY a.code
  `).all(...params) as BalanceSheetRow[];

  const totalAssets = rows.filter(r => r.account_type === 'asset').reduce((s, r) => s + r.balance, 0);
  const totalLiabilities = rows.filter(r => r.account_type === 'liability').reduce((s, r) => s + r.balance, 0);
  const totalEquity = rows.filter(r => r.account_type === 'equity').reduce((s, r) => s + r.balance, 0);

  return { rows, totalAssets, totalLiabilities, totalEquity };
}));

ipcMain.handle('db:accounting:reports:ledger', handleError(async (_, accountId: number, periodId?: number) => {
  const filter = periodId ? 'AND e.period_id = ? AND e.status = \'active\'' : 'AND e.status = \'active\'';
  const params: any[] = [accountId];
  if (periodId) params.push(periodId);

  const entries = db.prepare(`
    SELECT e.id, e.date, e.number as entry_number, e.description, d.debit, d.credit
    FROM accounting_entries e JOIN accounting_entry_details d ON d.entry_id = e.id
    WHERE d.account_id = ? ${filter}
    ORDER BY e.date ASC, e.id ASC
  `).all(...params) as LedgerEntry[];

  const account = db.prepare('SELECT * FROM accounting_accounts WHERE id = ?').get(accountId) as AccountingAccount | undefined;
  const isDebitAccount = account && ['asset', 'expense'].includes(account.type);
  let runningBalance = 0;

  const result = entries.map(entry => {
    runningBalance += isDebitAccount ? (entry.debit - entry.credit) : (entry.credit - entry.debit);
    return { ...entry, balance: Math.round(runningBalance * 100) / 100 };
  });

  return { entries: result, account, finalBalance: result.length > 0 ? result[result.length - 1].balance : 0 };
}));

// ═══════════════════════════════════════════════════════════
// AUDITORÍA
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:audit:getLogs', handleError(async (_, limit: number = 100, offset: number = 0) => {
  const logs = db.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ? OFFSET ?').all(limit, offset);
  const total = (db.prepare('SELECT COUNT(*) as count FROM audit_log').get() as { count: number }).count;
  return { logs, total };
}));

// ═══════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:dashboard:summary', handleError(async () => {
  const today = new Date().toISOString().split('T')[0];

  return db.transaction(() => {
    const ventasHoy = db.prepare('SELECT COALESCE(COUNT(*), 0) as count, COALESCE(SUM(total), 0) as total FROM sales WHERE date = ? AND active = 1').get(today) as any;
    const ventasSemana = db.prepare("SELECT date, COALESCE(SUM(total), 0) as total FROM sales WHERE date >= date('now', '-7 days') AND active = 1 GROUP BY date ORDER BY date").all();
    const gastosHoy = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE date = ? AND active = 1').get(today) as any;
    const totalVentas = db.prepare('SELECT COALESCE(SUM(total), 0) as total FROM sales WHERE active = 1').get() as any;
    const totalGastos = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE active = 1').get() as any;
    const totalProductos = db.prepare('SELECT COUNT(*) as count FROM products WHERE active = 1').get() as any;
    const totalClientes = db.prepare('SELECT COUNT(*) as count FROM clients WHERE active = 1').get() as any;
    const totalProveedores = db.prepare('SELECT COUNT(*) as count FROM suppliers WHERE active = 1').get() as any;
    const totalEmpleados = db.prepare('SELECT COUNT(*) as count FROM employees WHERE active = 1').get() as any;
    const deudaClientes = db.prepare('SELECT COALESCE(SUM(total_debt), 0) as total FROM clients WHERE active = 1').get() as any;
    const stockBajo = db.prepare("SELECT COUNT(*) as count FROM products WHERE active = 1 AND stock <= min_stock AND stock > 0").get() as any;
    const sinStock = db.prepare('SELECT COUNT(*) as count FROM products WHERE active = 1 AND stock = 0').get() as any;

    const ventasRecientes = db.prepare(`
      SELECT s.id, s.date, s.total, s.payment_method, c.name as client_name
      FROM sales s LEFT JOIN clients c ON s.client_id = c.id
      WHERE s.active = 1 ORDER BY s.id DESC LIMIT 5
    `).all();

    const productosStockBajo = db.prepare(`
      SELECT id, name, stock, min_stock FROM products WHERE active = 1 AND stock <= min_stock ORDER BY stock ASC LIMIT 10
    `).all();

    return {
      ventasHoy: ventasHoy.total, cantidadVentasHoy: ventasHoy.count, ventasSemana,
      gastosHoy: gastosHoy.total, totalVentas: totalVentas.total, totalGastos: totalGastos.total,
      totalProductos: totalProductos.count, totalClientes: totalClientes.count,
      totalProveedores: totalProveedores.count, totalEmpleados: totalEmpleados.count,
      deudaClientes: deudaClientes.total, stockBajo: stockBajo.count, sinStock: sinStock.count,
      ventasRecientes, productosStockBajo, hayVentasHoy: ventasHoy.count > 0,
    };
  })();
}));

// ═══════════════════════════════════════════════════════════
// BALANCE
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:balance:getTransactions', handleError(async (_, period: 'today' | 'week' | 'month' | 'all' = 'all', limit: number = 50, offset: number = 0) => {
  const today = new Date().toISOString().split('T')[0];
  let dateCondition = '';
  const params: any[] = [];
  if (period === 'today') { dateCondition = 'AND s.date = ?'; params.push(today); }
  else if (period === 'week') { dateCondition = "AND s.date >= date('now', '-7 days')"; }
  else if (period === 'month') { dateCondition = "AND s.date >= date('now', '-1 month')"; }

  const expenseCondition = dateCondition.replace('s.date', 'e.date');
  params.push(limit, offset);

  const sql = `
    SELECT * FROM (
      SELECT s.id, s.date, COALESCE(s.time, '') as time, 'Venta #'||s.id as concept, 'income' as type, COALESCE(s.total, 0) as amount, 'Ventas' as category
      FROM sales s WHERE s.active = 1 ${dateCondition}
      UNION ALL
      SELECT e.id+1000000, e.date, '', e.description, 'expense' as type, COALESCE(e.amount, 0), COALESCE(e.category, 'Gastos')
      FROM expenses e WHERE e.active = 1 ${expenseCondition}
    ) ORDER BY date DESC, time DESC, id DESC LIMIT ? OFFSET ?
  `;
  return db.prepare(sql).all(...params);
}));

// ═══════════════════════════════════════════════════════════
// CONFIGURACIÓN
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:settings:get', handleError(async (_, key) => {
  const result = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return result ? result.value : null;
}));

ipcMain.handle('db:settings:set', handleError(async (_, key, value) => {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?').run(key, value, value);
  auditLog('Configuración', `Cambió "${key}"`);
  return { success: true };
}));

ipcMain.handle('db:settings:getAll', handleError(async () => {
  const rows = db.prepare('SELECT * FROM settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const row of rows) settings[row.key] = row.value;
  return settings;
}));

// ═══════════════════════════════════════════════════════════
// RECIBOS
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:recibos:getAll', handleError(async (_, limit?: number, offset?: number) => {
  const query = limit
    ? 'SELECT * FROM recibos ORDER BY fecha_raw DESC, created_at DESC LIMIT ? OFFSET ?'
    : 'SELECT * FROM recibos ORDER BY fecha_raw DESC, created_at DESC';
  const params = limit ? [limit, offset || 0] : [];
  return (db.prepare(query).all(...params) as any[]).map(r => ({ ...r, productos: typeof r.productos === 'string' ? JSON.parse(r.productos) : r.productos }));
}));

ipcMain.handle('db:recibos:getById', handleError(async (_, id: string) => {
  const row = db.prepare('SELECT * FROM recibos WHERE id = ?').get(id) as any;
  if (!row) return null;
  return { ...row, productos: typeof row.productos === 'string' ? JSON.parse(row.productos) : row.productos };
}));

ipcMain.handle('db:recibos:save', handleError(async (_, recibo: any) => {
  const parsed = reciboSchema.parse(recibo);
  const safeId = parsed.id || `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`INSERT INTO recibos (id, numero, fecha, fecha_raw, hora, cliente, productos, subtotal, iva, total, metodo_pago, vendedor, negocio_nombre, negocio_ruc)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    safeId, parsed.numero || `R-${Date.now()}`, parsed.fecha || new Date().toLocaleDateString(),
    parsed.fechaRaw || new Date().toISOString(), parsed.hora || new Date().toLocaleTimeString(),
    parsed.cliente, JSON.stringify(parsed.productos || []), parsed.subtotal, parsed.iva, parsed.total,
    parsed.metodoPago, parsed.vendedor, parsed.negocioNombre, parsed.negocioRuc
  );
  return { success: true };
}));

ipcMain.handle('db:recibos:search', handleError(async (_, query: string, limit?: number, offset?: number) => {
  const q = `%${query.toLowerCase()}%`;
  const sql = limit
    ? `SELECT * FROM recibos WHERE LOWER(cliente) LIKE ? OR LOWER(numero) LIKE ? OR LOWER(vendedor) LIKE ? ORDER BY fecha_raw DESC, created_at DESC LIMIT ? OFFSET ?`
    : `SELECT * FROM recibos WHERE LOWER(cliente) LIKE ? OR LOWER(numero) LIKE ? OR LOWER(vendedor) LIKE ? ORDER BY fecha_raw DESC, created_at DESC`;
  const params = limit ? [q, q, q, limit, offset || 0] : [q, q, q];
  return (db.prepare(sql).all(...params) as any[]).map(r => ({ ...r, productos: typeof r.productos === 'string' ? JSON.parse(r.productos) : r.productos }));
}));

ipcMain.handle('db:recibos:delete', handleError(async (_, id: string) => {
  return { success: db.prepare('UPDATE recibos SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(id).changes > 0 };
}));

ipcMain.handle('db:recibos:nextNumero', handleError(async () => {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'recibo_secuencial'").get() as { value: string } | undefined;
  const current = row ? parseInt(row.value, 10) : 0;
  const next = current + 1;
  db.prepare("UPDATE settings SET value = ? WHERE key = 'recibo_secuencial'").run(String(next));
  return `001-001-${String(next).padStart(6, '0')}`;
}));

// ═══════════════════════════════════════════════════════════
// SISTEMA
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:system:getDbPath', handleError(async () => {
  const { dbPath } = await import('./database.js');
  return dbPath;
}));

ipcMain.handle('db:system:getBusinessType', handleError(async () => 'tienda'));

// ═══════════════════════════════════════════════════════════
// UTILIDADES
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:utils:validatePermission', handleError(async (_, channel: string, userRole: string) => {
  return { allowed: validatePermission(channel, userRole) };
}));

ipcMain.handle('db:utils:getPermissionsMap', handleError(async () => HANDLER_PERMISSIONS));

ipcMain.handle('db:utils:verifyPassword', handleError(async (_, password: string) => {
  if (!currentSession) return { valid: false, error: 'No hay sesión activa' };
  const user = db.prepare('SELECT password FROM users WHERE id = ?').get(currentSession.id) as { password: string } | undefined;
  if (!user) return { valid: false, error: 'Usuario no encontrado' };
  let match = false;
  if (user.password.startsWith('$2')) match = bcrypt.compareSync(password, user.password);
  else match = (password === user.password);
  return { valid: match };
}));

// ═══════════════════════════════════════════════════════════
// BACKUP
// ═══════════════════════════════════════════════════════════

ipcMain.handle('db:backup:manual', handleError(async () => {
  const { dbPath: dp } = await import('./database.js');
  const backupPath = dp.replace('.db', '.backup.db');
  db.pragma('wal_checkpoint(TRUNCATE)');
  if (fs.existsSync(dp)) {
    fs.copyFileSync(dp, backupPath);
    return { success: true, path: backupPath };
  }
  return { success: false, error: 'BD no existe' };
}));

ipcMain.handle('db:backup:restore', handleError(async () => {
  const { dbPath: dp } = await import('./database.js');
  const backupPath = dp.replace('.db', '.backup.db');
  if (!fs.existsSync(backupPath)) return { success: false, error: 'No hay backup disponible' };

  // Validar integridad del backup antes de restaurar
  try {
    const { default: Database } = await import('better-sqlite3');
    const checkDb = new Database(backupPath, { readonly: true, fileMustExist: true });
    const integrityRow = checkDb.pragma('integrity_check') as Array<{ integrity_check: string }>;
    checkDb.close();
    if (!integrityRow || integrityRow[0]?.integrity_check !== 'ok') {
      return { success: false, error: 'El backup está corrupto. No se puede restaurar.' };
    }
  } catch (err: any) {
    return { success: false, error: 'El backup no es válido: ' + (err.message || 'Error de integridad') };
  }

  // Backup restore: cerrar BD, copiar archivo, forzar reinicio
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  } catch {}
  fs.copyFileSync(backupPath, dp);
  // No reabrimos la BD aquí — forzamos reinicio de la app
  app.relaunch();
  app.exit(0);
  return { success: true, message: 'Backup restaurado. La app se reiniciará.' };
}));

ipcMain.handle('db:backup:info', handleError(async () => {
  const { dbPath: dp } = await import('./database.js');
  const backupPath = dp.replace('.db', '.backup.db');
  const exists = fs.existsSync(backupPath);
  let size = 0, modified = '';
  if (exists) {
    const stats = fs.statSync(backupPath);
    size = stats.size;
    modified = stats.mtime.toLocaleString('es-ES');
  }
  return { exists, size, modified, mainDbSize: fs.existsSync(dp) ? fs.statSync(dp).size : 0, dbPath: dp };
}));

// ═══════════════════════════════════════════════════════════
// ARCHIVOS
// ═══════════════════════════════════════════════════════════

const ALLOWED_SAVE_EXTENSIONS = new Set(['.xlsx', '.pdf', '.csv', '.txt', '.json']);
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

ipcMain.handle('db:file:saveDialog', handleError(async (_, filename: string, buffer: ArrayBuffer) => {
  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_SAVE_EXTENSIONS.has(ext)) {
    return { success: false, error: `Extensión '${ext}' no permitida` };
  }
  if (!(buffer instanceof ArrayBuffer) && !Buffer.isBuffer(buffer)) {
    return { success: false, error: 'Buffer inválido' };
  }
  if (buffer.byteLength > MAX_FILE_SIZE) {
    return { success: false, error: `Archivo demasiado grande (máx. ${MAX_FILE_SIZE / 1024 / 1024} MB)` };
  }
  const result = await dialog.showSaveDialog({
    title: 'Guardar archivo', defaultPath: filename,
    filters: [
      { name: 'Excel', extensions: ['xlsx'] },
      { name: 'PDF', extensions: ['pdf'] },
      { name: 'CSV', extensions: ['csv'] },
      { name: 'Texto', extensions: ['txt'] },
      { name: 'JSON', extensions: ['json'] },
      { name: 'Todos', extensions: ['*'] },
    ],
  });
  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, Buffer.from(buffer));
    return { success: true };
  }
  return { success: false };
}));

console.log('IPC handlers registrados');
