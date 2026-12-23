"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { DateTime } from "luxon";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { publicAvailability, publicBookings, publicLocations } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/api/errors";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/time";
import type { CreatedBooking, PublicCatalog, PublicSlot } from "@/lib/api/types";

type Paso = "horario" | "datos" | "repaso" | "listo";

/**
 * Flujo de reserva sin cuenta: elegir horario -> datos -> repaso con cuenta regresiva (el hold
 * del back dura `holdMinutes`) -> confirmar. El `manageToken` que devuelve el hold solo se puede
 * ver una vez, por eso el paso "listo" lo deja guardado en un link para copiar.
 */
export function Reserva({
  slug,
  catalogo,
  servicioId,
  onVolver,
}: {
  slug: string;
  catalogo: PublicCatalog;
  servicioId: string;
  onVolver: () => void;
}) {
  const servicio = catalogo.services.find((s) => s.id === servicioId);
  const [paso, setPaso] = useState<Paso>("horario");
  const [slot, setSlot] = useState<PublicSlot | null>(null);
  const [reserva, setReserva] = useState<CreatedBooking | null>(null);
  const [idemKey] = useState(() => crypto.randomUUID());

  if (!servicio) return null;

  function elegirSlot(s: PublicSlot) {
    setSlot(s);
    setPaso("datos");
  }

  function volverAlHorario() {
    setReserva(null);
    setSlot(null);
    setPaso("horario");
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 md:p-8">
      <button
        onClick={paso === "horario" ? onVolver : volverAlHorario}
        className="self-start font-mono text-xs font-bold uppercase underline decoration-[3px] underline-offset-4"
      >
        ← {paso === "horario" ? "Volver al catálogo" : "Elegir otro horario"}
      </button>

      <Progreso paso={paso} />

      <div>
        <p className="font-mono text-xs font-bold uppercase text-muted">Reservando</p>
        <h1 className="text-3xl font-bold uppercase tracking-tight">{servicio.name}</h1>
        <p className="font-mono text-xs font-bold uppercase text-muted">
          {formatDuration(servicio.durationMinutes)} ·{" "}
          {formatPrice(servicio.priceCents, servicio.currency, catalogo.tenant.locale)}
        </p>
      </div>

      {paso === "horario" && (
        <ElegirHorario slug={slug} catalogo={catalogo} servicioId={servicioId} onElegir={elegirSlot} />
      )}

      {paso === "datos" && slot && (
        <PasoDatos
          servicio={servicio}
          slot={slot}
          locale={catalogo.tenant.locale}
          telefonoObligatorio={catalogo.tenant.requireCustomerPhone || servicio.requiresPayment}
          slug={slug}
          servicioId={servicioId}
          idemKey={idemKey}
          onReservado={(r) => {
            setReserva(r);
            setPaso("repaso");
          }}
          onVolver={() => setPaso("horario")}
        />
      )}

      {paso === "repaso" && reserva && (
        <PasoRepaso
          slug={slug}
          catalogo={catalogo}
          servicio={servicio}
          reserva={reserva}
          onConfirmado={(booking) => {
            setReserva({ ...reserva, booking });
            setPaso("listo");
          }}
          onVencido={volverAlHorario}
          onCancelar={volverAlHorario}
        />
      )}

      {paso === "listo" && reserva && (
        <PasoListo
          slug={slug}
          reserva={reserva}
          pago={servicio.requiresPayment ? catalogo.tenant.payment : null}
          monto={formatPrice(reserva.booking.priceCents, reserva.booking.currency, catalogo.tenant.locale)}
          servicioNombre={servicio.name}
        />
      )}
    </main>
  );
}

const PASOS: { key: Paso; label: string }[] = [
  { key: "horario", label: "Horario" },
  { key: "datos", label: "Datos" },
  { key: "repaso", label: "Confirmá" },
  { key: "listo", label: "Listo" },
];

