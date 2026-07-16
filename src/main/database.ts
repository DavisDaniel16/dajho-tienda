import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';
import fs from 'fs';
import bcrypt from 'bcryptjs';

// Backup al iniciar para proteger contra corrupción de la sesión anterior
function realizarBackup(dbPath: string): void {
  try {
    const backupPath = dbPath.replace('.db', '.backup.db');
    if (fs.existsSync(dbPath)) {
      fs.copyFileSync(dbPath, backupPath);
      console.log('Backup automático creado:', backupPath);
    }
  } catch (err) {
    console.error('Error al crear backup:', err);
  }
}

const userDataPath = app.getPath('userData');
const dbPath = path.join(userDataPath, 'database.db');
const dbDir = path.dirname(dbPath);

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

realizarBackup(dbPath);

let db: Database.Database;

try {
  db = new Database(dbPath);

  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');

  // ═══════════════════════════════════════════════════════════
  // TABLAS DEL NEGOCIO
  // ═══════════════════════════════════════════════════════════

  db.exec(`
    CREATE TABLE IF NOT EXISTS business (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT 'Mi Negocio',
      owner TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      city TEXT,
      ruc TEXT,
      logo TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'employee',
      login_attempts INTEGER DEFAULT 0,
      locked_until DATETIME DEFAULT NULL,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      cost REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      category TEXT,
      size TEXT,
      color TEXT,
      barcode TEXT,
      min_stock INTEGER DEFAULT 5,
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      document TEXT,
      total_debt REAL DEFAULT 0,
      total_purchases REAL DEFAULT 0,
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      role TEXT DEFAULT 'employee',
      status TEXT DEFAULT 'active',
      hire_date DATE,
      salary REAL DEFAULT 0,
      sales_count INTEGER DEFAULT 0,
      notes TEXT,
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      contact_person TEXT,
      city TEXT,
      address TEXT,
      products_type TEXT,
      notes TEXT,
      total_purchases REAL DEFAULT 0,
      total_pending REAL DEFAULT 0,
      last_purchase DATE,
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  // Insertar categorías por defecto si no existen
  const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
  if (categoryCount.count === 0) {
    const defaultCategories = [
      'Gaseosas', 'Aguas y Jugos', 'Cervezas y Licores', 'Snacks',
      'Galletas', 'Dulces y Chocolates', 'Lácteos', 'Pan y Empanadas',
      'Limpieza', 'Aseo Personal', 'Pañales y Pañitos', 'Medicinas',
      'Enlatados', 'Pastas y Arroces', 'Aceites y Condimentos', 'Lácteos y Huevos',
      'Carnes y Embutidos', 'Congelados', 'Otros'
    ];
    const insertCat = db.prepare('INSERT INTO categories (name) VALUES (?)');
    for (const cat of defaultCategories) {
      insertCat.run(cat);
    }
    console.log('Categorías por defecto creadas (tienda)');
  }

  // ═══════════════════════════════════════════════════════════
  // MIGRACIÓN: SOFT DELETE (agregar active + deleted_at a tablas existentes)
  // ═══════════════════════════════════════════════════════════
  const VALID_SOFT_DELETE_TABLES = new Set(['products', 'clients', 'employees', 'suppliers', 'expenses', 'categories', 'sales', 'users', 'recibos']);
  for (const table of VALID_SOFT_DELETE_TABLES) {
    try {
      const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
      if (!cols.some(c => c.name === 'active')) {
        db.exec(`ALTER TABLE "${table}" ADD COLUMN active INTEGER DEFAULT 1`);
        db.exec(`ALTER TABLE "${table}" ADD COLUMN deleted_at DATETIME DEFAULT NULL`);
        console.log(`Soft delete habilitado para: ${table}`);
      }
    } catch (err) {
      console.error(`Error al migrar soft delete en ${table}:`, err);
    }
  }

  // ═══════════════════════════════════════════════════════════
  // TRIGGERS
  // ═══════════════════════════════════════════════════════════

  // Trigger: actualizar updated_at automáticamente en productos
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_products_updated_at
    AFTER UPDATE ON products
    FOR EACH ROW
    BEGIN
      UPDATE products SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END
  `);

  // Trigger: actualizar updated_at automáticamente en clientes
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_clients_updated_at
    AFTER UPDATE ON clients
    FOR EACH ROW
    BEGIN
      UPDATE clients SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END
  `);

  // Trigger: actualizar updated_at automáticamente en empleados
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_employees_updated_at
    AFTER UPDATE ON employees
    FOR EACH ROW
    BEGIN
      UPDATE employees SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END
  `);

  // Trigger: actualizar updated_at automáticamente en proveedores
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_suppliers_updated_at
    AFTER UPDATE ON suppliers
    FOR EACH ROW
    BEGIN
      UPDATE suppliers SET updated_at = CURRENT_TIMESTAMP WHERE id = OLD.id;
    END
  `);

  // Trigger: prevenir DELETE directo en tablas con soft delete
  for (const table of VALID_SOFT_DELETE_TABLES) {
    try {
      db.exec(`
        CREATE TRIGGER IF NOT EXISTS "trg_prevent_hard_delete_${table}"
        BEFORE DELETE ON "${table}"
        FOR EACH ROW
        BEGIN
          SELECT RAISE(ABORT, 'Hard DELETE no permitido en ${table}. Usa soft delete (UPDATE active=0).');
        END
      `);
    } catch (err) {
      console.error(`Error al crear trigger de hard delete en ${table}:`, err);
    }
  }

  // Migración: reemplazar categorías viejas (ropa) por nuevas (tienda general) — solo una vez
  const migrationDone = db.prepare("SELECT COUNT(*) as count FROM settings WHERE key = 'migration_categories_v2'").get() as { count: number };
  if (migrationDone.count === 0) {
    const oldCats = ['Camisas', 'Pantalones', 'Zapatos', 'Polos', 'Chaquetas', 'Vestidos', 'Ropa Interior'];
    const newCats = [
      'Gaseosas', 'Aguas y Jugos', 'Cervezas y Licores', 'Snacks',
      'Galletas', 'Dulces y Chocolates', 'Lácteos', 'Pan y Empanadas',
      'Limpieza', 'Aseo Personal', 'Pañales y Pañitos', 'Medicinas',
      'Enlatados', 'Pastas y Arroces', 'Aceites y Condimentos', 'Lácteos y Huevos',
      'Carnes y Embutidos', 'Congelados', 'Otros'
    ];
    for (const old of oldCats) {
      db.prepare('UPDATE categories SET active = 0, deleted_at = CURRENT_TIMESTAMP WHERE name = ?').run(old);
    }
    for (const cat of newCats) {
      const exists = db.prepare('SELECT COUNT(*) as count FROM categories WHERE name = ?').get(cat) as { count: number };
      if (exists.count === 0) db.prepare('INSERT INTO categories (name) VALUES (?)').run(cat);
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('migration_categories_v2', '1')").run();
    console.log('Categorías migradas: ropa → tienda general');
  }

  // ═══════════════════════════════════════════════════════════
  // TABLAS DE VENTAS
  // ═══════════════════════════════════════════════════════════

  db.exec(`
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date DATE NOT NULL,
      time TEXT,
      client_id INTEGER,
      employee_id INTEGER,
      subtotal REAL DEFAULT 0,
      iva REAL DEFAULT 0,
      total REAL DEFAULT 0,
      payment_method TEXT,
      payment_reference TEXT DEFAULT '',
      status TEXT DEFAULT 'completed',
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES clients(id),
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      subtotal REAL NOT NULL,
      FOREIGN KEY (sale_id) REFERENCES sales(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date DATE NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT,
      supplier_id INTEGER,
      city TEXT,
      notes TEXT,
      business_id INTEGER,
      active INTEGER DEFAULT 1,
      deleted_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
      FOREIGN KEY (business_id) REFERENCES business(id)
    )
  `);

  // ═══════════════════════════════════════════════════════════
  // TABLAS DE CONTABILIDAD
  // ═══════════════════════════════════════════════════════════

  db.exec(`
    CREATE TABLE IF NOT EXISTS accounting_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('asset', 'liability', 'equity', 'income', 'expense')),
      parent_id INTEGER,
      level INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (parent_id) REFERENCES accounting_accounts(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS accounting_periods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),
      name TEXT NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      is_open INTEGER DEFAULT 1,
      is_closed INTEGER DEFAULT 0,
      closed_at DATETIME,
      closed_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (closed_by) REFERENCES users(id),
      UNIQUE(year, month)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS accounting_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT UNIQUE NOT NULL,
      date DATE NOT NULL,
      description TEXT NOT NULL,
      period_id INTEGER,
      total_debit REAL NOT NULL DEFAULT 0,
      total_credit REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'cancelled')),
      reference_type TEXT,
      reference_id INTEGER,
      created_by INTEGER,
      cancelled_at DATETIME,
      cancelled_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (period_id) REFERENCES accounting_periods(id),
      FOREIGN KEY (created_by) REFERENCES users(id),
      FOREIGN KEY (cancelled_by) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS accounting_entry_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL,
      account_id INTEGER NOT NULL,
      debit REAL NOT NULL DEFAULT 0,
      credit REAL NOT NULL DEFAULT 0,
      description TEXT DEFAULT '',
      FOREIGN KEY (entry_id) REFERENCES accounting_entries(id),
      FOREIGN KEY (account_id) REFERENCES accounting_accounts(id)
    )
  `);

  // ═══════════════════════════════════════════════════════════
  // TABLAS DE CONFIGURACIÓN Y AUDITORÍA
  // ═══════════════════════════════════════════════════════════

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL DEFAULT 'Desconocido',
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS recibos (
      id TEXT PRIMARY KEY,
      numero TEXT NOT NULL,
      fecha TEXT NOT NULL,
      fecha_raw TEXT NOT NULL,
      hora TEXT NOT NULL,
      cliente TEXT NOT NULL DEFAULT 'Consumidor Final',
      productos TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL DEFAULT 0,
      iva REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      metodo_pago TEXT NOT NULL DEFAULT 'Efectivo',
      vendedor TEXT NOT NULL DEFAULT 'Vendedor',
      negocio_nombre TEXT NOT NULL DEFAULT '',
      negocio_ruc TEXT NOT NULL DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // ═══════════════════════════════════════════════════════════
  // ÍNDICES
  // ═══════════════════════════════════════════════════════════

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_products_active ON products(active);
    CREATE INDEX IF NOT EXISTS idx_products_active_name ON products(active, name);
    CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date);
    CREATE INDEX IF NOT EXISTS idx_sales_active_date ON sales(active, date);
    CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
    CREATE INDEX IF NOT EXISTS idx_sale_items_product ON sale_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_clients_active_name ON clients(active, name);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE INDEX IF NOT EXISTS idx_employees_active ON employees(active);
    CREATE INDEX IF NOT EXISTS idx_suppliers_active ON suppliers(active);
    CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(active);
    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key);
    CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_id);
    CREATE INDEX IF NOT EXISTS idx_acct_entries_date ON accounting_entries(date DESC);
    CREATE INDEX IF NOT EXISTS idx_acct_entries_period ON accounting_entries(period_id);
    CREATE INDEX IF NOT EXISTS idx_acct_entry_details_entry ON accounting_entry_details(entry_id);
    CREATE INDEX IF NOT EXISTS idx_acct_entry_details_account ON accounting_entry_details(account_id);
    CREATE INDEX IF NOT EXISTS idx_acct_accounts_code ON accounting_accounts(code);
    CREATE INDEX IF NOT EXISTS idx_acct_accounts_type ON accounting_accounts(type);
    CREATE INDEX IF NOT EXISTS idx_acct_periods_dates ON accounting_periods(start_date, end_date);
  `);

  // ═══════════════════════════════════════════════════════════
  // DATOS INICIALES
  // ═══════════════════════════════════════════════════════════

  // Crear usuario propietario si no existe ninguno
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    const hashPw = (pw: string) => bcrypt.hashSync(pw, 10);
    db.exec(`
      INSERT INTO users (name, username, email, password, role) VALUES 
      ('Propietario', 'admin', 'admin@dajho.com', '${hashPw('admin123')}', 'owner')
    `);
    console.log('Usuario administrador creado (admin / admin123)');
  }

  // Migración: hashear contraseñas legacy en texto plano
  const plainPwUsers = db.prepare(
    "SELECT id, password FROM users WHERE password NOT LIKE '$2%' AND password IS NOT NULL"
  ).all() as Array<{ id: number; password: string }>;
  if (plainPwUsers.length > 0) {
    const migratePw = db.prepare('UPDATE users SET password = ? WHERE id = ?');
    for (const u of plainPwUsers) {
      migratePw.run(bcrypt.hashSync(u.password, 10), u.id);
    }
    console.log(`Migradas ${plainPwUsers.length} contraseñas a bcrypt`);
  }

  // Settings por defecto
  const defaultSettings: Record<string, string> = {
    iva_porcentaje: '12',
    app_language: 'es',
    recibo_secuencial: '0',
  };
  for (const [key, value] of Object.entries(defaultSettings)) {
    const exists = db.prepare('SELECT COUNT(*) as count FROM settings WHERE key = ?').get(key) as { count: number };
    if (exists.count === 0) {
      db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, value);
    }
  }

  // Insertar plan de cuentas por defecto si no existe
  const accountCount = db.prepare('SELECT COUNT(*) as count FROM accounting_accounts').get() as { count: number };
  if (accountCount.count === 0) {
    const defaultAccounts = [
      { code: '1', name: 'ACTIVO', type: 'asset', level: 1 },
      { code: '1.1', name: 'Caja y Bancos', type: 'asset', level: 2, parent: '1' },
      { code: '1.1.01', name: 'Caja', type: 'asset', level: 3, parent: '1.1' },
      { code: '1.1.02', name: 'Bancos', type: 'asset', level: 3, parent: '1.1' },
      { code: '1.2', name: 'Cuentas por Cobrar', type: 'asset', level: 2, parent: '1' },
      { code: '1.2.01', name: 'Clientes por Cobrar', type: 'asset', level: 3, parent: '1.2' },
      { code: '1.3', name: 'Inventarios', type: 'asset', level: 2, parent: '1' },
      { code: '1.3.01', name: 'Inventario de Mercaderías', type: 'asset', level: 3, parent: '1.3' },
      { code: '1.4', name: 'Activos Fijos', type: 'asset', level: 2, parent: '1' },
      { code: '1.4.01', name: 'Equipos de Cómputo', type: 'asset', level: 3, parent: '1.4' },
      { code: '1.4.02', name: 'Muebles y Enseres', type: 'asset', level: 3, parent: '1.4' },
      { code: '2', name: 'PASIVO', type: 'liability', level: 1 },
      { code: '2.1', name: 'Cuentas por Pagar', type: 'liability', level: 2, parent: '2' },
      { code: '2.1.01', name: 'Proveedores por Pagar', type: 'liability', level: 3, parent: '2.1' },
      { code: '2.2', name: 'Obligaciones Fiscales', type: 'liability', level: 2, parent: '2' },
      { code: '2.2.01', name: 'IVA por Pagar', type: 'liability', level: 3, parent: '2.2' },
      { code: '3', name: 'PATRIMONIO', type: 'equity', level: 1 },
      { code: '3.1', name: 'Capital', type: 'equity', level: 2, parent: '3' },
      { code: '3.1.01', name: 'Capital Social', type: 'equity', level: 3, parent: '3.1' },
      { code: '3.2', name: 'Resultados', type: 'equity', level: 2, parent: '3' },
      { code: '3.2.01', name: 'Utilidades Acumuladas', type: 'equity', level: 3, parent: '3.2' },
      { code: '4', name: 'INGRESOS', type: 'income', level: 1 },
      { code: '4.1', name: 'Ingresos Operacionales', type: 'income', level: 2, parent: '4' },
      { code: '4.1.01', name: 'Ventas', type: 'income', level: 3, parent: '4.1' },
      { code: '4.2', name: 'Otros Ingresos', type: 'income', level: 2, parent: '4' },
      { code: '4.2.01', name: 'Ingresos Varios', type: 'income', level: 3, parent: '4.2' },
      { code: '5', name: 'GASTOS', type: 'expense', level: 1 },
      { code: '5.1', name: 'Costo de Ventas', type: 'expense', level: 2, parent: '5' },
      { code: '5.1.01', name: 'Costo de Ventas', type: 'expense', level: 3, parent: '5.1' },
      { code: '5.2', name: 'Gastos Operativos', type: 'expense', level: 2, parent: '5' },
      { code: '5.2.01', name: 'Sueldos y Salarios', type: 'expense', level: 3, parent: '5.2' },
      { code: '5.2.02', name: 'Arriendo', type: 'expense', level: 3, parent: '5.2' },
      { code: '5.2.03', name: 'Servicios Básicos', type: 'expense', level: 3, parent: '5.2' },
      { code: '5.2.04', name: 'Publicidad', type: 'expense', level: 3, parent: '5.2' },
      { code: '5.2.05', name: 'Transporte', type: 'expense', level: 3, parent: '5.2' },
      { code: '5.2.06', name: 'Otros Gastos', type: 'expense', level: 3, parent: '5.2' },
    ];

    const insertAcct = db.prepare(
      'INSERT INTO accounting_accounts (code, name, type, parent_id, level) VALUES (?, ?, ?, (SELECT id FROM accounting_accounts WHERE code = ?), ?)'
    );
    for (const acct of defaultAccounts) {
      if (acct.level === 1) {
        db.prepare('INSERT INTO accounting_accounts (code, name, type, level) VALUES (?, ?, ?, ?)')
          .run(acct.code, acct.name, acct.type, acct.level);
      } else {
        insertAcct.run(acct.code, acct.name, acct.type, acct.parent, acct.level);
      }
    }
    console.log('Plan de cuentas contable creado');
  }

  // Crear período contable actual si no existe
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const periodExists = db.prepare(
    'SELECT COUNT(*) as count FROM accounting_periods WHERE year = ? AND month = ?'
  ).get(currentYear, currentMonth) as { count: number };
  if (periodExists.count === 0) {
    const startDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
    const lastDay = new Date(currentYear, currentMonth, 0).getDate();
    const endDate = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    db.prepare(
      'INSERT INTO accounting_periods (year, month, name, start_date, end_date) VALUES (?, ?, ?, ?, ?)'
    ).run(currentYear, currentMonth, `${monthNames[currentMonth - 1]} ${currentYear}`, startDate, endDate);
    console.log(`Período contable creado: ${monthNames[currentMonth - 1]} ${currentYear}`);
  }

  console.log('Base de datos inicializada en:', dbPath);
} catch (error) {
  console.error('Error al inicializar la base de datos:', error);
  db = new Database(':memory:');
  console.log('Usando base de datos en memoria (temporal)');
}

export { db, dbPath };
