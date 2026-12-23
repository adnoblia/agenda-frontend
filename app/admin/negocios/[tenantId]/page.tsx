"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { admin } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/api/errors";
import { Cargando, EstadoBadge } from "@/app/admin/ui";

/** Un negocio: su estado, sus sedes (cada una se suspende por separado) y sus personas. Eliminar exige el slug exacto. */
export default function AdminNegocio() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const qc = useQueryClient();
  const router = useRouter();
  const [confirmSlug, setConfirmSlug] = useState("");

  const detalle = useQuery({ queryKey: ["admin", "tenant", tenantId], queryFn: () => admin.tenant(tenantId) });

  const refrescar = () => qc.invalidateQueries({ queryKey: ["admin"] });

  const estado = useMutation({
    mutationFn: (suspender: boolean) =>
      suspender ? admin.suspendTenant(tenantId) : admin.reactivateTenant(tenantId),
    onSuccess: (_d, suspender) => {
      toast.success(suspender ? "Negocio suspendido" : "Negocio reactivado");
      void refrescar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const sede = useMutation({
    mutationFn: ({ id, suspender }: { id: string; suspender: boolean }) =>
      suspender ? admin.suspendLocation(tenantId, id) : admin.reactivateLocation(tenantId, id),
    onSuccess: (_d, v) => {
      toast.success(v.suspender ? "Sede suspendida" : "Sede reactivada");
      void refrescar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const eliminar = useMutation({
    mutationFn: () => admin.deleteTenant(tenantId, confirmSlug),
    onSuccess: () => {
      toast.success("Negocio eliminado");
      void refrescar();
      router.push("/admin");
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (detalle.isPending) return <main className="p-4 md:p-8"><Cargando /></main>;
  if (detalle.isError) return <main className="p-4 md:p-8 font-bold">{messageFor(detalle.error)}</main>;

  const n = detalle.data;
  const eliminado = n.status === "deleted";
  const busy = estado.isPending || sede.isPending || eliminar.isPending;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 p-4 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs font-bold uppercase text-muted">Negocio</p>
          <h1 className="truncate text-4xl font-bold uppercase tracking-tight">{n.name}</h1>
          <p className="font-mono text-xs font-bold uppercase text-muted">
            /{n.slug} · {n.timezone}
          </p>
        </div>
        <EstadoBadge estado={n.status} />
      </div>

      {!eliminado && (
        <section className="flex flex-col gap-3 border border-ink bg-card p-5 shadow-card">
          <h2 className="font-mono text-xs font-bold uppercase text-muted">Estado del negocio</h2>
          <p className="text-sm">
            Suspender cierra el negocio, a su personal y su página pública hasta que lo reactives.
          </p>
          {n.status === "active" ? (
            <Button tone="accent" disabled={busy} onClick={() => estado.mutate(true)} className="self-start">
              Suspender negocio
            </Button>
          ) : (
            <Button tone="confirmed" disabled={busy} onClick={() => estado.mutate(false)} className="self-start">
              Reactivar negocio
            </Button>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-mono text-xs font-bold uppercase text-muted">Sedes · {n.sedes.length}</h2>
        {n.sedes.length === 0 && <p>Este negocio no tiene sedes cargadas.</p>}
        <ul className="flex flex-col gap-2">
          {n.sedes.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 border border-ink bg-card p-4 shadow-card"
            >
              <div className="min-w-0">
                <p className="font-bold uppercase">{s.name}</p>
                <p className="font-mono text-xs uppercase text-muted">
                  {s.timezone} · {s.suspended ? "Suspendida" : s.active ? "Activa" : "Inactiva"}
                </p>
              </div>
              <Button
                tone={s.suspended ? "confirmed" : "accent"}
                disabled={busy || eliminado}
                onClick={() => sede.mutate({ id: s.id, suspender: !s.suspended })}
              >
                {s.suspended ? "Reactivar sede" : "Suspender sede"}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-mono text-xs font-bold uppercase text-muted">Personas · {n.personas.length}</h2>
        <ul className="flex flex-col gap-2">
          {n.personas.map((p) => (
            <li key={p.membershipId} className="border border-ink bg-card p-4 shadow-card">
              <p className="font-bold">{p.name}</p>
              <p className="font-mono text-xs uppercase text-muted">
                {p.email} · {p.role} · {p.status}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {!eliminado && (
        <section className="flex flex-col gap-3 border border-ink bg-hold p-5 shadow-lift">
          <h2 className="text-2xl font-bold uppercase">Eliminar negocio</h2>
          <p className="text-sm">
            Es una baja definitiva: el negocio deja de funcionar y su URL queda reservada. Los datos se conservan. Para
            confirmar, escribí su URL exacta: <span className="font-mono font-bold">{n.slug}</span>
          </p>
          <input
            value={confirmSlug}
            onChange={(e) => setConfirmSlug(e.target.value)}
            aria-label="Confirmar la URL del negocio"
            className="border border-ink bg-paper px-3 py-2 font-mono outline-none focus:bg-card"
          />
          <Button
            tone="ink"
            disabled={busy || confirmSlug !== n.slug}
            onClick={() => eliminar.mutate()}
            className="self-start"
          >
            Eliminar negocio
          </Button>
        </section>
      )}
    </main>
  );
}
