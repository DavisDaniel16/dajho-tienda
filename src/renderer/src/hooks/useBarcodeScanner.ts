import { useEffect, useRef, useCallback } from 'react';

interface BarcodeScannerOptions {
  /** Tiempo máximo entre caracteres para considerar escáner (ms) */
  threshold?: number;
  /** Tecla que finaliza el escaneo (default: Enter) */
  endKey?: string;
  /** Longitud mínima del código */
  minLength?: number;
  /** Callback cuando se escanea un código */
  onScan: (code: string) => void;
  /** Solo escuchar cuando un input específico está enfocado (selector CSS) */
  inputSelector?: string;
}

/**
 * Hook para detectar lecturas de escáner de código de barras.
 * 
 * Los scanners tipo "keyboard wedge" emulan un teclado:
 * escriben los dígitos muy rápido (<30ms por carácter) y finalizan con Enter.
 * 
 * Uso:
 * ```tsx
 * useBarcodeScanner({
 *   onScan: (code) => console.log('Escanearon:', code),
 *   inputSelector: '#barcode-input',
 * });
 * ```
 */
export function useBarcodeScanner({ 
  threshold = 50, 
  endKey = 'Enter', 
  minLength = 3,
  onScan,
  inputSelector,
}: BarcodeScannerOptions) {
  const bufferRef = useRef('');
  const lastTimeRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Si se especificó inputSelector, verificar que el foco esté ahí
    if (inputSelector) {
      const el = document.querySelector(inputSelector);
      if (el !== document.activeElement) return;
    }

    const now = Date.now();
    const elapsed = now - lastTimeRef.current;
    lastTimeRef.current = now;

    // Detectar fin de escaneo (Enter)
    if (e.key === endKey) {
      e.preventDefault();

      const code = bufferRef.current.trim();
      bufferRef.current = '';

      if (code.length >= minLength) {
        onScan(code);
      }
      return;
    }

    // Ignorar teclas de control si no están en el buffer
    if (e.key.length > 1 && e.key !== endKey) return;

    // Si el tiempo entre caracteres es mayor al threshold, 
    // probablemente es escritura manual, reiniciamos buffer
    if (elapsed > threshold && bufferRef.current.length > 0) {
      bufferRef.current = '';
    }

    // Acumular carácter
    if (e.key.length === 1) {
      bufferRef.current += e.key;
    }

    // Timeout de seguridad: si pasan 200ms sin Enter, reiniciar
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      bufferRef.current = '';
    }, 200);
  }, [threshold, endKey, minLength, onScan, inputSelector]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [handleKeyDown]);
}
