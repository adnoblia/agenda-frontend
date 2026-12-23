"use client";

import { DateTime } from "luxon";
import type { BookingView } from "@/lib/api/types";
import { formatTime, localDateKey } from "@/lib/time";
import { SKIN } from "./BookingBlock";

const MAX_VISIBLE = 3;

interface MonthViewProps {
  monthStart: DateTime;
  bookings: BookingView[];
  zone: string;
  serviceName: Map<string, string>;
  isToday: (day: DateTime) => boolean;
  onElegirDia: (day: DateTime) => void;
}

/** Vista mensual: grilla clásica de semanas, cada día con un resumen de sus citas. */
export function MonthView({ monthStart, bookings, zone, serviceName, isToday, onElegirDia }: MonthViewProps) {
  const gridStart = monthStart.startOf("week");
  const gridEnd = monthStart.endOf("month").startOf("week").plus({ weeks: 1 });
  const totalDias = Math.round(gridEnd.diff(gridStart, "days").days);
  const dias = Array.from({ length: totalDias }, (_, i) => gridStart.plus({ days: i }));

  return (
    <div className="flex-1 overflow-auto p-1 md:p-2">
      <div className="grid grid-cols-7 border-t border-l border-ink">
        {dias.slice(0, 7).map((d) => (
          <div
            key={d.toISODate()}
            className="border-b border-r border-ink bg-paper px-2 py-1 text-center font-mono text-[10px] font-bold uppercase text-muted"
          >
            {d.setLocale("es").toFormat("ccc")}
          </div>
        ))}
        {dias.map((dia) => {
          const diaKey = dia.toISODate()!;
          const citas = bookings
            .filter((b) => localDateKey(b.startsAt, zone) === diaKey)
            .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
          const fueraDeMes = dia.month !== monthStart.month;

          return (
            <button
              key={diaKey}
              onClick={() => onElegirDia(dia)}
              className={[
                "flex min-h-14 min-w-0 flex-col items-stretch gap-1 border-b border-r border-ink p-1 text-left align-top md:min-h-[96px]",
                fueraDeMes ? "bg-card opacity-40" : "bg-card",
                isToday(dia) ? "ring-2 ring-inset ring-accent" : "",
              ].join(" ")}
            >
              <span className="font-mono text-xs font-bold">{dia.toFormat("d")}</span>
              {/* Móvil: la celda mide ~50px, así que solo se muestra cuántas citas hay. */}
              {citas.length > 0 && (
                <span className="self-start border border-ink bg-confirmed px-1 font-mono text-[10px] font-bold md:hidden">
                  {citas.length}
                </span>
              )}
              <div className="hidden flex-col gap-0.5 md:flex">
                {citas.slice(0, MAX_VISIBLE).map((b) => (
                  <span
                    key={b.id}
                    className={["truncate border border-ink px-1 text-[10px] leading-tight", SKIN[b.status]].join(
                      " ",
                    )}
                  >
                    {formatTime(b.startsAt, zone)} {b.customerName ?? serviceName.get(b.serviceId) ?? ""}
                  </span>
                ))}
                {citas.length > MAX_VISIBLE && (
                  <span className="font-mono text-[10px] font-bold text-muted">
                    +{citas.length - MAX_VISIBLE} más
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
