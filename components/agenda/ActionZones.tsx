"use client";

import { useDroppable } from "@dnd-kit/core";
import type { BookingView } from "@/lib/api/types";

export type BookingAction = "confirm" | "complete" | "no_show" | "cancel";

export const ZONE_PREFIX = "zone:";

interface ZoneDef {
  action: BookingAction;
  label: string;
  tone: string;
  /** Solo aplica a citas que ya empezaron (complete / no_show). */
  afterStart?: boolean;
  /** Solo a citas que esperan confirmación. */
  onlyPending?: boolean;
}

const ZONES: ZoneDef[] = [
  { action: "confirm", label: "✓ Confirmar", tone: "bg-confirmed", onlyPending: true },
  { action: "complete", label: "🏁 Completar", tone: "bg-completed", afterStart: true },
  { action: "no_show", label: "👻 No vino", tone: "bg-no-show", afterStart: true },
  { action: "cancel", label: "✕ Cancelar", tone: "bg-cancelled" },
];

/** Barra que aparece arriba mientras arrastrás una cita: soltala en una zona para cambiar su estado. */
export function ActionZones({ booking, now }: { booking: BookingView | null; now: number }) {
  if (!booking) return null;
  return (
    <div className="sticky top-0 z-40 flex gap-3 border-b border-ink bg-paper p-3">
      <p className="hidden self-center font-mono text-xs uppercase md:block">Soltá sobre:</p>
      {ZONES.map((z) => {
        const started = Date.parse(booking.startsAt) <= now;
        const hidden = z.onlyPending && booking.status !== "pending";
        if (hidden) return null;
        const disabled = !!z.afterStart && !started;
        return <Zone key={z.action} def={z} disabled={disabled} />;
      })}
    </div>
  );
}

function Zone({ def, disabled }: { def: ZoneDef; disabled: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${ZONE_PREFIX}${def.action}`, disabled });
  return (
    <div
      ref={setNodeRef}
      className={[
        "flex-1 border border-ink px-3 py-3 text-center font-bold uppercase transition-transform",
        disabled ? "bg-card opacity-30" : def.tone,
        isOver && !disabled ? "-translate-y-1 shadow-lift scale-105" : "shadow-card",
      ].join(" ")}
      title={disabled ? "Todavía no empezó la cita" : undefined}
    >
      {def.label}
    </div>
  );
}
