"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { DateTime } from "luxon";
import { statusLabel } from "@/components/ui/sticker";
import { messageFor } from "@/lib/api/errors";
import { metrics, tenants } from "@/lib/api/endpoints";
import type { BookingStatus } from "@/lib/api/types";
import { formatDuration } from "@/lib/time";

const TIPO_LABEL: Record<string, string> = { staff: "Profesional", room: "Sala", court: "Cancha", equipment: "Equipamiento" };

/** Métricas: ocupación, cancelaciones y no-shows del período elegido. Exige el permiso reports.read. */
export default function MetricasPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const tenantQ = useQuery({ queryKey: ["tenant", tenantId], queryFn: () => tenants.get(tenantId) });

  const hoy = DateTime.now();
  const [desde, setDesde] = useState(hoy.startOf("month").toISODate()!);
  const [hasta, setHasta] = useState(hoy.endOf("month").toISODate()!);

  if (tenantQ.isPending) return <p className="p-4 md:p-8 font-mono font-bold uppercase">Cargando…</p>;
  if (tenantQ.isError) return <p className="p-4 md:p-8 font-bold">{messageFor(tenantQ.error)}</p>;

  const zona = tenantQ.data!.timezone;
  const from = DateTime.fromISO(desde, { zone: zona }).startOf("day").toISO({ suppressMilliseconds: true })!;
  const to = DateTime.fromISO(hasta, { zone: zona }).plus({ days: 1 }).startOf("day").toISO({ suppressMilliseconds: true })!;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-8">
      <h1 className="text-3xl font-bold uppercase tracking-tight md:text-4xl">Métricas</h1>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs font-bold uppercase">Desde</span>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs font-bold uppercase">Hasta</span>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
          />
        </label>
      </div>

      <Resultado tenantId={tenantId} from={from} to={to} />
    </main>
  );
}

function pct(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

function Resultado({ tenantId, from, to }: { tenantId: string; from: string; to: string }) {
  const metricsQ = useQuery({
    queryKey: ["metrics", tenantId, from, to],
    queryFn: () => metrics(tenantId, from, to),
  });

  if (metricsQ.isPending) return <p className="font-mono font-bold uppercase">Cargando…</p>;
  if (metricsQ.isError) return <p className="font-bold">{messageFor(metricsQ.error)}</p>;

  const m = metricsQ.data!;
  const counts = Object.entries(m.counts) as [BookingStatus, number][];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Tarjeta titulo="Ocupación" valor={pct(m.occupancy)} detalle={`${formatDuration(m.bookedMinutes)} de ${formatDuration(m.openMinutes)}`} />
        <Tarjeta titulo="Cancelaciones" valor={pct(m.cancellationRate)} detalle="sobre reservas pedidas" />
        <Tarjeta titulo="No-shows" valor={pct(m.noShowRate)} detalle="sobre citas que ya pasaron" />
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold uppercase">Reservas por estado</h2>
        {counts.length === 0 ? (
          <p className="text-sm text-muted">No hubo reservas en este período.</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {counts.map(([status, n]) => (
              <li key={status} className="border border-ink bg-card px-3 py-2 shadow-card">
                <span className="font-bold">{n}</span> <span className="font-mono text-xs uppercase">{statusLabel(status)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-bold uppercase">Por recurso</h2>
        {m.resources.length === 0 ? (
          <p className="text-sm text-muted">No hay recursos activos.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {m.resources.map((r) => (
              <li key={r.resourceId} className="flex items-center justify-between gap-4 border border-ink bg-card p-4 shadow-card">
                <div className="min-w-0">
                  <p className="text-lg font-bold">{r.name}</p>
                  <p className="font-mono text-xs text-muted">
                    {TIPO_LABEL[r.type] ?? r.type} · {formatDuration(r.bookedMinutes)} de {formatDuration(r.openMinutes)}
                  </p>
                </div>
                <p className="text-2xl font-bold">{pct(r.occupancy)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Tarjeta({ titulo, valor, detalle }: { titulo: string; valor: string; detalle: string }) {
  return (
    <div className="border border-ink bg-card p-4 shadow-card">
      <p className="font-mono text-xs font-bold uppercase text-muted">{titulo}</p>
      <p className="text-3xl font-bold">{valor}</p>
      <p className="text-sm text-muted">{detalle}</p>
    </div>
  );
}
