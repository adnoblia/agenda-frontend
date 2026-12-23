"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { messageFor } from "@/lib/api/errors";
import { customers } from "@/lib/api/endpoints";
import type { CustomerView } from "@/lib/api/types";

/** Clientes: sin estado activo/inactivo ni DELETE, solo se crean y se editan. */
export default function ClientesPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [qBuscado, setQBuscado] = useState("");
  const [editando, setEditando] = useState<CustomerView | "nuevo" | null>(null);

  // Espera 300ms de pausa al tipear antes de disparar la búsqueda.
  useEffect(() => {
    const id = setTimeout(() => setQBuscado(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  const clientesQ = useQuery({
    queryKey: ["customers", tenantId, qBuscado],
    queryFn: () => customers.list(tenantId, qBuscado || undefined),
  });
  const invalidar = () => qc.invalidateQueries({ queryKey: ["customers", tenantId] });

  const crear = useMutation({
    mutationFn: (input: { name: string; email?: string; phone?: string; notes?: string }) =>
      customers.create(tenantId, input),
    onSuccess: () => {
      toast.success("Cliente creado");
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
      input: { name?: string; email?: string | null; phone?: string | null; notes?: string | null };
    }) => customers.update(tenantId, id, input),
    onSuccess: () => {
      toast.success("Guardado");
      setEditando(null);
      void invalidar();
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 md:p-8">
      <h1 className="text-3xl font-bold uppercase tracking-tight md:text-4xl">Clientes</h1>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar por nombre o email…"
        className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
      />

      {editando === null && (
        <Button tone="confirmed" className="self-start" onClick={() => setEditando("nuevo")}>
          + Nuevo cliente
        </Button>
      )}

      {editando !== null && (
        <ClienteForm
          cliente={editando === "nuevo" ? undefined : editando}
          busy={crear.isPending || actualizar.isPending}
          onCancel={() => setEditando(null)}
          onSubmit={(input) =>
            editando === "nuevo" ? crear.mutate(input) : actualizar.mutate({ id: editando.id, input })
          }
        />
      )}

      {clientesQ.isPending && <p className="font-mono font-bold uppercase">Cargando…</p>}
      {clientesQ.isError && <p className="font-bold">{messageFor(clientesQ.error)}</p>}

      {clientesQ.data && (
        <ul className="flex flex-col gap-3">
          {clientesQ.data.length === 0 && (
            <p className="text-sm text-muted">{qBuscado ? "No hay clientes que coincidan." : "Todavía no hay clientes."}</p>
          )}
          {clientesQ.data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border border-ink bg-card p-4 shadow-card">
              <div className="min-w-0">
                <p className="text-lg font-bold">{c.name}</p>
                <p className="font-mono text-xs text-muted">{[c.email, c.phone].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
                {c.notes && <p className="mt-1 text-sm">{c.notes}</p>}
              </div>
              <Button tone="paper" onClick={() => setEditando(c)}>
                Editar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function ClienteForm({
  cliente,
  busy,
  onSubmit,
  onCancel,
}: {
  cliente?: CustomerView;
  busy: boolean;
  onSubmit: (input: { name: string; email?: string; phone?: string; notes?: string }) => void;
  onCancel: () => void;
}) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSubmit({
      name: String(f.get("name") ?? "").trim(),
      email: String(f.get("email") ?? "").trim() || undefined,
      phone: String(f.get("phone") ?? "").trim() || undefined,
      notes: String(f.get("notes") ?? "").trim() || undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 border border-ink bg-card p-6 shadow-card">
      <Field name="name" label="Nombre" defaultValue={cliente?.name} required maxLength={120} autoFocus />
      <Field name="email" label="Email (opcional)" type="email" defaultValue={cliente?.email ?? ""} />
      <Field name="phone" label="Teléfono (opcional)" defaultValue={cliente?.phone ?? ""} />
      <label className="flex flex-col gap-1">
        <span className="font-mono text-xs font-bold uppercase">Notas (opcional)</span>
        <textarea
          name="notes"
          defaultValue={cliente?.notes ?? ""}
          maxLength={2000}
          rows={3}
          className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" tone="confirmed" disabled={busy}>
          {busy ? "Guardando…" : cliente ? "Guardar cambios" : "Crear cliente"}
        </Button>
        <Button type="button" tone="paper" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
