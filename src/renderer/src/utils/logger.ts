/**
 * Logger utilitario para el renderer.
 * En producción, los logs de error pueden enviarse a un servicio externo.
 */

const DEV = import.meta.env.DEV;

export const logger = {
  error: (...args: any[]) => {
    if (DEV) console.error(...args);
    // En producción, enviar a servicio de telemetría
  },
  warn: (...args: any[]) => {
    if (DEV) console.warn(...args);
  },
  info: (...args: any[]) => {
    if (DEV) console.info(...args);
  },
};
