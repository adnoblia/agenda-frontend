"use client";

import { DateTime } from "luxon";
import type { BookingView } from "@/lib/api/types";
import { formatTime, localDateKey } from "@/lib/time";
import { SKIN } from "./BookingBlock";

interface WeekViewProps {
  weekStart: DateTime;
  bookings: BookingView[];
  zone: string;
  serviceName: Map<string, string>;
  resourceName: Map<string, string>;
  multiResource: boolean;
  isToday: (day: DateTime) => boolean;
  onElegirDia: (day: DateTime) => void;
}

/** Vista semanal: una columna por día, con las citas de ese día apiladas como lista. */
export function WeekView({
  weekStart,
  bookings,
  zone,
  serviceName,
  resourceName,
  multiResource,
  isToday,
  onElegirDia,
}: WeekViewProps) {
  const dias = Array.from({ length: 7 }, (_, i) => weekStart.plus({ days: i }));

  return (
    <div className="flex-1 overflow-auto">
      <div className="grid grid-cols-1 md:min-w-max md:grid-cols-7">
        {dias.map((dia) => {
          const diaKey = dia.toISODate()!;
          const citas = bookings
            .filter((b) => localDateKey(b.startsAt, zone) === diaKey)
            .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

          return (
            <div key={diaKey} className="border-b border-ink md:min-w-[160px] md:border-r md:border-b-0">
              <div
                className={[
                  "sticky top-0 z-10 flex items-baseline gap-2 border-b border-ink px-3 py-2 md:block md:px-2",
                  isToday(dia) ? "bg-accent" : "bg-paper",
                ].join(" ")}
              >
                <p className="font-mono text-[10px] font-bold uppercase text-muted">
                  {dia.setLocale("es").toFormat("ccc")}
                </p>
                <p className="text-lg font-bold">{dia.toFormat("d")}</p>
              </div>
              <div className="flex flex-col gap-2 p-2">
                {citas.length === 0 && (
                  <p className="pt-2 font-mono text-[11px] text-muted">Sin citas</p>
                )}
                {citas.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => onElegirDia(dia)}
                    className={[
                      "border border-ink px-2 py-1 text-left shadow-card",
                      SKIN[b.status],
                    ].join(" ")}
                  >
                    <p className="font-mono text-[11px] font-bold leading-none">
                      {formatTime(b.startsAt, zone)}–{formatTime(b.endsAt, zone)}
                    </p>
                    <p className="truncate text-xs font-bold leading-tight">
                      {b.customerName ?? "Sin nombre"}
                    </p>
                    <p className="truncate text-[11px] leading-tight">
                      {serviceName.get(b.serviceId) ?? "Servicio"}
                      {multiResource ? ` · ${resourceName.get(b.resourceId) ?? ""}` : ""}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
