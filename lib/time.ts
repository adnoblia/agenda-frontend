import { DateTime } from "luxon";

/** Todas las horas de la agenda se leen en la zona de la empresa (no la del navegador). */

export function dayStart(date: DateTime, zone: string): DateTime {
  return date.setZone(zone).startOf("day");
}

/** Ventana [from, to) de un día local, en ISO con offset: lo que pide /calendar. */
export function dayWindow(day: DateTime) {
  const from = day.startOf("day");
  return {
    from: from.toISO({ suppressMilliseconds: true })!,
    to: from.plus({ days: 1 }).toISO({ suppressMilliseconds: true })!,
  };
}

/** Ventana [from, to) de la semana (lunes a lunes) que contiene a `anchor`. */
export function weekWindow(anchor: DateTime) {
  const from = anchor.startOf("week");
  return {
    from: from.toISO({ suppressMilliseconds: true })!,
    to: from.plus({ weeks: 1 }).toISO({ suppressMilliseconds: true })!,
  };
}

/** Ventana [from, to) de la grilla del mes: incluye los días de la semana previa/siguiente
 *  que completan las filas, para que el calendario mensual no tenga huecos. */
export function monthGridWindow(anchor: DateTime) {
  const from = anchor.startOf("month").startOf("week");
  const to = anchor.endOf("month").startOf("week").plus({ weeks: 1 });
  return {
    from: from.toISO({ suppressMilliseconds: true })!,
    to: to.toISO({ suppressMilliseconds: true })!,
  };
}

/** ISO con offset que el back acepta en startsAt. */
export function toApiInstant(dt: DateTime): string {
  return dt.toISO({ suppressMilliseconds: true })!;
}

/** Minutos desde medianoche en la zona dada. */
export function minutesOfDay(iso: string, zone: string): number {
  const dt = DateTime.fromISO(iso, { zone });
  return dt.hour * 60 + dt.minute;
}

export function formatTime(iso: string, zone: string): string {
  return DateTime.fromISO(iso, { zone }).toFormat("HH:mm");
}

export function localDateKey(iso: string, zone: string): string {
  return DateTime.fromISO(iso, { zone }).toISODate()!;
}

export function duration(startIso: string, endIso: string): number {
  return DateTime.fromISO(endIso).diff(DateTime.fromISO(startIso), "minutes").minutes;
}

/** Duración legible: 45 -> "45 min"; 60 -> "1 h"; 90 -> "1 h 30 min". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const horas = Math.floor(minutes / 60);
  const resto = minutes % 60;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}
