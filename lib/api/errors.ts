import { ApiError } from "./client";

/**
 * La UI decide qué decir según `errorCode` (estable), nunca según `message`
 * (texto para personas que puede cambiar).
 */
const MESSAGES: Record<string, string> = {
  SLOT_TAKEN: "¡Uy! Alguien te ganó ese hueco.",
  SLOT_UNAVAILABLE: "Ese horario ya no está libre.",
  SERVICE_UNAVAILABLE: "Ese servicio no está disponible ahora.",
  INVALID_START: "Ese horario ya no es válido. Elegí otro.",
  HOLD_EXPIRED: "Se venció la reserva temporal. Elegí el horario de nuevo.",
  CANCELLATION_WINDOW_CLOSED: "Ya no se puede cancelar sin cargo: pasó el plazo.",
  RESCHEDULE_WINDOW_CLOSED: "Ya no se puede cambiar la hora: pasó el plazo.",
  CUSTOMER_LIMIT_REACHED: "El cliente ya tiene el máximo de reservas activas.",
  SERVICE_NOT_OFFERED: "Ese profesional no ofrece ese servicio.",
  RESOURCE_UNAVAILABLE: "Ese recurso no recibe reservas ahora.",
  INVALID_TRANSITION: "Esa reserva no puede pasar a ese estado.",
  TOO_EARLY: "Todavía es temprano: la cita no empezó.",
  LAST_OWNER: "Tiene que quedar al menos una persona dueña.",
  ROLE_IN_USE: "Ese rol tiene personas asignadas.",
  USER_NOT_FOUND: "Esa persona todavía no tiene cuenta. Tiene que registrarse primero.",
  ALREADY_MEMBER: "Esa persona ya es parte del equipo.",
  ROLE_NOT_FOUND: "Ese rol no existe.",
  OWNER_ROLE_LOCKED: "El rol Owner no se puede modificar.",
  SYSTEM_ROLE_PROTECTED: "Los roles de fábrica no se pueden eliminar.",
  EMAIL_TAKEN: "Ese email ya está en uso.",
  SLUG_TAKEN: "Esa dirección ya la usa otro negocio.",
  INVALID_CREDENTIALS: "Email o contraseña incorrectos.",
  REFRESH_TOKEN_INVALID: "Tu sesión venció. Entrá de nuevo.",
  VALIDATION_FAILED: "Revisá los datos: hay algo que no cierra.",
  HOURS_OVERLAP: "Hay bloques de horario que se pisan.",
  SLUG_CONFIRMATION_MISMATCH: "La dirección que escribiste no coincide. Escribila exactamente como aparece.",
  INVALID_TENANT_STATE: "El negocio no puede cambiar a ese estado ahora.",
  CUSTOMER_EMAIL_TAKEN: "Ya hay un cliente con ese email.",
};

export function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (MESSAGES[err.errorCode]) return MESSAGES[err.errorCode];
    if (err.status === 403) return "No tenés permiso para hacer eso.";
    if (err.status === 429) return "Vas muy rápido. Probá en un minuto.";
  }
  return "Algo salió mal. Probá de nuevo.";
}
