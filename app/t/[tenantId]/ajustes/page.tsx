"use client";

import { useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { messageFor } from "@/lib/api/errors";
import { tenants } from "@/lib/api/endpoints";
import type { Tenant, TenantSettings } from "@/lib/api/types";

/** Ajustes: datos del negocio, reglas de reserva, y la zona de peligro (suspender/eliminar). */
export default function AjustesPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const qc = useQueryClient();

  const tenantQ = useQuery({ queryKey: ["tenant", tenantId], queryFn: () => tenants.get(tenantId) });
  const settingsQ = useQuery({ queryKey: ["settings", tenantId], queryFn: () => tenants.settings(tenantId) });

  const invalidarTenant = () => qc.invalidateQueries({ queryKey: ["tenant", tenantId] });

  const guardarDatos = useMutation({
    mutationFn: (input: { name: string; timezone: string }) => tenants.update(tenantId, input),
    onSuccess: () => {
      toast.success("Guardado");
      void invalidarTenant();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const guardarReglas = useMutation({
    mutationFn: (input: Partial<TenantSettings>) => tenants.updateSettings(tenantId, input),
    onSuccess: () => {
      toast.success("Guardado");
      void qc.invalidateQueries({ queryKey: ["settings", tenantId] });
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (tenantQ.isPending || settingsQ.isPending) return <p className="p-8 font-mono font-bold uppercase">Cargando…</p>;
  if (tenantQ.isError) return <p className="p-8 font-bold">{messageFor(tenantQ.error)}</p>;
  if (settingsQ.isError) return <p className="p-8 font-bold">{messageFor(settingsQ.error)}</p>;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 p-8">
      <h1 className="text-4xl font-bold uppercase tracking-tight">Ajustes</h1>

      <DatosDelNegocio tenant={tenantQ.data!} busy={guardarDatos.isPending} onSubmit={(i) => guardarDatos.mutate(i)} />

      <ReglasDeReserva
        settings={settingsQ.data!}
        busy={guardarReglas.isPending}
        onSubmit={(i) => guardarReglas.mutate(i)}
      />

      <ZonaDePeligro tenantId={tenantId} tenant={tenantQ.data!} onChanged={invalidarTenant} />
    </main>
  );
}

/* ----------------------------- Datos del negocio ----------------------------- */

function DatosDelNegocio({
  tenant,
  busy,
  onSubmit,
}: {
  tenant: Tenant;
  busy: boolean;
  onSubmit: (input: { name: string; timezone: string }) => void;
}) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSubmit({
      name: String(f.get("name") ?? "").trim(),
      timezone: String(f.get("timezone") ?? "").trim(),
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold uppercase">Datos del negocio</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
        <Field name="name" label="Nombre" defaultValue={tenant.name} required maxLength={120} />
        <Field name="timezone" label="Zona horaria (IANA)" defaultValue={tenant.timezone} required />
        <p className="font-mono text-xs text-muted">
          Dirección pública: /{tenant.slug} · Moneda: {tenant.currency} · Idioma: {tenant.locale}
        </p>
        <Button type="submit" tone="confirmed" className="self-start" disabled={busy}>
          {busy ? "Guardando…" : "Guardar datos"}
        </Button>
      </form>
    </section>
  );
}

/* ----------------------------- Reglas de reserva ----------------------------- */

function ReglasDeReserva({
  settings,
  busy,
  onSubmit,
}: {
  settings: TenantSettings;
  busy: boolean;
  onSubmit: (input: Partial<TenantSettings>) => void;
}) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (name: string) => Number(f.get(name));
    onSubmit({
      minLeadMinutes: num("minLeadMinutes"),
      maxAdvanceDays: num("maxAdvanceDays"),
      cancelFreeUntilHours: num("cancelFreeUntilHours"),
      rescheduleFreeUntilHours: num("rescheduleFreeUntilHours"),
      maxActiveBookingsPerCustomer: num("maxActiveBookingsPerCustomer"),
      holdMinutes: num("holdMinutes"),
      slotGranularityMinutes: num("slotGranularityMinutes") as TenantSettings["slotGranularityMinutes"],
      autoConfirm: f.get("autoConfirm") === "on",
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold uppercase">Reglas de reserva</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
        <Field
          name="minLeadMinutes"
          label="Anticipación mínima para reservar (minutos)"
          type="number"
          min={0}
          max={43_200}
          defaultValue={settings.minLeadMinutes}
          required
        />
        <Field
          name="maxAdvanceDays"
          label="Hasta cuántos días a futuro se puede reservar"
          type="number"
          min={1}
          max={365}
          defaultValue={settings.maxAdvanceDays}
          required
        />
        <Field
          name="cancelFreeUntilHours"
          label="Cancelar sin cargo hasta (horas antes)"
          type="number"
          min={0}
          max={8_760}
          defaultValue={settings.cancelFreeUntilHours}
          required
        />
        <Field
          name="rescheduleFreeUntilHours"
          label="Cambiar la hora sin cargo hasta (horas antes)"
          type="number"
          min={0}
          max={8_760}
          defaultValue={settings.rescheduleFreeUntilHours}
          required
        />
        <Field
          name="maxActiveBookingsPerCustomer"
          label="Máximo de reservas activas por cliente"
          type="number"
          min={1}
          max={100}
          defaultValue={settings.maxActiveBookingsPerCustomer}
          required
        />
        <Field
          name="holdMinutes"
          label="Minutos que se retiene un horario mientras se confirma"
          type="number"
          min={1}
          max={60}
          defaultValue={settings.holdMinutes}
          required
        />
        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs font-bold uppercase">Intervalo entre horarios disponibles</span>
          <select
            name="slotGranularityMinutes"
            defaultValue={settings.slotGranularityMinutes}
            className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
          >
            {[5, 10, 15, 20, 30, 60].map((m) => (
              <option key={m} value={m}>
                {m} minutos
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="autoConfirm" defaultChecked={settings.autoConfirm} />
          Confirmar reservas automáticamente, sin revisión manual
        </label>
        <Button type="submit" tone="confirmed" className="self-start" disabled={busy}>
          {busy ? "Guardando…" : "Guardar reglas"}
        </Button>
      </form>
    </section>
  );
}

/* ------------------------------- Zona de peligro ------------------------------ */

function ZonaDePeligro({
  tenantId,
  tenant,
  onChanged,
}: {
  tenantId: string;
  tenant: Tenant;
  onChanged: () => void;
}) {
  const router = useRouter();
  const [confirmSlug, setConfirmSlug] = useState("");

  const suspender = useMutation({
    mutationFn: () => tenants.suspend(tenantId),
    onSuccess: () => {
      toast.success("Negocio suspendido");
      onChanged();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const reactivar = useMutation({
    mutationFn: () => tenants.reactivate(tenantId),
    onSuccess: () => {
      toast.success("Negocio reactivado");
      onChanged();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const eliminar = useMutation({
    mutationFn: () => tenants.remove(tenantId, confirmSlug),
    onSuccess: () => {
      toast.success("Negocio eliminado");
      router.push("/t");
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold uppercase">Zona de peligro</h2>
      <div className="flex flex-col gap-4 border border-ink bg-accent p-6 shadow-card">
        {tenant.status === "active" && (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm">
              Suspender cierra temporalmente la página pública y el acceso del equipo. Se puede reactivar después.
            </p>
            <Button
              tone="paper"
              onClick={() => {
                if (confirm("¿Suspender el negocio?")) suspender.mutate();
              }}
              disabled={suspender.isPending}
            >
              Suspender
            </Button>
          </div>
        )}

        {tenant.status === "suspended" && (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-bold">El negocio está suspendido.</p>
            <Button tone="confirmed" onClick={() => reactivar.mutate()} disabled={reactivar.isPending}>
              Reactivar
            </Button>
          </div>
        )}

        <hr className="border-ink" />

        <div className="flex flex-col gap-2">
          <p className="text-sm">
            Eliminar es definitivo: nadie va a poder volver a usar el negocio. Escribí{" "}
            <strong>{tenant.slug}</strong> para confirmar.
          </p>
          <div className="flex gap-3">
            <input
              value={confirmSlug}
              onChange={(e) => setConfirmSlug(e.target.value)}
              placeholder={tenant.slug}
              className="border border-ink bg-paper px-3 py-2 font-mono"
            />
            <Button
              tone="paper"
              onClick={() => {
                if (confirm("Esto elimina el negocio para siempre. ¿Confirmás?")) eliminar.mutate();
              }}
              disabled={eliminar.isPending || confirmSlug !== tenant.slug}
            >
              Eliminar negocio
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
