/**
 * Tests de validación Zod — schemas de ipc-handlers.ts
 * Prueba estados válidos e inválidos para cada schema
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// ═══════════════════════════════════════════════════════════
// ESQUEMAS (replicados de ipc-handlers.ts para testing)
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

const userSchema = z.object({
  name: z.string().min(1, 'Nombre requerido').max(100).trim(),
  username: z.string().min(3, 'Usuario debe tener al menos 3 caracteres').max(50).trim().toLowerCase(),
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Contraseña debe tener al menos 6 caracteres'),
  role: z.enum(['owner', 'employee']).default('employee'),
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

const accountSchema = z.object({
  code: z.string().min(1, 'Código requerido').max(20).trim(),
  name: z.string().min(1, 'Nombre requerido').max(200).trim(),
  type: z.enum(['asset', 'liability', 'equity', 'income', 'expense']),
  parent_id: z.number().int().nullable().optional().default(null),
});

// ═══════════════════════════════════════════════════════════
// TESTS: PRODUCT SCHEMA
// ═══════════════════════════════════════════════════════════

describe('productSchema', () => {
  it('acepta producto válido', () => {
    const result = productSchema.safeParse({
      name: 'Coca Cola 2L',
      price: 3.50,
      cost: 2.00,
      stock: 100,
    });
    expect(result.success).toBe(true);
  });

  it('rechaza producto sin nombre', () => {
    const result = productSchema.safeParse({ price: 3.50, cost: 2.00 });
    expect(result.success).toBe(false);
  });

  it('rechaza precio negativo', () => {
    const result = productSchema.safeParse({ name: 'Test', price: -1, cost: 0 });
    expect(result.success).toBe(false);
  });

  it('rechaza precio cero', () => {
    const result = productSchema.safeParse({ name: 'Test', price: 0, cost: 0 });
    expect(result.success).toBe(false);
  });

  it('rechaza stock negativo', () => {
    const result = productSchema.safeParse({ name: 'Test', price: 10, cost: 5, stock: -1 });
    expect(result.success).toBe(false);
  });

  it('asigna valores por defecto', () => {
    const result = productSchema.parse({ name: 'Test', price: 10, cost: 5 });
    expect(result.stock).toBe(0);
    expect(result.min_stock).toBe(5);
    expect(result.barcode).toBe('');
    expect(result.category).toBe('');
  });

  it('trimea el nombre', () => {
    const result = productSchema.parse({ name: '  Producto  ', price: 10, cost: 5 });
    expect(result.name).toBe('Producto');
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS: CLIENT SCHEMA
// ═══════════════════════════════════════════════════════════

describe('clientSchema', () => {
  it('acepta cliente válido solo con nombre', () => {
    const result = clientSchema.safeParse({ name: 'Juan Pérez' });
    expect(result.success).toBe(true);
  });

  it('rechaza cliente sin nombre', () => {
    const result = clientSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('asigna valores por defecto', () => {
    const result = clientSchema.parse({ name: 'Test' });
    expect(result.total_debt).toBe(0);
    expect(result.total_purchases).toBe(0);
    expect(result.phone).toBe('');
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS: USER SCHEMA
// ═══════════════════════════════════════════════════════════

describe('userSchema', () => {
  it('acepta usuario válido', () => {
    const result = userSchema.safeParse({
      name: 'Admin',
      username: 'admin',
      email: 'admin@test.com',
      password: '123456',
      role: 'owner',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza username menor a 3 caracteres', () => {
    const result = userSchema.safeParse({
      name: 'Test',
      username: 'ab',
      email: 'test@test.com',
      password: '123456',
    });
    expect(result.success).toBe(false);
  });

  it('rechaza email inválido', () => {
    const result = userSchema.safeParse({
      name: 'Test',
      username: 'test',
      email: 'no-email',
      password: '123456',
    });
    expect(result.success).toBe(false);
  });

  it('rechaza contraseña menor a 6 caracteres', () => {
    const result = userSchema.safeParse({
      name: 'Test',
      username: 'test',
      email: 'test@test.com',
      password: '12345',
    });
    expect(result.success).toBe(false);
  });

  it('convierte username a minúsculas', () => {
    const result = userSchema.parse({
      name: 'Test',
      username: 'AdminUser',
      email: 'test@test.com',
      password: '123456',
    });
    expect(result.username).toBe('adminuser');
  });

  it('asigna rol employee por defecto', () => {
    const result = userSchema.parse({
      name: 'Test',
      username: 'test',
      email: 'test@test.com',
      password: '123456',
    });
    expect(result.role).toBe('employee');
  });

  it('rechaza rol inválido', () => {
    const result = userSchema.safeParse({
      name: 'Test',
      username: 'test',
      email: 'test@test.com',
      password: '123456',
      role: 'superadmin',
    });
    expect(result.success).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS: SALE SCHEMA
// ═══════════════════════════════════════════════════════════

describe('saleSchema', () => {
  it('acepta venta válida con items', () => {
    const result = saleSchema.safeParse({
      date: '2026-07-16',
      items: [{ product_id: 1, quantity: 2 }],
    });
    expect(result.success).toBe(true);
  });

  it('rechaza venta sin items', () => {
    const result = saleSchema.safeParse({
      date: '2026-07-16',
      items: [],
    });
    expect(result.success).toBe(false);
  });

  it('rechaza venta sin fecha', () => {
    const result = saleSchema.safeParse({
      items: [{ product_id: 1, quantity: 1 }],
    });
    expect(result.success).toBe(false);
  });

  it('rechaza item con cantidad cero', () => {
    const result = saleSchema.safeParse({
      date: '2026-07-16',
      items: [{ product_id: 1, quantity: 0 }],
    });
    expect(result.success).toBe(false);
  });

  it('asigna Efectivo como método de pago por defecto', () => {
    const result = saleSchema.parse({
      date: '2026-07-16',
      items: [{ product_id: 1, quantity: 1 }],
    });
    expect(result.payment_method).toBe('Efectivo');
    expect(result.status).toBe('completed');
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS: EXPENSE SCHEMA
// ═══════════════════════════════════════════════════════════

describe('expenseSchema', () => {
  it('acepta gasto válido', () => {
    const result = expenseSchema.safeParse({
      date: '2026-07-16',
      category: 'Servicios',
      description: 'Luz eléctrica',
      amount: 150.00,
    });
    expect(result.success).toBe(true);
  });

  it('rechaza gasto sin categoría', () => {
    const result = expenseSchema.safeParse({
      date: '2026-07-16',
      description: 'Test',
      amount: 100,
    });
    expect(result.success).toBe(false);
  });

  it('rechaza monto negativo', () => {
    const result = expenseSchema.safeParse({
      date: '2026-07-16',
      category: 'Test',
      description: 'Test',
      amount: -50,
    });
    expect(result.success).toBe(false);
  });

  it('rechaza monto cero', () => {
    const result = expenseSchema.safeParse({
      date: '2026-07-16',
      category: 'Test',
      description: 'Test',
      amount: 0,
    });
    expect(result.success).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS: CATEGORY SCHEMA
// ═══════════════════════════════════════════════════════════

describe('categorySchema', () => {
  it('acepta categoría válida', () => {
    const result = categorySchema.safeParse({ name: 'Bebidas' });
    expect(result.success).toBe(true);
  });

  it('rechaza categoría vacía', () => {
    const result = categorySchema.safeParse({ name: '' });
    expect(result.success).toBe(false);
  });

  it('trimea el nombre', () => {
    const result = categorySchema.parse({ name: '  Snacks  ' });
    expect(result.name).toBe('Snacks');
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS: ACCOUNT SCHEMA
// ═══════════════════════════════════════════════════════════

describe('accountSchema', () => {
  it('acepta cuenta válida', () => {
    const result = accountSchema.safeParse({
      code: '1.1.01',
      name: 'Caja General',
      type: 'asset',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza tipo de cuenta inválido', () => {
    const result = accountSchema.safeParse({
      code: '1.1.01',
      name: 'Test',
      type: 'invalid',
    });
    expect(result.success).toBe(false);
  });

  it('acepta todos los tipos válidos', () => {
    for (const type of ['asset', 'liability', 'equity', 'income', 'expense'] as const) {
      const result = accountSchema.safeParse({ code: '1', name: 'Test', type });
      expect(result.success).toBe(true);
    }
  });
});
