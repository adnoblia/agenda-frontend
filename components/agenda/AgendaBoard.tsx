"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type Modifier,
} from "@dnd-kit/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/api/errors";
import { bookings as bookingsApi, calendar, services as servicesApi, tenants } from "@/lib/api/endpoints";
import type { BookingView, CalendarView } from "@/lib/api/types";
import { dayWindow, localDateKey, minutesOfDay, toApiInstant } from "@/lib/time";
import { ActionZones, ZONE_PREFIX, type BookingAction } from "./ActionZones";
import { BookingCard, DraggableBooking } from "./BookingBlock";

/** Ventana visible del tablero (hora local de la empresa). */
const START_HOUR = 7;
const END_HOUR = 22;
const PX_PER_MIN = 1.5;
const GUTTER_PX = 56;
const GRID_PX = (END_HOUR - START_HOUR) * 60 * PX_PER_MIN;
const HOUR_PX = 60 * PX_PER_MIN;

/** Mientras arrastrás, la tarjeta se pega a la grilla en el eje vertical. */
function snapToGrid(stepPx: number): Modifier {
  return ({ transform }) => ({ ...transform, x: 0, y: Math.round(transform.y / stepPx) * stepPx });
}

const ACTIONS: Record<BookingAction, (tenantId: string, bookingId: string) => Promise<unknown>> = {
  confirm: (t, b) => bookingsApi.confirm(t, b),
  complete: (t, b) => bookingsApi.complete(t, b),
  no_show: (t, b) => bookingsApi.noShow(t, b),
  cancel: (t, b) => bookingsApi.cancel(t, b),
};

const DONE: Record<BookingAction, string> = {
  confirm: "Confirmada ✓",
  complete: "¡Completada! 🎉",
  no_show: "Anotado: no vino 👻",
  cancel: "Cancelada",
};

