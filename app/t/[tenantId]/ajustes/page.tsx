"use client";

import { type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { messageFor } from "@/lib/api/errors";
import { tenants } from "@/lib/api/endpoints";
import type { Tenant, TenantSettings } from "@/lib/api/types";

/** Ajustes del negocio: datos, reglas de reserva, y cobro y WhatsApp. Suspender o eliminar lo hace la administración de la plataforma. */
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

  if (tenantQ.isPending || settingsQ.isPending) return <p className="p-4 md:p-8 font-mono font-bold uppercase">Cargando…</p>;
  if (tenantQ.isError) return <p className="p-4 md:p-8 font-bold">{messageFor(tenantQ.error)}</p>;
  if (settingsQ.isError) return <p className="p-4 md:p-8 font-bold">{messageFor(settingsQ.error)}</p>;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 p-4 md:p-8">
      <h1 className="text-3xl font-bold uppercase tracking-tight md:text-4xl">Ajustes</h1>

      <DatosDelNegocio tenant={tenantQ.data!} busy={guardarDatos.isPending} onSubmit={(i) => guardarDatos.mutate(i)} />

      <ReglasDeReserva
        settings={settingsQ.data!}
        busy={guardarReglas.isPending}
        onSubmit={(i) => guardarReglas.mutate(i)}
      />

      <CobroYWhatsapp
        settings={settingsQ.data!}
        busy={guardarReglas.isPending}
        onSubmit={(i) => guardarReglas.mutate(i)}
      />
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
      // La casilla dice "requiere mi confirmación": es lo contrario de confirmar sola.
      autoConfirm: f.get("requiereConfirmacion") !== "on",
      requireCustomerPhone: f.get("requireCustomerPhone") === "on",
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
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="requiereConfirmacion" defaultChecked={!settings.autoConfirm} className="mt-1" />
          <span>
            <strong>Las reservas requieren mi confirmación.</strong> Si no, se confirman solas (salvo los servicios que piden pago).
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="requireCustomerPhone" defaultChecked={settings.requireCustomerPhone} className="mt-1" />
          <span>
            <strong>El WhatsApp del cliente es obligatorio.</strong> Sin él no se puede reservar.
          </span>
        </label>
        <Button type="submit" tone="confirmed" className="self-start" disabled={busy}>
          {busy ? "Guardando…" : "Guardar reglas"}
        </Button>
      </form>
    </section>
  );
}

/* ------------------------------ Cobro y WhatsApp ----------------------------- */

function CobroYWhatsapp({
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
    // Un campo vacío se guarda como null: así un dato borrado deja de figurar en los mensajes.
    const texto = (name: string) => String(f.get(name) ?? "").trim() || null;
    onSubmit({
      whatsappPhone: texto("whatsappPhone"),
      paymentHolder: texto("paymentHolder"),
      paymentAccount: texto("paymentAccount"),
      paymentAlias: texto("paymentAlias"),
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold uppercase">Cobro y WhatsApp</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
        <p className="text-sm">
          Para los servicios que piden pago previo, el cliente recibe por WhatsApp el monto, la cuenta y el alias, y
          te manda el comprobante a este número. Los servicios se marcan en la pestaña Servicios.
        </p>
        <Field
          name="whatsappPhone"
          label="WhatsApp del negocio (con código de país)"
          placeholder="+54 11 5555-0100"
          defaultValue={settings.whatsappPhone ?? ""}
          maxLength={30}
        />
        <Field name="paymentHolder" label="Titular de la cuenta" defaultValue={settings.paymentHolder ?? ""} maxLength={120} />
        <Field name="paymentAccount" label="Cuenta (CBU o número)" defaultValue={settings.paymentAccount ?? ""} maxLength={120} />
        <Field name="paymentAlias" label="Alias" defaultValue={settings.paymentAlias ?? ""} maxLength={120} />
        <Button type="submit" tone="confirmed" className="self-start" disabled={busy}>
          {busy ? "Guardando…" : "Guardar cobro y WhatsApp"}
        </Button>
      </form>
    </section>
  );
}
