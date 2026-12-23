"use client";

import { useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { messageFor } from "@/lib/api/errors";
import {
  locations as listLocations,
  resources,
  roles,
  services as listServices,
  staff,
  type ResourceInput,
} from "@/lib/api/endpoints";
import type { MemberView, ResourceView, RolePermission, RoleView, ServiceView } from "@/lib/api/types";

const TABS = ["miembros", "roles", "recursos"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { miembros: "Miembros", roles: "Puestos", recursos: "Recursos" };

/** Equipo: quién trabaja, en qué sede, qué puesto tiene, y qué recursos tiene la agenda. */
export default function EquipoPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const [tab, setTab] = useState<Tab>("miembros");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-8">
      <h1 className="text-3xl font-bold uppercase tracking-tight md:text-4xl">Equipo</h1>

      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`border border-ink px-3 py-1 font-bold uppercase ${
              tab === t ? "bg-ink text-paper" : "bg-card"
            }`}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {tab === "miembros" && <Miembros tenantId={tenantId} />}
      {tab === "roles" && <Puestos tenantId={tenantId} />}
      {tab === "recursos" && <Recursos tenantId={tenantId} />}
    </main>
  );
}

/* ----------------------------- Miembros ----------------------------- */

function Miembros({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();
  const [invitando, setInvitando] = useState(false);

  const miembros = useQuery({ queryKey: ["staff", tenantId], queryFn: () => staff.list(tenantId) });
  const rolesQ = useQuery({ queryKey: ["roles", tenantId], queryFn: () => roles.list(tenantId) });
  const sedesQ = useQuery({ queryKey: ["locations", tenantId], queryFn: () => listLocations.list(tenantId) });

  const invalidar = () => qc.invalidateQueries({ queryKey: ["staff", tenantId] });

  const invitar = useMutation({
    mutationFn: (input: { email: string; roleId: string; jobTitle?: string; locationId?: string | null }) =>
      staff.invite(tenantId, input),
    onSuccess: () => {
      toast.success("Invitación enviada");
      setInvitando(false);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const actualizar = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: { roleId?: string; status?: "active" | "disabled"; locationId?: string | null };
    }) => staff.update(tenantId, id, input),
    onSuccess: () => {
      toast.success("Guardado");
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (miembros.isPending || rolesQ.isPending || sedesQ.isPending) {
    return <p className="font-mono font-bold uppercase">Cargando…</p>;
  }
  if (miembros.isError) return <p className="font-bold">{messageFor(miembros.error)}</p>;

  const listaRoles = rolesQ.data ?? [];
  const sedes = (sedesQ.data ?? []).filter((s) => s.active);

  return (
    <div className="flex flex-col gap-4">
      {!invitando && (
        <Button tone="confirmed" className="self-start" onClick={() => setInvitando(true)}>
          + Invitar
        </Button>
      )}

      {invitando && (
        <InvitarForm
          roles={listaRoles}
          sedes={sedes}
          busy={invitar.isPending}
          onCancel={() => setInvitando(false)}
          onSubmit={(input) => invitar.mutate(input)}
        />
      )}

      <ul className="flex flex-col gap-3">
        {miembros.data!.map((m) => (
          <li key={m.id} className="flex flex-col gap-3 border border-ink bg-card p-4 shadow-card">
            <div className="min-w-0">
              <p className="text-lg font-bold">{m.name}</p>
              <p className="font-mono text-xs text-muted">{m.email}</p>
              <p className="font-mono text-xs font-bold uppercase text-muted">{estadoLabel(m.status)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] font-bold uppercase text-muted">Puesto</span>
                <select
                  value={m.roleId}
                  onChange={(e) => actualizar.mutate({ id: m.id, input: { roleId: e.target.value } })}
                  className="border border-ink bg-paper px-2 py-1 font-mono text-xs font-bold uppercase"
                >
                  {listaRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              {sedes.length > 0 && (
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] font-bold uppercase text-muted">Sede</span>
                  <select
                    value={m.locationId ?? ""}
                    onChange={(e) => actualizar.mutate({ id: m.id, input: { locationId: e.target.value || null } })}
                    className="border border-ink bg-paper px-2 py-1 font-mono text-xs font-bold uppercase"
                  >
                    <option value="">Sin sede</option>
                    {sedes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {m.status !== "invited" && (
                <Button
                  tone={m.status === "active" ? "accent" : "confirmed"}
                  onClick={() =>
                    actualizar.mutate({ id: m.id, input: { status: m.status === "active" ? "disabled" : "active" } })
                  }
                  disabled={actualizar.isPending}
                >
                  {m.status === "active" ? "Desactivar" : "Activar"}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function estadoLabel(status: MemberView["status"]): string {
  return { invited: "Invitado · pendiente", active: "Activo", disabled: "Desactivado" }[status];
}

function InvitarForm({
  roles,
  sedes,
  busy,
  onSubmit,
  onCancel,
}: {
  roles: RoleView[];
  sedes: { id: string; name: string }[];
  busy: boolean;
  onSubmit: (input: { email: string; roleId: string; jobTitle?: string; locationId?: string | null }) => void;
  onCancel: () => void;
}) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSubmit({
      email: String(f.get("email") ?? "").trim(),
      roleId: String(f.get("roleId") ?? ""),
      jobTitle: String(f.get("jobTitle") ?? "").trim() || undefined,
      locationId: sedes.length > 0 ? String(f.get("locationId") ?? "") : undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <p className="text-sm">La persona ya tiene que tener una cuenta creada en Agenda con ese email.</p>
      <Field name="email" label="Email" type="email" required autoFocus />
      <Field name="jobTitle" label="Cargo para mostrar (opcional)" maxLength={120} />
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs font-bold uppercase">Puesto</span>
        <select name="roleId" required className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold">
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      {sedes.length > 0 && (
        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs font-bold uppercase">Sede</span>
          <select name="locationId" required className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold">
            {sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy}>
          {busy ? "Invitando…" : "Invitar"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------ Puestos ------------------------------ */

/**
 * Un puesto es lo que hace una persona: qué servicios atiende y si confirma sus reservas.
 * Ver su propia agenda viene siempre con el puesto. El dueño tiene todo y no se edita.
 */
function Puestos({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();
  const [editando, setEditando] = useState<RoleView | "nuevo" | null>(null);

  const rolesQ = useQuery({ queryKey: ["roles", tenantId], queryFn: () => roles.list(tenantId) });
  const serviciosQ = useQuery({ queryKey: ["services", tenantId], queryFn: () => listServices(tenantId) });
  const invalidar = () => qc.invalidateQueries({ queryKey: ["roles", tenantId] });

  const crear = useMutation({
    mutationFn: (input: { name: string; permissions: RolePermission[]; serviceIds: string[] }) =>
      roles.create(tenantId, input),
    onSuccess: () => {
      toast.success("Puesto creado");
      setEditando(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const actualizar = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: { name: string; permissions: RolePermission[]; serviceIds: string[] };
    }) => roles.update(tenantId, id, input),
    onSuccess: () => {
      toast.success("Guardado");
      setEditando(null);
      void qc.invalidateQueries({ queryKey: ["roles", tenantId] });
      void qc.invalidateQueries({ queryKey: ["resources", tenantId] });
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const borrar = useMutation({
    mutationFn: (id: string) => roles.remove(tenantId, id),
    onSuccess: () => {
      toast.success("Puesto eliminado");
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (rolesQ.isPending || serviciosQ.isPending) return <p className="font-mono font-bold uppercase">Cargando…</p>;
  if (rolesQ.isError) return <p className="font-bold">{messageFor(rolesQ.error)}</p>;
  if (serviciosQ.isError) return <p className="font-bold">{messageFor(serviciosQ.error)}</p>;

  const catalogo = serviciosQ.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      {editando === null && (
        <Button tone="confirmed" className="self-start" onClick={() => setEditando("nuevo")}>
          + Nuevo puesto
        </Button>
      )}

      {editando !== null && (
        <PuestoForm
          puesto={editando === "nuevo" ? undefined : editando}
          catalogo={catalogo}
          busy={crear.isPending || actualizar.isPending}
          onCancel={() => setEditando(null)}
          onSubmit={(input) => (editando === "nuevo" ? crear.mutate(input) : actualizar.mutate({ id: editando.id, input }))}
        />
      )}

      <ul className="flex flex-col gap-3">
        {rolesQ.data!.map((r) => {
          const dueno = r.permissions.includes("tenant.settings.manage");
          const confirma = r.permissions.includes("bookings.confirm.own");
          return (
            <li key={r.id} className="border border-ink bg-card p-4 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-bold">
                  {r.name}{" "}
                  {dueno && <span className="font-mono text-xs font-normal text-muted">· todos los permisos</span>}
                </p>
                {!dueno && (
                  <div className="flex gap-2">
                    <Button tone="paper" onClick={() => setEditando(r)}>
                      Editar
                    </Button>
                    {!r.system && (
                      <Button
                        tone="accent"
                        onClick={() => {
                          if (confirm(`¿Eliminar el puesto "${r.name}"?`)) borrar.mutate(r.id);
                        }}
                        disabled={borrar.isPending}
                      >
                        Eliminar
                      </Button>
                    )}
                  </div>
                )}
              </div>
              {!dueno && (
                <p className="mt-2 font-mono text-xs text-muted">
                  {r.serviceIds.length} servicio(s) · {confirma ? "confirma sus reservas" : "solo ve su agenda"}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PuestoForm({
  puesto,
  catalogo,
  busy,
  onSubmit,
  onCancel,
}: {
  puesto?: RoleView;
  catalogo: ServiceView[];
  busy: boolean;
  onSubmit: (input: { name: string; permissions: RolePermission[]; serviceIds: string[] }) => void;
  onCancel: () => void;
}) {
  const [servicios, setServicios] = useState<Set<string>>(new Set(puesto?.serviceIds ?? []));
  const [confirma, setConfirma] = useState(puesto?.permissions.includes("bookings.confirm.own") ?? false);

  function toggle(id: string) {
    setServicios((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSubmit({
      name: String(f.get("name") ?? "").trim(),
      permissions: confirma ? ["bookings.read.own", "bookings.confirm.own"] : ["bookings.read.own"],
      serviceIds: Array.from(servicios),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <Field name="name" label="Nombre del puesto" defaultValue={puesto?.name} required maxLength={60} autoFocus />

      <div>
        <p className="font-mono text-xs font-bold uppercase">Servicios que hace</p>
        {catalogo.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Todavía no hay servicios. Cargalos en la pestaña Servicios.</p>
        ) : (
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {catalogo.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={servicios.has(s.id)} onChange={() => toggle(s.id)} />
                {s.name}
                {s.category && <span className="font-mono text-[10px] uppercase text-muted">{s.category}</span>}
              </label>
            ))}
          </div>
        )}
      </div>

      <label className="flex items-start gap-2 border border-ink bg-paper p-3 text-sm">
        <input type="checkbox" checked={confirma} onChange={(e) => setConfirma(e.target.checked)} className="mt-1" />
        <span>
          <strong>Puede confirmar sus reservas</strong>
          <br />
          Sin esto, quien tiene el puesto solo ve su agenda. Con esto, puede confirmar las reservas que le tocan.
        </span>
      </label>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy}>
          {busy ? "Guardando…" : puesto ? "Guardar cambios" : "Crear puesto"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/* ----------------------------- Recursos ------------------------------ */

function Recursos({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();
  const [creando, setCreando] = useState(false);
  const [editandoServicios, setEditandoServicios] = useState<ResourceView | null>(null);

  const recursosQ = useQuery({ queryKey: ["resources", tenantId], queryFn: () => resources.list(tenantId) });
  const miembrosQ = useQuery({ queryKey: ["staff", tenantId], queryFn: () => staff.list(tenantId) });
  const serviciosQ = useQuery({ queryKey: ["services", tenantId], queryFn: () => listServices(tenantId) });
  const invalidar = () => qc.invalidateQueries({ queryKey: ["resources", tenantId] });

  const crear = useMutation({
    mutationFn: (input: ResourceInput) => resources.create(tenantId, input),
    onSuccess: () => {
      toast.success("Recurso creado");
      setCreando(false);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const actualizar = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { active: boolean } }) => resources.update(tenantId, id, input),
    onSuccess: () => {
      toast.success("Guardado");
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const guardarServicios = useMutation({
    mutationFn: ({ id, serviceIds }: { id: string; serviceIds: string[] }) =>
      resources.setServices(
        tenantId,
        id,
        serviceIds.map((serviceId) => ({ serviceId })),
      ),
    onSuccess: () => {
      toast.success("Servicios guardados");
      setEditandoServicios(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (recursosQ.isPending || miembrosQ.isPending || serviciosQ.isPending) {
    return <p className="font-mono font-bold uppercase">Cargando…</p>;
  }
  if (recursosQ.isError) return <p className="font-bold">{messageFor(recursosQ.error)}</p>;
  if (serviciosQ.isError) return <p className="font-bold">{messageFor(serviciosQ.error)}</p>;

  const catalogo = serviciosQ.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Son las columnas de tu agenda: salas, canchas o equipamiento que se pueden reservar. Las personas tienen su
        agenda automáticamente al asignarles sede; sus servicios salen de su puesto.
      </p>

      {catalogo.length === 0 && (
        <p className="border border-ink bg-hold p-3 text-sm">
          Todavía no cargaste ningún servicio en la pestaña Servicios. Sin servicios no hay nada para vincular acá.
        </p>
      )}

      {!creando && (
        <Button tone="confirmed" className="self-start" onClick={() => setCreando(true)}>
          + Nuevo recurso
        </Button>
      )}

      {creando && (
        <RecursoForm
          miembros={miembrosQ.data ?? []}
          busy={crear.isPending}
          onCancel={() => setCreando(false)}
          onSubmit={(input) => crear.mutate(input)}
        />
      )}

      <ul className="flex flex-col gap-3">
        {recursosQ.data!.map((r) => (
          <li
            key={r.id}
            className={`flex flex-col gap-3 border border-ink p-4 shadow-card ${
              r.active ? "bg-card" : "bg-paper opacity-60"
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-lg font-bold">{r.name}</p>
                <p className="font-mono text-xs font-bold uppercase text-muted">
                  {tipoLabel(r.type)} {!r.acceptsBookings && "· no recibe reservas"} {!r.active && "· pausado"}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {r.services.length === 0
                    ? "Sin servicios asignados · no recibe turnos"
                    : r.services
                        .map((s) => catalogo.find((c) => c.id === s.serviceId)?.name ?? "…")
                        .join(", ")}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button tone="paper" onClick={() => setEditandoServicios(r)}>
                  Servicios
                </Button>
                <Button
                  tone={r.active ? "accent" : "confirmed"}
                  onClick={() => actualizar.mutate({ id: r.id, input: { active: !r.active } })}
                  disabled={actualizar.isPending}
                >
                  {r.active ? "Pausar" : "Activar"}
                </Button>
              </div>
            </div>

            {editandoServicios?.id === r.id && (
              <ServiciosForm
                catalogo={catalogo}
                seleccionInicial={r.services.map((s) => s.serviceId)}
                busy={guardarServicios.isPending}
                onCancel={() => setEditandoServicios(null)}
                onSubmit={(serviceIds) => guardarServicios.mutate({ id: r.id, serviceIds })}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Qué servicios ofrece este recurso. Sin al menos uno, el recurso no sale nunca en la disponibilidad pública. */
function ServiciosForm({
  catalogo,
  seleccionInicial,
  busy,
  onSubmit,
  onCancel,
}: {
  catalogo: ServiceView[];
  seleccionInicial: string[];
  busy: boolean;
  onSubmit: (serviceIds: string[]) => void;
  onCancel: () => void;
}) {
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set(seleccionInicial));

  function toggle(id: string) {
    setSeleccionados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-3 border-t border-ink pt-3">
      {catalogo.length === 0 ? (
        <p className="text-sm text-muted">No hay servicios para elegir.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {catalogo.map((s) => (
            <label key={s.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={seleccionados.has(s.id)} onChange={() => toggle(s.id)} />
              {s.name}
            </label>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button tone="confirmed" disabled={busy} onClick={() => onSubmit(Array.from(seleccionados))}>
          {busy ? "Guardando…" : "Guardar servicios"}
        </Button>
        <Button tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function tipoLabel(t: ResourceView["type"]): string {
  return { staff: "Profesional", room: "Sala", court: "Cancha", equipment: "Equipamiento" }[t];
}

function RecursoForm({
  miembros,
  busy,
  onSubmit,
  onCancel,
}: {
  miembros: MemberView[];
  busy: boolean;
  onSubmit: (input: ResourceInput) => void;
  onCancel: () => void;
}) {
  const [tipo, setTipo] = useState<ResourceInput["type"]>("room");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const membershipId = String(f.get("membershipId") ?? "") || undefined;
    onSubmit({
      type: tipo,
      name: String(f.get("name") ?? "").trim(),
      membershipId: tipo === "staff" ? membershipId : undefined,
      acceptsBookings: true,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs font-bold uppercase">Tipo</span>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as ResourceInput["type"])}
          className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
        >
          <option value="room">Sala</option>
          <option value="court">Cancha</option>
          <option value="equipment">Equipamiento</option>
          <option value="staff">Profesional (agenda de una persona)</option>
        </select>
      </label>

      <Field name="name" label="Nombre" required maxLength={120} autoFocus />

      {tipo === "staff" && (
        <label className="flex flex-col gap-1">
          <span className="font-mono text-xs font-bold uppercase">Persona</span>
          <select
            name="membershipId"
            required
            className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
          >
            {miembros.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          {miembros.length === 0 && (
            <span className="text-sm text-muted">Primero invitá a alguien en la pestaña Miembros.</span>
          )}
        </label>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy || (tipo === "staff" && miembros.length === 0)}>
          {busy ? "Creando…" : "Crear recurso"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
