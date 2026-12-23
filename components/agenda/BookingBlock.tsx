"use client";

import type { CSSProperties } from "react";
import { useDraggable } from "@dnd-kit/core";
import type { BookingStatus, BookingView } from "@/lib/api/types";
import { formatTime } from "@/lib/time";

export const EDITABLE: BookingStatus[] = ["hold", "pending", "confirmed"];

export const SKIN: Record<BookingStatus, string> = {
  hold: "bg-hold hold-stripes",
  pending: "bg-pending",
  confirmed: "bg-confirmed",
  completed: "bg-completed",
  no_show: "bg-no-show line-through",
  cancelled: "bg-card opacity-50 border-dashed",
  expired: "bg-card opacity-40 border-dashed",
};

interface CardProps {
  booking: BookingView;
  serviceName: string;
  zone: string;
  style?: CSSProperties;
  lifted?: boolean;
  placeholder?: boolean;
}

/** La tarjeta en sí, sin lógica de arrastre (también se usa como fantasma al arrastrar). */
export function BookingCard({ booking, serviceName, zone, style, lifted, placeholder }: CardProps) {
  return (
    <div
      style={style}
      className={[
        "absolute inset-x-1 overflow-hidden border border-ink px-2 py-1 text-left select-none",
        SKIN[booking.status],
        placeholder ? "opacity-30 shadow-none" : "",
        lifted ? "z-50 shadow-lift  scale-[1.03] cursor-grabbing" : "z-10 shadow-card",
      ].join(" ")}
    >
      <p className="font-mono text-[11px] font-bold leading-none">
        {formatTime(booking.startsAt, zone)}–{formatTime(booking.endsAt, zone)}
      </p>
      <p className="truncate text-sm font-bold leading-tight">{booking.customerName ?? "Sin nombre"}</p>
      <p className="truncate text-xs leading-tight">{serviceName}</p>
    </div>
  );
}

interface DraggableProps extends Omit<CardProps, "lifted" | "placeholder" | "style"> {
  top: number;
  height: number;
  /** Solo quien gestiona la agenda puede moverla o cambiar su estado arrastrando. */
  movable: boolean;
  /** Tocar la cita (sin arrastrar) abre su detalle. */
  onOpen: () => void;
}

/** Cita que se puede arrastrar para moverla en el tiempo (si quien mira puede) y tocar para ver el detalle. */
export function DraggableBooking({ top, height, movable, onOpen, ...rest }: DraggableProps) {
  const editable = movable && EDITABLE.includes(rest.booking.status);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: rest.booking.id,
    disabled: !editable,
  });

  return (
    <div
      ref={setNodeRef}
      {...(editable ? listeners : {})}
      {...(editable ? attributes : {})}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`${editable ? "cursor-grab touch-manipulation" : "cursor-pointer"} outline-none focus-visible:ring-2 focus-visible:ring-accent`}
    >
      <BookingCard {...rest} placeholder={isDragging} style={{ top, height: Math.max(height - 4, 28) }} />
    </div>
  );
}