export function AgendaBoard({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();
  const [dayOffset, setDayOffset] = useState(0);
  const [active, setActive] = useState<BookingView | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const tenant = useQuery({ queryKey: ["tenant", tenantId], queryFn: () => tenants.get(tenantId) });
  const zone = tenant.data?.timezone ?? DateTime.local().zoneName;

  const settings = useQuery({
    queryKey: ["settings", tenantId],
    queryFn: () => tenants.settings(tenantId),
  });
  const granularity = settings.data?.slotGranularityMinutes ?? 15;

  const svcs = useQuery({ queryKey: ["services", tenantId], queryFn: () => servicesApi(tenantId) });
  const serviceName = useMemo(() => new Map((svcs.data ?? []).map((s) => [s.id, s.name])), [svcs.data]);

  const day = DateTime.now().setZone(zone).startOf("day").plus({ days: dayOffset });
  const dayKey = day.toISODate()!;
  const calKey = ["calendar", tenantId, dayKey] as const;

  const cal = useQuery({
    queryKey: calKey,
    queryFn: () => {
      const w = dayWindow(day);
      return calendar(tenantId, w.from, w.to);
    },
    enabled: !!tenant.data,
  });

  const reschedule = useMutation({
    mutationFn: ({ booking, startsAt }: { booking: BookingView; startsAt: string }) =>
      bookingsApi.reschedule(tenantId, booking.id, startsAt),
    onMutate: async ({ booking, startsAt }) => {
      await qc.cancelQueries({ queryKey: calKey });
      const prev = qc.getQueryData<CalendarView>(calKey);
      const duration = Date.parse(booking.endsAt) - Date.parse(booking.startsAt);
      const newEnd = new Date(Date.parse(startsAt) + duration).toISOString();
      qc.setQueryData<CalendarView>(
        calKey,
        (c) =>
          c && {
            ...c,
            bookings: c.bookings.map((b) => (b.id === booking.id ? { ...b, startsAt, endsAt: newEnd } : b)),
          },
      );
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(calKey, ctx.prev);
      toast.error(messageFor(err));
    },
    onSuccess: () => toast.success("Reprogramada ✨"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["calendar", tenantId] }),
  });

  const act = useMutation({
    mutationFn: ({ action, booking }: { action: BookingAction; booking: BookingView }) =>
      ACTIONS[action](tenantId, booking.id),
    onSuccess: (_d, { action }) => toast.success(DONE[action]),
    onError: (err) => toast.error(messageFor(err)),
    onSettled: () => qc.invalidateQueries({ queryKey: ["calendar", tenantId] }),
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function onDragStart(e: DragStartEvent) {
    setActive(cal.data?.bookings.find((b) => b.id === e.active.id) ?? null);
  }

  function onDragEnd(e: DragEndEvent) {
    const booking = active;
    setActive(null);
    if (!booking) return;

    const overId = e.over ? String(e.over.id) : "";
    if (overId.startsWith(ZONE_PREFIX)) {
      const action = overId.slice(ZONE_PREFIX.length) as BookingAction;
      act.mutate({ action, booking });
      return;
    }

    // Solo se mueve en el tiempo: el back conserva recurso y servicio.
    const steps = Math.round(e.delta.y / (PX_PER_MIN * granularity));
    if (steps === 0) return;
    const newStart = DateTime.fromISO(booking.startsAt, { zone }).plus({ minutes: steps * granularity });
    reschedule.mutate({ booking, startsAt: toApiInstant(newStart) });
  }

  const resources = cal.data?.resources ?? [];
  const dayBookings = (cal.data?.bookings ?? []).filter(
    (b) => b.status !== "cancelled" && b.status !== "expired" && localDateKey(b.startsAt, zone) === dayKey,
  );
  const isToday = dayOffset === 0;
  const nowTop =
    (DateTime.fromMillis(now).setZone(zone).hour * 60 +
      DateTime.fromMillis(now).setZone(zone).minute -
      START_HOUR * 60) *
    PX_PER_MIN;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      modifiers={[snapToGrid(granularity * PX_PER_MIN)]}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActive(null)}
    >
      <div className="flex h-[100dvh] min-w-0 flex-col md:h-screen">
        <header className="flex flex-wrap items-center gap-3 border-b border-ink bg-card px-4 py-3">
          <Button onClick={() => setDayOffset((d) => d - 1)} aria-label="Día anterior">
            ←
          </Button>
          <Button onClick={() => setDayOffset(0)} tone={isToday ? "accent" : "paper"}>
            Hoy
          </Button>
          <Button onClick={() => setDayOffset((d) => d + 1)} aria-label="Día siguiente">
            →
          </Button>
          <h1 className="ml-2 text-2xl font-bold uppercase tracking-tight">
            {day.setLocale("es").toFormat("cccc d LLLL")}
          </h1>
          <span className="ml-auto font-mono text-xs uppercase text-muted">
            {dayBookings.length} citas · grilla {granularity} min · {zone}
          </span>
        </header>

        <ActionZones booking={active} now={now} />

        {cal.isLoading && <p className="p-8 font-mono font-bold uppercase">Cargando la agenda…</p>}
        {cal.isError && <p className="p-8 font-bold">No pudimos traer la agenda. Probá recargar.</p>}

        {cal.data && resources.length === 0 && (
          <div className="m-8 border border-ink bg-hold p-6 shadow-lift">
            <p className="text-3xl font-bold uppercase">Sin recursos todavía</p>
            <p className="mt-2 text-lg">
              Creá un profesional, sala o cancha para empezar a recibir reservas.
            </p>
          </div>
        )}

        {cal.data && resources.length > 0 && (
          <div className="flex-1 overflow-auto">
            <div
              className="grid min-w-max"
              style={{
                gridTemplateColumns: `${GUTTER_PX}px repeat(${resources.length}, minmax(190px, 1fr))`,
              }}
            >
              {/* Encabezados de columnas */}
              <div className="sticky top-0 z-30 border-b border-r border-ink bg-paper" />
              {resources.map((r) => (
                <div key={r.id} className="sticky top-0 z-30 border-b border-r border-ink bg-paper px-3 py-2">
                  <p className="truncate font-bold uppercase">{r.name}</p>
                  <p className="font-mono text-[10px] uppercase text-muted">{r.type}</p>
                </div>
              ))}

              {/* Horas */}
              <div className="relative border-r border-ink" style={{ height: GRID_PX }}>
                {Array.from({ length: END_HOUR - START_HOUR }, (_, i) => (
                  <span
                    key={i}
                    className="absolute right-2 -translate-y-1/2 font-mono text-[11px] font-bold"
                    style={{ top: i * HOUR_PX }}
                  >
                    {String(START_HOUR + i).padStart(2, "0")}:00
                  </span>
                ))}
              </div>

              {/* Columnas por recurso */}
              {resources.map((r) => {
                const list = dayBookings.filter((b) => b.resourceId === r.id);
                return (
                  <div
                    key={r.id}
                    className="relative border-r border-ink"
                    style={{
                      height: GRID_PX,
                      backgroundImage: `repeating-linear-gradient(to bottom, color-mix(in oklab, var(--ink) 22%, transparent) 0 1px, transparent 1px ${HOUR_PX}px)`,
                    }}
                  >
                    {isToday && nowTop >= 0 && nowTop <= GRID_PX && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-20 h-[3px] bg-accent"
                        style={{ top: nowTop }}
                      />
                    )}
                    {list.map((b) => {
                      const startMin = minutesOfDay(b.startsAt, zone);
                      const endMin = minutesOfDay(b.endsAt, zone) || 24 * 60;
                      const top = (startMin - START_HOUR * 60) * PX_PER_MIN;
                      const height = (endMin - startMin) * PX_PER_MIN;
                      return (
                        <DraggableBooking
                          key={b.id}
                          booking={b}
                          serviceName={serviceName.get(b.serviceId) ?? "Servicio"}
                          zone={zone}
                          top={top}
                          height={height}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <DragOverlay dropAnimation={null}>
        {active && (
          <div
            style={{
              width: 190,
              height: Math.max(
                (minutesOfDay(active.endsAt, zone) - minutesOfDay(active.startsAt, zone)) * PX_PER_MIN - 4,
                28,
              ),
            }}
          >
            <BookingCard
              booking={active}
              serviceName={serviceName.get(active.serviceId) ?? "Servicio"}
              zone={zone}
              lifted
              style={{ top: 0, height: "100%" }}
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
