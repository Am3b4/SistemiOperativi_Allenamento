import type { RouteId } from './router';

/**
 * Il formulario si apre da ogni pagina tranne la Simulazione (UAC-21): all'esame non è ammesso,
 * quindi non lo è neppure nella prova cronometrata né nella sua revisione.
 */
export function formulaAllowed(route: RouteId | null): boolean {
  return route !== null && route !== 'simulazione';
}
