"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { admin } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/api/errors";
import { useSession } from "@/lib/session";
import { Cargando } from "@/app/admin/ui";

/** Todas las cuentas de la plataforma. Deshabilitar impide entrar; no borra nada. */
export default function AdminUsuarios() {
  const { state } = useSession();
  const qc = useQueryClient();
  const usuarios = useQuery({ queryKey: ["admin", "users"], queryFn: () => admin.users() });

  const cambiar = useMutation({
    mutationFn: ({ id, deshabilitar }: { id: string; deshabilitar: boolean }) =>
      deshabilitar ? admin.disableUser(id) : admin.enableUser(id),
    onSuccess: (_d, v) => {
      toast.success(v.deshabilitar ? "Usuario deshabilitado" : "Usuario habilitado");
      void qc.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (err) => toast.error(messageFor(err)),
  });

  const yo = state.status === "in" ? state.user.id : null;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <h1 className="text-4xl font-bold uppercase tracking-tight">Usuarios</h1>
      {usuarios.isPending && <Cargando />}
      {usuarios.isError && <p className="font-bold">{messageFor(usuarios.error)}</p>}
      {usuarios.data && (
        <ul className="flex flex-col gap-2">
          {usuarios.data.map((u) => (
            <li
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 border border-ink bg-card p-4 shadow-card"
            >
              <div className="min-w-0">
                <p className="font-bold">{u.name}</p>
                <p className="font-mono text-xs uppercase text-muted">
                  {u.email} · {u.disabled ? "Deshabilitado" : "Activo"}
                </p>
              </div>
              <Button
                tone={u.disabled ? "confirmed" : "accent"}
                disabled={cambiar.isPending || u.id === yo}
                title={u.id === yo ? "No podés deshabilitar tu propia cuenta" : undefined}
                onClick={() => cambiar.mutate({ id: u.id, deshabilitar: !u.disabled })}
              >
                {u.disabled ? "Habilitar" : "Deshabilitar"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
