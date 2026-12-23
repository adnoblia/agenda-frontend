"use client";

import { DateTime } from "luxon";
import { Button } from "@/components/ui/button";
import type { BookingView } from "@/lib/api/types";
import { formatTime } from "@/lib/time";
import type { BookingAction } from "./ActionZones";

/** Enlace a un chat de WhatsApp con el cliente. `phone` viene en E.164 (con o sin "+"). */
export function waLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

interface Props {
  booking: BookingView;
  serviceName: string;
  resourceName: string | undefined;
  zone: string;
  /** Momento actual, para saber si la cita ya empezó. */
  now: number;
  /** Puede cambiar el estado de cualquier cita (dueño). */
  canManage: boolean;
  /** Puede confirmar esta cita, si está pendiente (dueño, o empleado con "puede confirmar" en su propia agenda). */
  canConfirm: boolean;
  busy: boolean;
  onAction: (action: BookingAction) => void;
  onClose: () => void;
}

const ESTADO: Record<BookingView["status"], string> = {
  hold: "Reservando",
  pending: "Pendiente de confirmar",
  confirmed: "Confirmada",
  completed: "Completada",
  no_show: "No vino",
  cancelled: "Cancelada",
  expired: "Vencida",
};

/** Panel de una cita: datos del cliente, WhatsApp y las acciones que esta persona puede hacer. */
export function BookingDetail({
  booking: b,
  serviceName,
  resourceName,
  zone,
  now,
  canManage,
  canConfirm,
  busy,
  onAction,
  onClose,
}: Props) {
  const started = DateTime.fromISO(b.startsAt).toMillis() <= now;
  const cuando = DateTime.fromISO(b.startsAt, { zone }).setLocale("es").toFormat("cccc d 'de' LLLL");
  const hora = `${formatTime(b.startsAt, zone)}–${formatTime(b.endsAt, zone)}`;

  const mensaje = `Hola ${b.customerName ?? ""}! Te escribimos por tu turno de ${serviceName} el ${cuando} de ${hora}.`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 md:items-center md:p-6" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="detalle-cita"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full flex-col gap-4 overflow-y-auto border border-ink bg-card p-5 shadow-lift md:max-w-md md:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold uppercase text-muted">{ESTADO[b.status]}</p>
            <h2 id="detalle-cita" className="truncate text-2xl leading-tight font-bold uppercase">
              {b.customerName ?? "Sin nombre"}
            </h2>
          </div>
          <Button tone="paper" onClick={onClose} aria-label="Cerrar">
            ✕
          </Button>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-base">
          <dt className="font-mono text-xs font-bold uppercase text-muted">Servicio</dt>
          <dd className="font-bold">{serviceName}</dd>
          <dt className="font-mono text-xs font-bold uppercase text-muted">Cuándo</dt>
          <dd className="font-bold capitalize">
            {cuando} · {hora}
          </dd>
          {resourceName && (
            <>
              <dt className="font-mono text-xs font-bold uppercase text-muted">Con</dt>
              <dd className="font-bold">{resourceName}</dd>
            </>
          )}
          <dt className="font-mono text-xs font-bold uppercase text-muted">Teléfono</dt>
          <dd className="font-bold">{b.customerPhone ?? "No lo dejó"}</dd>
        </dl>

        {b.customerPhone && (
          <a
            href={waLink(b.customerPhone, mensaje)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center border border-ink bg-confirmed px-4 py-3 text-center font-bold uppercase shadow-card"
          >
            Abrir WhatsApp
          </a>
        )}

        {(canConfirm || canManage) && (
          <div className="flex flex-col gap-2 border-t border-ink pt-4">
            {canConfirm && b.status === "pending" && (
              <Button tone="confirmed" disabled={busy} onClick={() => onAction("confirm")}>
                ✓ Confirmar reserva
              </Button>
            )}
            {canManage && (
              <>
                <Button tone="sky" disabled={busy || !started} onClick={() => onAction("complete")}>
                  🏁 Completar{!started ? " (cuando empiece)" : ""}
                </Button>
                <Button tone="paper" disabled={busy || !started} onClick={() => onAction("no_show")}>
                  👻 No vino
                </Button>
                <Button tone="accent" disabled={busy} onClick={() => onAction("cancel")}>
                  ✕ Cancelar cita
                </Button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
