"use client";

import { useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { messageFor } from "@/lib/api/errors";
import { locations, resources, schedules } from "@/lib/api/endpoints";
import type { ExceptionKind, ExceptionView, LocationView, ResourceView, WorkingBlockView } from "@/lib/api/types";

const TABS = ["semana", "excepciones", "sedes"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { semana: "Horario semanal", excepciones: "Excepciones", sedes: "Sedes" };

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Horarios: cuándo atiende cada profesional/recurso, feriados y vacaciones, y las sedes del negocio. */
export default function HorariosPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const [tab, setTab] = useState<Tab>("semana");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-8">
      <h1 className="text-3xl font-bold uppercase tracking-tight md:text-4xl">Horarios</h1>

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

      {tab === "semana" && <Semana tenantId={tenantId} />}
      {tab === "excepciones" && <Excepciones tenantId={tenantId} />}
      {tab === "sedes" && <Sedes tenantId={tenantId} />}
    </main>
  );
}

/* --------------------------- Horario semanal -------------------------- */

function Semana({ tenantId }: { tenantId: string }) {
  const recursosQ = useQuery({ queryKey: ["resources", tenantId], queryFn: () => resources.list(tenantId) });
  const [resourceId, setResourceId] = useState<string | null>(null);

  if (recursosQ.isPending) return <p className="font-mono font-bold uppercase">Cargando…</p>;
  if (recursosQ.isError) return <p className="font-bold">{messageFor(recursosQ.error)}</p>;

  const recursos = recursosQ.data!;
  const activo = resourceId ?? recursos[0]?.id ?? null;

  if (recursos.length === 0) {
    return <p className="text-sm text-muted">Primero creá un recurso en la pestaña Equipo.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs font-bold uppercase">Recurso</span>
        <select
          value={activo ?? ""}
          onChange={(e) => setResourceId(e.target.value)}
          className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
        >
          {recursos.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>

      {activo && <SemanaEditor key={activo} tenantId={tenantId} resourceId={activo} />}
    </div>
  );
}

function SemanaEditor({ tenantId, resourceId }: { tenantId: string; resourceId: string }) {
  const qc = useQueryClient();
  const horasQ = useQuery({
    queryKey: ["working-hours", tenantId, resourceId],
    queryFn: () => schedules.getWorkingHours(tenantId, resourceId),
  });
  const [bloques, setBloques] = useState<WorkingBlockView[] | null>(null);

  const guardar = useMutation({
    mutationFn: (hours: WorkingBlockView[]) => schedules.replaceWorkingHours(tenantId, resourceId, hours),
    onSuccess: (data) => {
      toast.success("Horario guardado");
      setBloques(data);
      void qc.invalidateQueries({ queryKey: ["working-hours", tenantId, resourceId] });
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (horasQ.isPending) return <p className="font-mono font-bold uppercase">Cargando…</p>;
  if (horasQ.isError) return <p className="font-bold">{messageFor(horasQ.error)}</p>;

  const actuales = bloques ?? horasQ.data!;

  function agregar() {
    setBloques([...actuales, { weekday: 1, start: "09:00", end: "18:00" }]);
  }

  function quitar(i: number) {
    setBloques(actuales.filter((_, idx) => idx !== i));
  }

  function cambiar(i: number, campo: keyof WorkingBlockView, valor: string) {
    setBloques(
      actuales.map((b, idx) => (idx === i ? { ...b, [campo]: campo === "weekday" ? Number(valor) : valor } : b)),
    );
  }

  return (
    <div className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      {actuales.length === 0 && <p className="text-sm text-muted">Sin bloques todavía: no recibe reservas.</p>}

      {actuales.map((b, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <select
            value={b.weekday}
            onChange={(e) => cambiar(i, "weekday", e.target.value)}
            className="border border-ink bg-paper px-2 py-1 font-mono text-xs font-bold uppercase"
          >
            {DIAS.map((d, idx) => (
              <option key={d} value={idx + 1}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="time"
            value={b.start}
            onChange={(e) => cambiar(i, "start", e.target.value)}
            className="border border-ink bg-paper px-2 py-1 font-mono text-sm"
          />
          <span>a</span>
          <input
            type="time"
            value={b.end}
            onChange={(e) => cambiar(i, "end", e.target.value)}
            className="border border-ink bg-paper px-2 py-1 font-mono text-sm"
          />
          <Button type="button" tone="accent" onClick={() => quitar(i)}>
            Quitar
          </Button>
        </div>
      ))}

      <div className="flex flex-wrap gap-3">
        <Button type="button" tone="paper" onClick={agregar}>
          + Agregar bloque
        </Button>
        <Button
          type="button"
          tone="confirmed"
          onClick={() => guardar.mutate(actuales)}
          disabled={guardar.isPending}
        >
          {guardar.isPending ? "Guardando…" : "Guardar horario"}
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------ Excepciones ---------------------------- */

const KIND_LABEL: Record<ExceptionKind, string> = {
  vacation: "Vacaciones",
  holiday: "Feriado",
  block: "Bloqueo",
  extra_hours: "Horas extra",
};

function Excepciones({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();
  const [creando, setCreando] = useState(false);
  const recursosQ = useQuery({ queryKey: ["resources", tenantId], queryFn: () => resources.list(tenantId) });
  const excepcionesQ = useQuery({
    queryKey: ["schedule-exceptions", tenantId],
    queryFn: () => schedules.listExceptions(tenantId),
  });
  const invalidar = () => qc.invalidateQueries({ queryKey: ["schedule-exceptions", tenantId] });

  const crear = useMutation({
    mutationFn: (input: { resourceId?: string | null; kind: ExceptionKind; startsAt: string; endsAt: string; reason?: string }) =>
      schedules.createException(tenantId, input),
    onSuccess: () => {
      toast.success("Excepción creada");
      setCreando(false);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const borrar = useMutation({
    mutationFn: (id: string) => schedules.deleteException(tenantId, id),
    onSuccess: () => {
      toast.success("Excepción eliminada");
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (excepcionesQ.isPending || recursosQ.isPending) return <p className="font-mono font-bold uppercase">Cargando…</p>;
  if (excepcionesQ.isError) return <p className="font-bold">{messageFor(excepcionesQ.error)}</p>;

  const recursos = recursosQ.data ?? [];
  const nombreRecurso = (id: string | null) => (id ? recursos.find((r) => r.id === id)?.name ?? id : "Todo el negocio");

  return (
    <div className="flex flex-col gap-4">
      {!creando && (
        <Button tone="confirmed" className="self-start" onClick={() => setCreando(true)}>
          + Nueva excepción
        </Button>
      )}

      {creando && (
        <ExcepcionForm
          recursos={recursos}
          busy={crear.isPending}
          onCancel={() => setCreando(false)}
          onSubmit={(input) => crear.mutate(input)}
        />
      )}

      <ul className="flex flex-col gap-3">
        {excepcionesQ.data!.map((e: ExceptionView) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 border border-ink bg-card p-4 shadow-card">
            <div className="min-w-0">
              <p className="text-lg font-bold">{KIND_LABEL[e.kind]}</p>
              <p className="font-mono text-xs text-muted">{nombreRecurso(e.resourceId)}</p>
              <p className="font-mono text-xs text-muted">
                {new Date(e.startsAt).toLocaleString("es-AR")} — {new Date(e.endsAt).toLocaleString("es-AR")}
              </p>
              {e.reason && <p className="text-sm">{e.reason}</p>}
            </div>
            <Button
              tone="accent"
              onClick={() => {
                if (confirm("¿Eliminar esta excepción?")) borrar.mutate(e.id);
              }}
              disabled={borrar.isPending}
            >
              Eliminar
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExcepcionForm({
  recursos,
  busy,
  onSubmit,
  onCancel,
}: {
  recursos: ResourceView[];
  busy: boolean;
  onSubmit: (input: { resourceId?: string | null; kind: ExceptionKind; startsAt: string; endsAt: string; reason?: string }) => void;
  onCancel: () => void;
}) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const resourceId = String(f.get("resourceId") ?? "");
    const startLocal = String(f.get("startsAt") ?? "");
    const endLocal = String(f.get("endsAt") ?? "");
    onSubmit({
      resourceId: resourceId || null,
      kind: String(f.get("kind") ?? "block") as ExceptionKind,
      startsAt: new Date(startLocal).toISOString(),
      endsAt: new Date(endLocal).toISOString(),
      reason: String(f.get("reason") ?? "").trim() || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs font-bold uppercase">Alcance</span>
        <select name="resourceId" className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold">
          <option value="">Todo el negocio</option>
          {recursos.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs font-bold uppercase">Tipo</span>
        <select name="kind" className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold">
          {Object.entries(KIND_LABEL).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Field name="startsAt" label="Desde" type="datetime-local" required />
      <Field name="endsAt" label="Hasta" type="datetime-local" required />
      <Field name="reason" label="Motivo (opcional)" maxLength={200} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy}>
          {busy ? "Creando…" : "Crear excepción"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

/* --------------------------------- Sedes -------------------------------- */

function Sedes({ tenantId }: { tenantId: string }) {
  const qc = useQueryClient();
  const [editando, setEditando] = useState<LocationView | "nueva" | null>(null);

  const sedesQ = useQuery({ queryKey: ["locations", tenantId], queryFn: () => locations.list(tenantId) });
  const invalidar = () => qc.invalidateQueries({ queryKey: ["locations", tenantId] });

  const crear = useMutation({
    mutationFn: (input: { name: string; timezone: string }) => locations.create(tenantId, input),
    onSuccess: () => {
      toast.success("Sede creada");
      setEditando(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const actualizar = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { name?: string; timezone?: string; active?: boolean } }) =>
      locations.update(tenantId, id, input),
    onSuccess: () => {
      toast.success("Guardado");
      setEditando(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  if (sedesQ.isPending) return <p className="font-mono font-bold uppercase">Cargando…</p>;
  if (sedesQ.isError) return <p className="font-bold">{messageFor(sedesQ.error)}</p>;

  return (
    <div className="flex flex-col gap-4">
      {editando === null && (
        <Button tone="confirmed" className="self-start" onClick={() => setEditando("nueva")}>
          + Nueva sede
        </Button>
      )}

      {editando !== null && (
        <SedeForm
          sede={editando === "nueva" ? undefined : editando}
          busy={crear.isPending || actualizar.isPending}
          onCancel={() => setEditando(null)}
          onSubmit={(input) =>
            editando === "nueva" ? crear.mutate(input) : actualizar.mutate({ id: editando.id, input })
          }
        />
      )}

      <ul className="flex flex-col gap-3">
        {sedesQ.data!.map((s) => (
          <li
            key={s.id}
            className={`flex items-center justify-between gap-4 border border-ink p-4 shadow-card ${
              s.active ? "bg-card" : "bg-paper opacity-60"
            }`}
          >
            <div className="min-w-0">
              <p className="text-lg font-bold">{s.name}</p>
              <p className="font-mono text-xs text-muted">{s.timezone}</p>
            </div>
            <div className="flex gap-2">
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
    </div>
  );
}

function SedeForm({
  sede,
  busy,
  onSubmit,
  onCancel,
}: {
  sede?: LocationView;
  busy: boolean;
  onSubmit: (input: { name: string; timezone: string }) => void;
  onCancel: () => void;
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <Field name="name" label="Nombre" defaultValue={sede?.name} required maxLength={120} autoFocus />
      <Field
        name="timezone"
        label="Zona horaria (IANA)"
        defaultValue={sede?.timezone ?? "America/Argentina/Buenos_Aires"}
        required
        placeholder="America/Argentina/Buenos_Aires"
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy}>
          {busy ? "Guardando…" : sede ? "Guardar cambios" : "Crear sede"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
