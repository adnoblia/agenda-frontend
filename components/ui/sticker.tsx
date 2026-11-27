import type { BookingStatus } from "@/lib/api/types";

const LABELS: Record<BookingStatus, { text: string; bg: string }> = {
  hold: { text: "Reservando", bg: "bg-hold" },
  pending: { text: "Por confirmar", bg: "bg-pending" },
  confirmed: { text: "Confirmada", bg: "bg-confirmed" },
  completed: { text: "Completada", bg: "bg-completed" },
  no_show: { text: "No vino", bg: "bg-no-show" },
  cancelled: { text: "Cancelada", bg: "bg-cancelled" },
  expired: { text: "Venció", bg: "bg-cancelled" },
};

/** Etiqueta de estado: un rótulo chico con el color del estado. */
export function StatusSticker({ status }: { status: BookingStatus }) {
  const s = LABELS[status];
  return (
    <span
      className={`inline-block border border-ink px-2 py-0.5 text-xs font-bold uppercase ${s.bg}`}
    >
      {s.text}
    </span>
  );
}

export function statusLabel(status: BookingStatus): string {
  return LABELS[status].text;
}
