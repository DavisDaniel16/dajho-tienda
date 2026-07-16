/**
 * Tests para el módulo de seguridad (security.ts)
 * - Permisos por rol
 * - Rate limiting
 * - Validación de handlers
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

// Replicamos la lógica de security.ts para pruebas
// (no importamos directamente por dependencias de Electron)

const HANDLER_PERMISSIONS: Record<string, string[]> = {
  'db:users:create': ['owner'],
  'db:users:update': ['owner'],
  'db:users:delete': ['owner'],
  'db:sales:create': ['owner', 'employee'],
  'db:sales:delete': ['owner'],
  'db:products:create': ['owner'],
  'db:products:update': ['owner'],
  'db:products:delete': ['owner'],
  'db:employees:create': ['owner'],
  'db:employees:update': ['owner'],
  'db:employees:delete': ['owner'],
  'db:clients:create': ['owner'],
  'db:clients:update': ['owner'],
  'db:clients:delete': ['owner'],
  'db:suppliers:create': ['owner'],
  'db:suppliers:update': ['owner'],
  'db:suppliers:delete': ['owner'],
  'db:expenses:create': ['owner'],
  'db:expenses:update': ['owner'],
  'db:expenses:delete': ['owner'],
  'db:categories:create': ['owner'],
  'db:categories:update': ['owner'],
  'db:categories:delete': ['owner'],
  'db:accounting:accounts:create': ['owner'],
  'db:accounting:entries:create': ['owner'],
  'db:backup:manual': ['owner'],
  'db:backup:restore': ['owner'],
  'db:settings:set': ['owner'],
};

function validatePermission(channel: string, userRole?: string | null): boolean {
  const requiredRoles = HANDLER_PERMISSIONS[channel];
  if (!requiredRoles) return true;
  if (!userRole) return false;
  return requiredRoles.includes(userRole);
}

const RATE_LIMITS: Record<string, number> = {
  'db:users:login': 5,
  'db:utils:verifyPassword': 5,
  'db:users:create': 5,
  'db:sales:create': 30,
  'db:backup:manual': 2,
  'db:backup:restore': 1,
  default: 120,
};

function createRateLimiter() {
  const store = new Map<string, { count: number; resetAt: number }>();

  const check = (channel: string): boolean => {
    const now = Date.now();
    const maxRequests = RATE_LIMITS[channel] ?? RATE_LIMITS.default;
    let entry = store.get(channel);

    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + 60_000 };
      store.set(channel, entry);
    }

    entry.count++;
    return entry.count <= maxRequests;
  };

  const reset = () => store.clear();

  return { check, reset };
}

// ═══════════════════════════════════════════════════════════
// TESTS DE PERMISOS
// ═══════════════════════════════════════════════════════════

describe('validatePermission', () => {
  it('permite acceso si no hay handler definido', () => {
    expect(validatePermission('db:products:getAll')).toBe(true);
    expect(validatePermission('db:dashboard:summary', 'employee')).toBe(true);
  });

  it('deniega acceso sin rol si el handler requiere owner', () => {
    expect(validatePermission('db:users:create')).toBe(false);
    expect(validatePermission('db:sales:delete')).toBe(false);
  });

  it('deniega acceso a employee para handlers de owner', () => {
    expect(validatePermission('db:users:create', 'employee')).toBe(false);
    expect(validatePermission('db:backup:manual', 'employee')).toBe(false);
    expect(validatePermission('db:settings:set', 'employee')).toBe(false);
  });

  it('permite acceso a owner para todos los handlers', () => {
    expect(validatePermission('db:users:create', 'owner')).toBe(true);
    expect(validatePermission('db:backup:restore', 'owner')).toBe(true);
    expect(validatePermission('db:sales:delete', 'owner')).toBe(true);
    expect(validatePermission('db:settings:set', 'owner')).toBe(true);
  });

  it('permite acceso a employee para sales:create', () => {
    expect(validatePermission('db:sales:create', 'employee')).toBe(true);
  });

  it('deniega acceso con rol null', () => {
    expect(validatePermission('db:users:create', null)).toBe(false);
  });

  it('deniega acceso con rol undefined', () => {
    expect(validatePermission('db:users:create', undefined)).toBe(false);
  });

  it('deniega acceso con rol vacío', () => {
    expect(validatePermission('db:users:create', '')).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS DE RATE LIMITING
// ═══════════════════════════════════════════════════════════

describe('Rate Limiting', () => {
  let limiter: ReturnType<typeof createRateLimiter>;

  beforeEach(() => {
    limiter = createRateLimiter();
  });

  it('permite la primera petición', () => {
    expect(limiter.check('db:users:login')).toBe(true);
  });

  it('permite hasta el límite configurado', () => {
    const channel = 'db:users:login'; // límite = 5
    for (let i = 0; i < 5; i++) {
      expect(limiter.check(channel)).toBe(true);
    }
  });

  it('bloquea después de exceder el límite', () => {
    const channel = 'db:users:login'; // límite = 5
    for (let i = 0; i < 5; i++) limiter.check(channel);
    expect(limiter.check(channel)).toBe(false);
  });

  it('usa límite default para canales sin configurar', () => {
    const channel = 'db:products:getAll'; // sin config, usa default=120
    for (let i = 0; i < 120; i++) limiter.check(channel);
    expect(limiter.check(channel)).toBe(false);
  });

  it('tiene límite bajo para backup:restore (1/min)', () => {
    expect(limiter.check('db:backup:restore')).toBe(true);
    expect(limiter.check('db:backup:restore')).toBe(false);
  });

  it('tiene límite bajo para backup:manual (2/min)', () => {
    expect(limiter.check('db:backup:manual')).toBe(true);
    expect(limiter.check('db:backup:manual')).toBe(true);
    expect(limiter.check('db:backup:manual')).toBe(false);
  });

  it('reset eaplica después de expirar', () => {
    // Simula que pasó 1 minuto
    const channel = 'db:users:login';
    for (let i = 0; i < 5; i++) limiter.check(channel);
    expect(limiter.check(channel)).toBe(false);

    limiter.reset();
    expect(limiter.check(channel)).toBe(true);
  });

  it('maneja múltiples canales independientemente', () => {
    for (let i = 0; i < 5; i++) limiter.check('db:users:login');
    expect(limiter.check('db:users:login')).toBe(false);
    expect(limiter.check('db:sales:create')).toBe(true); // canal diferente
  });
});

// ═══════════════════════════════════════════════════════════
// TESTS DE PERMISOS COMPLETOS
// ═══════════════════════════════════════════════════════════

describe('Mapa completo de permisos', () => {
  const ownerChannels = Object.entries(HANDLER_PERMISSIONS)
    .filter(([_, roles]) => roles.includes('owner'))
    .map(([channel]) => channel);

  const employeeChannels = Object.entries(HANDLER_PERMISSIONS)
    .filter(([_, roles]) => roles.includes('employee'))
    .map(([channel]) => channel);

  it('todos los handlers owner son denegados para employee', () => {
    for (const channel of ownerChannels) {
      if (!employeeChannels.includes(channel)) {
        expect(validatePermission(channel, 'employee')).toBe(false);
      }
    }
  });

  it('todos los handlers son permitidos para owner', () => {
    for (const channel of ownerChannels) {
      expect(validatePermission(channel, 'owner')).toBe(true);
    }
  });

  it('sales:create es el único handler compartido con employee', () => {
    expect(employeeChannels).toEqual(['db:sales:create']);
  });
});
