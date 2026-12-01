'use client';

/** Short vibration on supporting devices; silently no-ops elsewhere (iOS Safari). */
export function tap(pattern: number | number[] = 8): void {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}
