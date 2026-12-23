"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { admin } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/api/errors";
import { Cargando, EstadoBadge } from "./ui";

/** Todos los negocios de la plataforma, con su estado y sus conteos. */
export default function AdminNegocios() {
  const negocios = useQuery({ queryKey: ["admin", "tenants"], queryFn: () => admin.tenants() });

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <h1 className="text-4xl font-bold uppercase tracking-tight">Negocios</h1>
      {negocios.isPending && <Cargando />}
      {negocios.isError && <p className="font-bold">{messageFor(negocios.error)}</p>}
      {negocios.data && negocios.data.length === 0 && <p className="text-lg">Todavía no hay negocios.</p>}
      {negocios.data && negocios.data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {negocios.data.map((n) => (
            <li key={n.id}>
              <Link
                href={`/admin/negocios/${n.id}`}
                className="flex flex-wrap items-center justify-between gap-3 border border-ink bg-card p-4 shadow-card"
              >
                <div className="min-w-0">
                  <p className="truncate text-xl font-bold uppercase tracking-tight">{n.name}</p>
                  <p className="font-mono text-xs font-bold uppercase text-muted">
                    /{n.slug} · {n.timezone}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase">
                  <span>{n.locations} sedes</span>
                  <span>· {n.members} personas</span>
                  <EstadoBadge estado={n.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
