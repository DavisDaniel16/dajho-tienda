/**
 * security.ts — Módulo de seguridad centralizado
 */

export const HANDLER_PERMISSIONS: Record<string, string[]> = {
  'db:users:create': ['owner'],
  'db:users:update': ['owner'],
  'db:users:delete': ['owner'],
  'db:business:update': ['owner'],
  'db:employees:create': ['owner'],
  'db:employees:update': ['owner'],
  'db:employees:delete': ['owner'],
  'db:products:create': ['owner'],
  'db:products:update': ['owner'],
  'db:products:delete': ['owner'],
  'db:products:updateStock': ['owner'],
  'db:products:importExcel': ['owner'],
  'db:products:syncCategories': ['owner'],
  'db:clients:create': ['owner'],
  'db:clients:update': ['owner'],
  'db:clients:delete': ['owner'],
  'db:sales:create': ['owner', 'employee'],
  'db:sales:delete': ['owner'],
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
  'db:accounting:accounts:update': ['owner'],
  'db:accounting:accounts:delete': ['owner'],
  'db:accounting:entries:create': ['owner'],
  'db:accounting:entries:update': ['owner'],
  'db:accounting:entries:delete': ['owner'],
  'db:accounting:periods:close': ['owner'],
  'db:accounting:periods:open': ['owner'],
  'db:settings:set': ['owner'],
  'db:backup:manual': ['owner'],
  'db:backup:restore': ['owner'],
  'db:recibos:delete': ['owner'],
  'db:audit:getLogs': ['owner'],
  'db:users:unlock': ['owner'],
  'db:users:getLocked': ['owner'],
};

export function validatePermission(channel: string, userRole?: string | null): boolean {
  const requiredRoles = HANDLER_PERMISSIONS[channel];
  if (!requiredRoles) return true;
  if (!userRole) return false;
  return requiredRoles.includes(userRole);
}

// Rate limiting
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const RATE_LIMIT_CONFIG: Record<string, number> = {
  'db:users:login': 5,
  'db:utils:verifyPassword': 5,
  'db:users:create': 5,
  'db:sales:create': 30,
  'db:products:create': 20,
  'db:products:update': 20,
  'db:clients:create': 20,
  'db:recibos:save': 30,
  'db:backup:manual': 2,
  'db:backup:restore': 1,
  default: 120,
};

export function checkRateLimit(channel: string): boolean {
  const now = Date.now();
  const maxRequests = RATE_LIMIT_CONFIG[channel] ?? RATE_LIMIT_CONFIG.default;
  let entry = rateLimitStore.get(channel);

  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + 60_000 };
    rateLimitStore.set(channel, entry);
  }

  entry.count++;
  if (entry.count > maxRequests) {
    if (entry.count === maxRequests + 1) {
      console.warn(`[RATE LIMIT] Canal '${channel}' excedido (${maxRequests}/min)`);
    }
    return false;
  }
  return true;
}

// Limpiar entradas expiradas cada minuto
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetAt) {
      rateLimitStore.delete(key);
    }
  }
}, 60_000);
