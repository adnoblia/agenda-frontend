"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { tenants } from "@/lib/api/endpoints";
import { useSession } from "@/lib/session";

const NAV = [
  { href: "agenda", label: "Agenda", emoji: "🗓" },
  { href: "horarios", label: "Horarios", emoji: "⏰" },
  { href: "catalogo", label: "Servicios", emoji: "🧾" },
  { href: "clientes", label: "Clientes", emoji: "🙋" },
  { href: "equipo", label: "Equipo", emoji: "👥" },
  { href: "metricas", label: "Métricas", emoji: "📈" },
  { href: "ajustes", label: "Ajustes", emoji: "⚙️" },
];

export default function TenantLayout({ children }: { children: ReactNode }) {
  const { tenantId } = useParams<{ tenantId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { state, signOut } = useSession();

  const tenant = useQuery({
    queryKey: ["tenant", tenantId],
    queryFn: () => tenants.get(tenantId),
    enabled: state.status === "in",
  });

  useEffect(() => {
    if (state.status === "anon") router.replace("/entrar");
  }, [state.status, router]);

  if (state.status !== "in") {
    return (
      <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">Cargando…</main>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-6 border-b border-ink bg-card p-4 md:w-60 md:border-b-0 md:border-r md:p-6">
        <div>
          <p className="font-mono text-xs uppercase text-muted">Negocio</p>
          <p className="text-2xl leading-tight font-bold">{tenant.data?.name ?? "…"}</p>
        </div>

        <nav className="flex gap-2 overflow-x-auto md:flex-col">
          {NAV.map((item) => {
            const href = `/t/${tenantId}/${item.href}`;
            const active = pathname.startsWith(href);
            return (
              <Link
                key={item.href}
                href={href}
                className={`flex items-center gap-2 border border-ink px-3 py-2 font-bold whitespace-nowrap transition-transform ${
                  active ? "bg-accent shadow-card -translate-x-0.5 -translate-y-0.5" : "bg-paper"
                }`}
              >
                <span aria-hidden>{item.emoji}</span> {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          onClick={() => void signOut().then(() => router.replace("/entrar"))}
          className="mt-auto text-left font-mono text-xs uppercase underline"
        >
          Salir ({state.user.name})
        </button>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">{children}</section>
    </div>
  );
}
