"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type Modifier,
} from "@dnd-kit/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DateTime } from "luxon";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/api/errors";
import { bookings as bookingsApi, calendar, services as servicesApi, tenants } from "@/lib/api/endpoints";
import type { BookingView, CalendarView } from "@/lib/api/types";
import { dayWindow, localDateKey, minutesOfDay, monthGridWindow, toApiInstant, weekWindow } from "@/lib/time";
import { tiene } from "@/lib/permissions";
import { useSession } from "@/lib/session";
import { ActionZones, ZONE_PREFIX, type BookingAction } from "./ActionZones";
import { BookingCard, DraggableBooking } from "./BookingBlock";
import { BookingDetail } from "./BookingDetail";
import { WeekView } from "./WeekView";
import { MonthView } from "./MonthView";

type Vista = "dia" | "semana" | "mes";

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
  const [vista, setVista] = useState<Vista>("dia");
  const [offset, setOffset] = useState(0);
  const [active, setActive] = useState<BookingView | null>(null);
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const { state } = useSession();
  const membresia = state.status === "in" ? state.memberships.find((m) => m.tenantId === tenantId && m.status === "active") : undefined;

  function cambiarVista(v: Vista) {
    setVista(v);
    setOffset(0);
  }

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

  const today = DateTime.now().setZone(zone).startOf("day");
  const day = today.plus({ days: offset });
  const weekStart = today.plus({ weeks: offset }).startOf("week");
  const monthStart = today.plus({ months: offset }).startOf("month");
  const isToday = (d: DateTime) => d.hasSame(today, "day");

  function irAlDia(d: DateTime) {
    setVista("dia");
    setOffset(Math.round(d.diff(today, "days").days));
  }

  const dayKey = day.toISODate()!;
  const anchorKey =
    vista === "dia" ? dayKey : vista === "semana" ? weekStart.toISODate()! : monthStart.toISODate()!;
  const calKey = ["calendar", tenantId, vista, anchorKey] as const;

  const cal = useQuery({
    queryKey: calKey,
    queryFn: () => {
      const w = vista === "dia" ? dayWindow(day) : vista === "semana" ? weekWindow(weekStart) : monthGridWindow(monthStart);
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

  // En táctil hay que mantener apretado para arrastrar: así deslizar sigue haciendo scroll.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  // Quien gestiona la agenda mueve y cambia estados arrastrando. Quien solo ve su agenda, no.
  const puedeGestionar = tiene(membresia, ["bookings.manage.any", "bookings.manage.own"]);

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
  const resourceName = new Map(resources.map((r) => [r.id, r.name]));
  // Confirmar: el dueño confirma cualquiera; un empleado con "puede confirmar" solo lo de su propia agenda.
  const misRecursos = new Set(resources.filter((r) => membresia && r.membershipId === membresia.id).map((r) => r.id));
  const puedeConfirmar = (b: BookingView) =>
    b.status === "pending" &&
    (tiene(membresia, ["bookings.manage.any"]) ||
      (tiene(membresia, ["bookings.confirm.own"]) && misRecursos.has(b.resourceId)));
  const detalle = cal.data?.bookings.find((b) => b.id === detalleId) ?? null;
  const vigentes = (cal.data?.bookings ?? []).filter((b) => b.status !== "cancelled" && b.status !== "expired");
  const dayBookings = vigentes.filter((b) => localDateKey(b.startsAt, zone) === dayKey);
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
      <div className="flex h-[calc(100dvh-var(--panel-bottom))] min-w-0 flex-col md:h-screen">
        <header className="flex flex-wrap items-center gap-2 border-b border-ink bg-card px-3 py-2 md:gap-3 md:px-4 md:py-3">
          <Button onClick={() => setOffset((o) => o - 1)} aria-label="Anterior">
            ←
          </Button>
          <Button onClick={() => setOffset(0)} tone={offset === 0 ? "accent" : "paper"}>
            Hoy
          </Button>
          <Button onClick={() => setOffset((o) => o + 1)} aria-label="Siguiente">
            →
          </Button>
          <h1 className="order-last w-full text-lg font-bold uppercase tracking-tight md:order-none md:ml-2 md:w-auto md:text-2xl">
            {vista === "dia" && day.setLocale("es").toFormat("cccc d LLLL")}
            {vista === "semana" &&
              `${weekStart.toFormat("d LLL")} – ${weekStart.plus({ days: 6 }).setLocale("es").toFormat("d LLL")}`}
            {vista === "mes" && monthStart.setLocale("es").toFormat("LLLL yyyy")}
          </h1>

          <div className="ml-auto flex border border-ink md:ml-2">
            {(["dia", "semana", "mes"] as const).map((v) => (
              <button
                key={v}
                onClick={() => cambiarVista(v)}
                className={[
                  "px-3 py-1 font-mono text-xs font-bold uppercase",
                  v === vista ? "bg-accent" : "bg-paper",
                ].join(" ")}
              >
                {v}
              </button>
            ))}
          </div>

          <span className="ml-auto hidden font-mono text-xs uppercase text-muted md:inline">
            {vista === "dia" ? `${dayBookings.length} citas · grilla ${granularity} min · ` : ""}
            {zone}
          </span>
        </header>

        {vista === "dia" && <ActionZones booking={active} now={now} />}

        {cal.isLoading && <p className="p-4 md:p-8 font-mono font-bold uppercase">Cargando la agenda…</p>}
        {cal.isError && <p className="p-4 md:p-8 font-bold">No pudimos traer la agenda. Probá recargar.</p>}

        {cal.data && resources.length === 0 && (
          <div className="m-4 md:m-8 border border-ink bg-hold p-6 shadow-lift">
            <p className="text-3xl font-bold uppercase">Sin recursos todavía</p>
            <p className="mt-2 text-lg">
              Creá un profesional, sala o cancha para empezar a recibir reservas.
            </p>
            <Link href={`/t/${tenantId}/equipo`}>
              <Button tone="confirmed" className="mt-4">
                Ir a Equipo →
              </Button>
            </Link>
          </div>
        )}

        {cal.data && resources.length > 0 && vista === "semana" && (
          <WeekView
            weekStart={weekStart}
            bookings={vigentes}
            zone={zone}
            serviceName={serviceName}
            resourceName={resourceName}
            multiResource={resources.length > 1}
            isToday={isToday}
            onElegirDia={irAlDia}
          />
        )}

        {cal.data && resources.length > 0 && vista === "mes" && (
          <MonthView
            monthStart={monthStart}
            bookings={vigentes}
            zone={zone}
            serviceName={serviceName}
            isToday={isToday}
            onElegirDia={irAlDia}
          />
        )}

        {cal.data && resources.length > 0 && vista === "dia" && (
          <div className="flex-1 overflow-auto">
            <div
              className="grid min-w-max"
              style={{
                gridTemplateColumns: `${GUTTER_PX}px repeat(${resources.length}, minmax(160px, 1fr))`,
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
                    {isToday(day) && nowTop >= 0 && nowTop <= GRID_PX && (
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
                          movable={puedeGestionar}
                          onOpen={() => setDetalleId(b.id)}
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

      {detalle && (
        <BookingDetail
          booking={detalle}
          serviceName={serviceName.get(detalle.serviceId) ?? "Servicio"}
          resourceName={resourceName.get(detalle.resourceId)}
          zone={zone}
          now={now}
          canManage={puedeGestionar}
          canConfirm={puedeConfirmar(detalle)}
          busy={act.isPending}
          onAction={(action) => act.mutate({ action, booking: detalle }, { onSuccess: () => setDetalleId(null) })}
          onClose={() => setDetalleId(null)}
        />
      )}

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
