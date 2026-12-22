// Every error the partner API can return. The docs page lists this table.

export const PARTNER_ERRORS = {
  invalid_parameter: [400, "Un parámetro no es válido."],
  invalid_cursor: [400, "El cursor no es válido para esta consulta."],
  missing_api_key: [401, "Falta la clave. Envíala en el encabezado Authorization: Bearer <clave>."],
  invalid_api_key: [401, "La clave no existe, venció o fue revocada."],
  account_suspended: [403, "El acceso de este cliente está suspendido."],
  account_expired: [403, "El periodo contratado terminó."],
  not_in_plan: [403, "Tu plan no incluye esta función."],
  not_found: [404, "No se encontró el recurso."],
  method_not_allowed: [405, "Esta API solo acepta GET."],
  cursor_expired: [410, "El cursor es demasiado antiguo. Vuelve a cargar el catálogo completo."],
  rate_limit_exceeded: [429, "Demasiadas solicitudes por segundo."],
  too_many_concurrent_requests: [429, "Demasiadas solicitudes al mismo tiempo."],
  daily_request_limit_exceeded: [429, "Llegaste al límite de consultas del día."],
  daily_export_limit_exceeded: [429, "Llegaste al límite de descargas del día."],
  vacancy_quota_exceeded: [429, "Usaste todas las vacantes incluidas en el periodo."],
  internal_error: [500, "Error interno. Inténtalo de nuevo."],
  server_busy: [503, "El servicio está ocupado. Inténtalo en unos segundos."],
  data_unavailable: [503, "Los datos no están disponibles por ahora."],
  export_unavailable: [503, "El archivo se está preparando. Inténtalo más tarde."]
} as const satisfies Record<string, readonly [number, string]>;

export type PartnerErrorCode = keyof typeof PARTNER_ERRORS;

export class PartnerError extends Error {
  readonly status: number;
  constructor(
    readonly code: PartnerErrorCode,
    /** What to do about it, in one sentence. */
    readonly hint?: string,
    readonly retryAfterSeconds?: number
  ) {
    super(PARTNER_ERRORS[code][1]);
    this.name = "PartnerError";
    this.status = PARTNER_ERRORS[code][0];
  }
}
