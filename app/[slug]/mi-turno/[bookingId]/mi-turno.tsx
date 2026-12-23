"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Button } from "@/components/ui/button";
import { StatusSticker } from "@/components/ui/sticker";
import { ApiError } from "@/lib/api/client";
import { publicBookings, publicCatalog } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/api/errors";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/time";
import { ElegirHorario } from "../../reserva";
import type { PublicSlot } from "@/lib/api/types";

/** Ver, cancelar o cambiar la hora de un turno, identificándose con el token que viene en la URL. */
export function MiTurno() {
  const { slug, bookingId } = useParams<{ slug: string; bookingId: string }>();
  const token = useSearchParams().get("t");
  const qc = useQueryClient();
  const [cambiando, setCambiando] = useState(false);

  const catalogo = useQuery({ queryKey: ["catalogo-publico", slug], queryFn: () => publicCatalog(slug) });
  const booking = useQuery({
    queryKey: ["mi-turno", slug, bookingId, token],
    queryFn: () => publicBookings.get(slug, bookingId, token!),
    enabled: !!token,
  });

  const invalidar = () => qc.invalidateQueries({ queryKey: ["mi-turno", slug, bookingId, token] });

  const cancelar = useMutation({
    mutationFn: () => publicBookings.cancel(slug, bookingId, token!),
    onSuccess: () => {
      toast.success("Turno cancelado");
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const reprogramar = useMutation({
    mutationFn: (slot: PublicSlot) => publicBookings.reschedule(slug, bookingId, token!, slot.startsAt),
    onSuccess: () => {
      toast.success("Turno cambiado de horario");
      setCambiando(false);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (!token) return <SinToken slug={slug} />;
  if (catalogo.isPending || booking.isPending) return <Cargando />;
  if (catalogo.isError) return <Problema mensaje={messageFor(catalogo.error)} />;
  if (booking.isError) {
    // 404 con token vale tanto para "no existe" como "token equivocado": el back no distingue a propósito.
    if (booking.error instanceof ApiError && booking.error.status === 404) return <SinToken slug={slug} />;
    return <Problema mensaje={messageFor(booking.error)} />;
  }

  const b = booking.data;
  const { tenant } = catalogo.data;
  const servicio = catalogo.data.services.find((s) => s.id === b.serviceId);
  const seCancela = b.status === "cancelled" || b.status === "expired";
  const puedeGestionar = !seCancela && b.status !== "completed" && b.status !== "no_show";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 md:p-8">
      <header className="flex items-center justify-between font-mono text-xs font-bold uppercase text-muted">
        <span>{tenant.name}</span>
        <Link href={`/${slug}`} className="underline decoration-[3px] underline-offset-4">
          Ver catálogo
        </Link>
      </header>

      <div className="flex flex-col gap-3 border border-ink bg-card p-6 shadow-lift">
        <StatusSticker status={b.status} />
        <p className="text-2xl font-bold uppercase">
          {DateTime.fromISO(b.startsAt, { zone: tenant.timezone }).toFormat("cccc d 'de' LLLL 'a las' HH:mm")}
        </p>
        <p className="font-mono text-sm text-muted">
          {servicio?.name ?? "Servicio"} · {formatDuration(b.durationMinutes)} ·{" "}
          {formatPrice(b.priceCents, b.currency, tenant.locale)}
        </p>
        {b.cancelReason && <p className="text-sm">Motivo: {b.cancelReason}</p>}
      </div>

      {puedeGestionar && !cambiando && (
        <div className="flex flex-wrap gap-3">
          <Button tone="accent" onClick={() => setCambiando(true)}>
            Cambiar horario
          </Button>
          <Button
            tone="paper"
            disabled={cancelar.isPending}
            onClick={() => {
              if (confirm("¿Cancelar este turno?")) cancelar.mutate();
            }}
          >
            {cancelar.isPending ? "Cancelando…" : "Cancelar turno"}
          </Button>
        </div>
      )}

      {cambiando && b.serviceId && (
        <div className="flex flex-col gap-3 border border-ink bg-card p-4 shadow-card">
          <div className="flex items-center justify-between">
            <p className="font-mono text-xs font-bold uppercase">Elegí el nuevo horario</p>
            <Button tone="paper" onClick={() => setCambiando(false)}>
              Cancelar
            </Button>
          </div>
          <ElegirHorario
            slug={slug}
            catalogo={catalogo.data}
            servicioId={b.serviceId}
            onElegir={(slot) => reprogramar.mutate(slot)}
          />
        </div>
      )}
    </main>
  );
}

function Cargando() {
  return <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">Cargando…</main>;
}

function Problema({ mensaje }: { mensaje: string }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-4 md:p-8">
      <div className="border border-ink bg-card p-6 shadow-lift">
        <p className="text-2xl font-bold uppercase">No pudimos cargar tu turno</p>
        <p className="mt-2">{mensaje}</p>
      </div>
    </main>
  );
}

/** Sin token válido no hay forma de saber de quién es el turno: el back ni distingue el motivo. */
function SinToken({ slug }: { slug: string }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-4 md:p-8">
      <div className="border border-ink bg-accent p-6 shadow-lift">
        <p className="text-2xl font-bold uppercase">No encontramos ese turno</p>
        <p className="mt-2">
          El link está incompleto o ya no es válido. Si lo perdiste, pedile al negocio que te ayude a ubicar tu
          turno.
        </p>
      </div>
      <Link href={`/${slug}`} className="font-mono text-xs font-bold uppercase underline decoration-[3px] underline-offset-4">
        ← Ver el catálogo
      </Link>
    </main>
  );
}
