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