/** Barra de 4 tramos arriba del flujo: cuánto falta para terminar de reservar. */
function Progreso({ paso }: { paso: Paso }) {
  const actual = PASOS.findIndex((p) => p.key === paso);
  return (
    <div className="grid grid-cols-4 gap-2">
      {PASOS.map((p, i) => (
        <div key={p.key} className="flex flex-col gap-1">
          <div className={`h-[4px] ${i <= actual ? "bg-ink" : "bg-ink/15"}`} />
          <span className={`font-mono text-[10px] font-bold uppercase ${i <= actual ? "text-ink" : "text-muted"}`}>
            {p.label}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ Horario ------------------------------ */

/** Lista de horarios libres de un servicio, agrupados por día. Se reusa en el repaso y en "mi turno". */
export function ElegirHorario({
  slug,
  catalogo,
  servicioId,
  onElegir,
}: {
  slug: string;
  catalogo: PublicCatalog;
  servicioId: string;
  onElegir: (slot: PublicSlot) => void;
}) {
  const hoy = DateTime.now().setZone(catalogo.tenant.timezone);
  const disponibilidad = useQuery({
    queryKey: ["disponibilidad", slug, servicioId],
    queryFn: () =>
      publicAvailability(slug, {
        serviceId: servicioId,
        from: hoy.toISODate()!,
        to: hoy.plus({ days: 13 }).toISODate()!,
      }),
  });

  const recursos = catalogo.resources.filter((r) => r.serviceIds.includes(servicioId));
  const multiplesRecursos = recursos.length > 1;
  const nombreRecurso = (id: string) => catalogo.resources.find((r) => r.id === id)?.name ?? "";
  // Sedes donde se hace este servicio. Si hay más de una, el cliente elige sede antes de ver horarios.
  const sedesDelServicio = [...new Set(recursos.map((r) => r.locationId).filter((x): x is string => !!x))];
  const sedes = useQuery({
    queryKey: ["sedes-publicas", slug],
    queryFn: () => publicLocations(slug),
    enabled: sedesDelServicio.length > 1,
  });
  const [sedeElegida, setSedeElegida] = useState<string | null>(null);
  const sedeActiva = sedeElegida && sedesDelServicio.includes(sedeElegida) ? sedeElegida : (sedesDelServicio[0] ?? null);
  const sedeDeRecurso = new Map(recursos.map((r) => [r.id, r.locationId]));

  const slots = (disponibilidad.data?.slots ?? []).filter(
    (s) => sedesDelServicio.length < 2 || sedeDeRecurso.get(s.resourceId) === sedeActiva,
  );
  const porDia = (() => {
    const map = new Map<string, PublicSlot[]>();
    for (const s of slots) map.set(s.localDate, [...(map.get(s.localDate) ?? []), s]);
    return Array.from(map.entries());
  })();

  const [fecha, setFecha] = useState<string | null>(null);

  if (disponibilidad.isPending) return <p className="font-mono font-bold uppercase">Buscando horarios…</p>;
  if (disponibilidad.isError) return <p className="font-bold">{messageFor(disponibilidad.error)}</p>;

  if (porDia.length === 0) {
    return (
      <div className="border border-ink bg-hold p-6 shadow-lift">
        <p className="text-2xl font-bold uppercase">No hay horarios libres</p>
        <p className="mt-2">No encontramos huecos en las próximas dos semanas. Volvé a probar más adelante.</p>
      </div>
    );
  }

  const fechaActiva = (fecha && porDia.some(([f]) => f === fecha) ? fecha : porDia[0][0]) as string;
  const slotsDelDia = porDia.find(([f]) => f === fechaActiva)?.[1] ?? [];

  return (
    <div className="flex flex-col gap-4">
      {sedesDelServicio.length > 1 && (
        <div>
          <p className="font-mono text-xs font-bold uppercase text-muted">Sede</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {sedesDelServicio.map((id) => (
              <button
                key={id}
                aria-pressed={id === sedeActiva}
                onClick={() => {
                  setSedeElegida(id);
                  setFecha(null);
                }}
                className={`border border-ink px-4 py-2 font-mono text-xs font-bold uppercase ${
                  id === sedeActiva ? "bg-ink text-paper" : "bg-card"
                }`}
              >
                {sedes.data?.find((l) => l.id === id)?.name ?? "Sede"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="font-mono text-xs font-bold uppercase text-muted">Día</p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {porDia.map(([f, slots]) => {
            const d = DateTime.fromISO(f, { zone: catalogo.tenant.timezone });
            const activo = f === fechaActiva;
            return (
              <button
                key={f}
                onClick={() => setFecha(f)}
                className={`flex w-[68px] shrink-0 flex-col items-center justify-center gap-1 border border-ink px-1 py-3 transition-transform ${
                  activo ? "bg-ink text-paper shadow-card -translate-x-0.5 -translate-y-0.5" : "bg-card"
                }`}
              >
                <span className="font-mono text-[10px] font-bold uppercase">{d.toFormat("ccc")}</span>
                <span className="text-2xl font-bold leading-none">{d.day}</span>
                <span className="font-mono text-[10px]">{slots.length} libres</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <p className="font-mono text-xs font-bold uppercase text-muted">Hora</p>
          <p className="font-mono text-xs text-muted">
            {DateTime.fromISO(fechaActiva, { zone: catalogo.tenant.timezone }).toFormat("cccc d 'de' LLLL")}
          </p>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {slotsDelDia.map((s) => (
            <Button
              key={`${s.resourceId}-${s.startsAt}`}
              tone="sky"
              onClick={() => onElegir(s)}
              className="flex flex-col items-center gap-0.5 text-sm normal-case"
            >
              {s.localTime}
              {multiplesRecursos && (
                <span className="font-mono text-[10px] font-normal normal-case">{nombreRecurso(s.resourceId)}</span>
              )}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Datos -------------------------------- */

function PasoDatos({
  slug,
  servicio,
  servicioId,
  slot,
  locale,
  telefonoObligatorio,
  idemKey,
  onReservado,
  onVolver,
}: {
  slug: string;
  servicio: PublicCatalog["services"][number];
  servicioId: string;
  slot: PublicSlot;
  locale: string;
  /** El negocio lo pide siempre, o el servicio cobra por adelantado (hay que poder escribirle). */
  telefonoObligatorio: boolean;
  idemKey: string;
  onReservado: (r: CreatedBooking) => void;
  onVolver: () => void;
}) {
  const crear = useMutation({
    mutationFn: (customer: { name: string; email?: string; phone?: string }) =>
      publicBookings.hold(slug, { serviceId: servicioId, resourceId: slot.resourceId, startsAt: slot.startsAt, customer }, idemKey),
    onSuccess: onReservado,
    onError: (err) => toast.error(messageFor(err)),
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    crear.mutate({
      name: String(f.get("name") ?? "").trim(),
      email: String(f.get("email") ?? "").trim() || undefined,
      phone: String(f.get("phone") ?? "").trim() || undefined,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 border border-ink bg-confirmed p-4">
        <span className="text-lg font-bold uppercase tracking-tight">{servicio.name}</span>
        <span className="font-mono text-xs font-bold uppercase">
          {DateTime.fromISO(slot.startsAt, { zone: slot.timezone }).toFormat("cccc d 'de' LLLL 'a las' HH:mm")}
        </span>
        <span className="font-mono text-xs">
          {formatDuration(servicio.durationMinutes)} · {formatPrice(servicio.priceCents, servicio.currency, locale)}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
        <Field name="name" label="Tu nombre" required maxLength={120} autoFocus />
        <Field name="email" label="Email (opcional)" type="email" />
        <Field
          name="phone"
          type="tel"
          label={telefonoObligatorio ? "WhatsApp" : "WhatsApp (opcional)"}
          required={telefonoObligatorio}
        />
        {telefonoObligatorio && (
          <p className="font-mono text-xs text-muted">Te escribimos por WhatsApp sobre tu turno.</p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" tone="confirmed" disabled={crear.isPending}>
            {crear.isPending ? "Reservando…" : "Reservar este horario"}
          </Button>
          <Button type="button" tone="paper" onClick={onVolver}>
            Volver
          </Button>
        </div>
      </form>
    </div>
  );
}

/* ------------------------------- Repaso -------------------------------- */

function PasoRepaso({
  slug,
  catalogo,
  servicio,
  reserva,
  onConfirmado,
  onVencido,
  onCancelar,
}: {
  slug: string;
  catalogo: PublicCatalog;
  servicio: PublicCatalog["services"][number];
  reserva: CreatedBooking;
  onConfirmado: (b: CreatedBooking["booking"]) => void;
  onVencido: () => void;
  onCancelar: () => void;
}) {
  const { booking, manageToken } = reserva;

  const confirmar = useMutation({
    mutationFn: () => publicBookings.confirm(slug, booking.id, manageToken!),
    onSuccess: onConfirmado,
    onError: (err) => toast.error(messageFor(err)),
  });

  const cancelar = useMutation({
    mutationFn: () => publicBookings.cancel(slug, booking.id, manageToken!),
    onSuccess: onCancelar,
    onError: () => onCancelar(), // si ya venció o lo que sea, igual volvemos a elegir horario
  });

  return (
    <div className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-lift">
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs font-bold uppercase text-muted">Confirmá tu turno</p>
        {booking.holdExpiresAt && <CuentaRegresiva hasta={booking.holdExpiresAt} onVencido={onVencido} />}
      </div>

      <div>
        <p className="text-2xl font-bold uppercase">
          {DateTime.fromISO(booking.startsAt, { zone: catalogo.tenant.timezone }).toFormat("cccc d 'de' LLLL 'a las' HH:mm")}
        </p>
        <p className="font-mono text-sm text-muted">
          {servicio.name} · {formatDuration(servicio.durationMinutes)} ·{" "}
          {formatPrice(booking.priceCents, booking.currency, catalogo.tenant.locale)}
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button tone="confirmed" disabled={confirmar.isPending} onClick={() => confirmar.mutate()}>
          {confirmar.isPending ? "Confirmando…" : "Confirmar"}
        </Button>
        <Button tone="paper" disabled={cancelar.isPending} onClick={() => cancelar.mutate()}>
          Cancelar y elegir otro horario
        </Button>
      </div>
    </div>
  );
}

function CuentaRegresiva({ hasta, onVencido }: { hasta: string; onVencido: () => void }) {
  const [restanteMs, setRestanteMs] = useState(() => DateTime.fromISO(hasta).diffNow().as("milliseconds"));

  useEffect(() => {
    const id = setInterval(() => setRestanteMs(DateTime.fromISO(hasta).diffNow().as("milliseconds")), 1000);
    return () => clearInterval(id);
  }, [hasta]);

  useEffect(() => {
    if (restanteMs <= 0) onVencido();
  }, [restanteMs, onVencido]);

  const totalSeg = Math.max(0, Math.floor(restanteMs / 1000));
  const min = Math.floor(totalSeg / 60);
  const seg = totalSeg % 60;
  return (
    <span className={`font-mono text-2xl font-bold ${totalSeg <= 60 ? "text-hold" : ""}`}>
      {min}:{seg.toString().padStart(2, "0")}
    </span>
  );
}

/* -------------------------------- Listo -------------------------------- */

type Pago = PublicCatalog["tenant"]["payment"];

function PasoListo({
  slug,
  reserva,
  pago,
  monto,
  servicioNombre,
}: {
  slug: string;
  reserva: CreatedBooking;
  /** Solo para servicios con pago previo: a dónde transferir. */
  pago: Pago | null;
  monto: string;
  servicioNombre: string;
}) {
  const { booking, manageToken } = reserva;
  const link = manageToken ? `/${slug}/mi-turno/${booking.id}?t=${manageToken}` : null;
  const [copiado, setCopiado] = useState(false);

  return (
    <div className="flex flex-col gap-4 border border-ink bg-confirmed p-6 shadow-[6px_6px_0_var(--ink)]">
      <p className="font-mono text-xs font-bold uppercase tracking-[0.08em]">
        {booking.status === "confirmed" ? "Reserva confirmada" : "Reserva pedida"}
      </p>
      <p className="text-4xl leading-none font-bold tracking-tight uppercase">
        {booking.status === "confirmed" ? "¡Turno confirmado!" : "¡Turno pedido!"}
      </p>
      <p>
        {booking.status === "confirmed"
          ? "Te esperamos en el horario elegido."
          : "El negocio todavía tiene que confirmarlo. Te va a avisar en cuanto lo haga."}
      </p>

      {pago && booking.status !== "confirmed" && (
        <InstruccionesDePago pago={pago} monto={monto} servicio={servicioNombre} />
      )}

      {link && (
        <div className="flex flex-col gap-2 border-t border-ink pt-4">
          <p className="font-mono text-xs font-bold uppercase">Guardá este link para ver o cancelar tu turno</p>
          <div className="flex gap-2">
            <input
              readOnly
              value={typeof window !== "undefined" ? `${window.location.origin}${link}` : link}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 truncate border border-ink bg-paper px-2 py-1 font-mono text-xs"
            />
            <Button
              tone="ink"
              onClick={() => {
                void navigator.clipboard.writeText(`${window.location.origin}${link}`);
                setCopiado(true);
                setTimeout(() => setCopiado(false), 2000);
              }}
            >
              {copiado ? "✓" : "Copiar"}
            </Button>
          </div>
          <p className="text-sm">No se puede recuperar después: si lo perdés, tenés que pedirle al negocio que te ayude.</p>
          <Link href={link} className="font-mono text-xs font-bold uppercase underline decoration-[3px] underline-offset-4">
            Ver mi turno →
          </Link>
        </div>
      )}
    </div>
  );
}

/** Datos para transferir y a dónde mandar el comprobante. El turno se confirma cuando el negocio lo revisa. */
function InstruccionesDePago({ pago, monto, servicio }: { pago: Pago; monto: string; servicio: string }) {
  const digitos = pago.whatsappPhone?.replace(/\D/g, "") ?? "";
  const texto = `Hola! Te envío el comprobante de la transferencia por mi turno de ${servicio}.`;
  return (
    <div className="flex flex-col gap-2 border border-ink bg-card p-4">
      <p className="font-mono text-xs font-bold uppercase">Pagá para confirmar · {monto}</p>
      {pago.holder && (
        <p>
          <span className="font-mono text-xs uppercase text-muted">Titular</span> <strong>{pago.holder}</strong>
        </p>
      )}
      {pago.account && (
        <p>
          <span className="font-mono text-xs uppercase text-muted">Cuenta</span> <strong>{pago.account}</strong>
        </p>
      )}
      {pago.alias && (
        <p>
          <span className="font-mono text-xs uppercase text-muted">Alias</span> <strong>{pago.alias}</strong>
        </p>
      )}
      {digitos ? (
        <>
          <p className="text-sm">
            Después de transferir, mandá el comprobante por WhatsApp. El negocio lo revisa y te confirma el turno.
          </p>
          <a
            href={`https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-1 flex items-center justify-center border border-ink bg-confirmed px-4 py-3 font-bold uppercase shadow-card"
          >
            Enviar comprobante por WhatsApp
          </a>
        </>
      ) : (
        <p className="text-sm">Te escribimos por WhatsApp cuando el negocio confirme el pago.</p>
      )}
    </div>
  );
}
