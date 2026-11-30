"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CalendarDays,
  Clock,
  ListChecks,
  Settings,
  Users,
  LineChart,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { tenants } from "@/lib/api/endpoints";
import { useSession } from "@/lib/session";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "agenda", label: "Agenda", icon: CalendarDays },
  { href: "horarios", label: "Horarios", icon: Clock },
  { href: "catalogo", label: "Servicios", icon: ListChecks },
  { href: "clientes", label: "Clientes", icon: UserRound },
  { href: "equipo", label: "Equipo", icon: Users },
  { href: "metricas", label: "Métricas", icon: LineChart },
  { href: "ajustes", label: "Ajustes", icon: Settings },
];

export default function TenantLayout({ children }: { children: ReactNode }) {
  const { tenantId } = useParams<{ tenantId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { state, signOut } = useSession();
  const [copiado, setCopiado] = useState(false);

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
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={href}
                className={`flex items-center gap-2 border border-ink px-3 py-2 font-bold whitespace-nowrap transition-transform ${
                  active ? "bg-accent shadow-card -translate-x-0.5 -translate-y-0.5" : "bg-paper"
                }`}
              >
                <Icon aria-hidden size={18} strokeWidth={2.5} /> {item.label}
              </Link>
            );
          })}
        </nav>

        {tenant.data && (
          <div className="flex flex-col gap-2 border-t border-ink pt-4">
            <p className="font-mono text-xs uppercase text-muted">Tu página pública</p>
            <div className="flex gap-2">
              <a
                href={`/${tenant.data.slug}`}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate border border-ink bg-paper px-2 py-1 font-mono text-xs font-bold"
              >
                /{tenant.data.slug}
              </a>
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(`${window.location.origin}/${tenant.data!.slug}`);
                  setCopiado(true);
                  toast.success("Link copiado");
                  setTimeout(() => setCopiado(false), 2000);
                }}
                className="border border-ink bg-card px-2 py-1 font-mono text-xs font-bold uppercase"
              >
                {copiado ? "✓" : "Copiar"}
              </button>
            </div>
          </div>
        )}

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
