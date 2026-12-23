"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { messageFor } from "@/lib/api/errors";
import { createService, services as listServices, tenants, updateService, type ServiceInput } from "@/lib/api/endpoints";
import type { ServiceView, TenantSettings } from "@/lib/api/types";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/time";

/** ABM de servicios. El back no tiene DELETE: dar de baja es `active: false`. */
export default function CatalogoPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const qc = useQueryClient();

  const tenant = useQuery({ queryKey: ["tenant", tenantId], queryFn: () => tenants.get(tenantId) });
  const svcs = useQuery({ queryKey: ["services", tenantId], queryFn: () => listServices(tenantId) });
  const ajustes = useQuery({ queryKey: ["settings", tenantId], queryFn: () => tenants.settings(tenantId) });
  const moneda = tenant.data?.currency ?? "ARS";
  const categorias = Array.from(new Set((svcs.data ?? []).map((s) => s.category).filter((c): c is string => !!c))).sort();

  const [editando, setEditando] = useState<ServiceView | "nuevo" | null>(null);

  const invalidar = () => qc.invalidateQueries({ queryKey: ["services", tenantId] });

  const crear = useMutation({
    mutationFn: (input: ServiceInput) => createService(tenantId, input),
    onSuccess: () => {
      toast.success("Servicio creado");
      setEditando(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const actualizar = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<ServiceInput> }) => updateService(tenantId, id, input),
    onSuccess: () => {
      toast.success("Guardado");
      setEditando(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 md:p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold uppercase tracking-tight md:text-4xl">Servicios</h1>
        {editando === null && (
          <Button tone="confirmed" onClick={() => setEditando("nuevo")}>
            + Nuevo
          </Button>
        )}
      </div>

      {editando !== null && (
        <ServicioForm
          servicio={editando === "nuevo" ? undefined : editando}
          moneda={moneda}
          tenantId={tenantId}
          categorias={categorias}
          faltantesCobro={ajustes.data ? faltantesDeCobro(ajustes.data) : []}
          busy={crear.isPending || actualizar.isPending}
          onCancel={() => setEditando(null)}
          onSubmit={(input) =>
            editando === "nuevo" ? crear.mutate(input) : actualizar.mutate({ id: editando.id, input })
          }
        />
      )}

      {svcs.isPending && <p className="font-mono font-bold uppercase">Cargando…</p>}
      {svcs.isError && <p className="font-bold">{messageFor(svcs.error)}</p>}

      {svcs.data && svcs.data.length === 0 && editando === null && (
        <div className="border border-ink bg-hold p-6 shadow-lift">
          <p className="text-3xl font-bold uppercase">Todavía no hay servicios</p>
          <p className="mt-2 text-lg">Creá el primero para que aparezca en tu página pública.</p>
        </div>
      )}

      {svcs.data && svcs.data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {svcs.data.map((s) => (
            <li
              key={s.id}
              className={`flex items-center justify-between gap-4 border border-ink p-4 shadow-card ${
                s.active ? "bg-card" : "bg-paper opacity-60"
              }`}
            >
              <div className="min-w-0">
                <p className="text-xl font-bold uppercase tracking-tight">{s.name}</p>
                <p className="font-mono text-xs font-bold uppercase text-muted">
                  {s.category && `${s.category} · `}
                  {formatDuration(s.durationMinutes)} · {formatPrice(s.priceCents, s.currency, tenant.data?.locale ?? "es-AR")}
                  {s.requiresPayment && " · pide pago previo"}
                  {!s.active && " · pausado"}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button tone="paper" onClick={() => setEditando(s)}>
                  Editar
                </Button>
                <Button
                  tone={s.active ? "accent" : "confirmed"}
                  onClick={() => actualizar.mutate({ id: s.id, input: { active: !s.active } })}
                  disabled={actualizar.isPending}
                >
                  {s.active ? "Pausar" : "Activar"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

/** Qué datos de cobro faltan para que un servicio pueda pedir pago previo. Vacío: está todo. */
function faltantesDeCobro(a: TenantSettings): string[] {
  const faltan: string[] = [];
  if (!a.paymentHolder) faltan.push("titular");
  if (!a.paymentAccount) faltan.push("cuenta");
  if (!a.paymentAlias) faltan.push("alias");
  if (!a.whatsappPhone) faltan.push("WhatsApp del negocio");
  return faltan;
}

function ServicioForm({
  servicio,
  moneda,
  tenantId,
  categorias,
  faltantesCobro,
  busy,
  onSubmit,
  onCancel,
}: {
  servicio?: ServiceView;
  moneda: string;
  tenantId: string;
  categorias: string[];
  faltantesCobro: string[];
  busy: boolean;
  onSubmit: (input: ServiceInput) => void;
  onCancel: () => void;
}) {
  const [pidePago, setPidePago] = useState(servicio?.requiresPayment ?? false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const precio = parseFloat(String(f.get("precio") ?? "0").replace(",", ".")) || 0;
    const categoria = String(f.get("category") ?? "").trim();
    onSubmit({
      name: String(f.get("name") ?? "").trim(),
      durationMinutes: Number(f.get("durationMinutes")),
      priceCents: Math.round(precio * 100),
      currency: moneda,
      category: categoria === "" ? null : categoria,
      bufferBeforeMinutes: Number(f.get("bufferBeforeMinutes") ?? 0),
      bufferAfterMinutes: Number(f.get("bufferAfterMinutes") ?? 0),
      requiresPayment: pidePago,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <Field name="name" label="Nombre" defaultValue={servicio?.name} required maxLength={120} autoFocus />
      <Field
        name="category"
        label="Categoría (opcional)"
        defaultValue={servicio?.category ?? ""}
        maxLength={60}
        placeholder="Ej: Cabello, Barba, Color…"
        list="categorias-del-negocio"
        autoComplete="off"
      />
      <datalist id="categorias-del-negocio">
        {categorias.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div className="grid grid-cols-2 gap-4">
        <Field
          name="durationMinutes"
          label="Duración (min)"
          type="number"
          min={5}
          max={1440}
          defaultValue={servicio?.durationMinutes ?? 30}
          required
        />
        <Field
          name="precio"
          label={`Precio (${moneda})`}
          type="number"
          step="0.01"
          min={0}
          defaultValue={servicio ? servicio.priceCents / 100 : 0}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field
          name="bufferBeforeMinutes"
          label="Antes (min)"
          type="number"
          min={0}
          max={240}
          defaultValue={servicio?.bufferBeforeMinutes ?? 0}
        />
        <Field
          name="bufferAfterMinutes"
          label="Después (min)"
          type="number"
          min={0}
          max={240}
          defaultValue={servicio?.bufferAfterMinutes ?? 0}
        />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={pidePago} onChange={(e) => setPidePago(e.target.checked)} className="mt-1" />
        <span>
          <strong>Pide pago previo por transferencia.</strong> La reserva queda pendiente: el cliente recibe la cuenta y
          el alias, y se confirma cuando llega el comprobante.
        </span>
      </label>
      {pidePago && faltantesCobro.length > 0 && (
        <p className="border border-ink bg-hold p-3 text-sm">
          Antes de guardar, completá en Ajustes: {faltantesCobro.join(", ")}.{" "}
          <Link href={`/t/${tenantId}/ajustes`} className="font-bold underline">
            Ir a Ajustes →
          </Link>
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy}>
          {busy ? "Guardando…" : servicio ? "Guardar cambios" : "Crear servicio"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
