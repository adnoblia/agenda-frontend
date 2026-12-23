import type { AdminTenant } from "@/lib/api/types";

export const ESTADO_NEGOCIO: Record<AdminTenant["status"], { texto: string; tono: string }> = {
  active: { texto: "Activo", tono: "bg-confirmed" },
  suspended: { texto: "Suspendido", tono: "bg-hold" },
  deleted: { texto: "Eliminado", tono: "bg-card opacity-60" },
};

export function EstadoBadge({ estado }: { estado: AdminTenant["status"] }) {
  const e = ESTADO_NEGOCIO[estado];
  return (
    <span className={`border border-ink px-2 py-1 font-mono text-xs font-bold uppercase ${e.tono}`}>{e.texto}</span>
  );
}

export function Cargando() {
  return <p className="font-mono font-bold uppercase">Cargando…</p>;
}
