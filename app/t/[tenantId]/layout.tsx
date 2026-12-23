"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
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
import type { Permission } from "@/lib/api/types";
import { tiene } from "@/lib/permissions";
import { useSession } from "@/lib/session";
import { ShareSheet } from "@/components/ui/share-sheet";

/** Cada sección se muestra si la membresía tiene alguno de sus permisos. */
const NAV: { href: string; label: string; icon: LucideIcon; permisos: Permission[] }[] = [
  { href: "agenda", label: "Agenda", icon: CalendarDays, permisos: ["bookings.read.own", "bookings.read.any"] },
  { href: "horarios", label: "Horarios", icon: Clock, permisos: ["schedules.manage.own", "schedules.manage.any"] },
  { href: "catalogo", label: "Servicios", icon: ListChecks, permisos: ["services.manage"] },
  { href: "clientes", label: "Clientes", icon: UserRound, permisos: ["customers.read"] },
  { href: "equipo", label: "Equipo", icon: Users, permisos: ["staff.manage", "roles.manage"] },
  { href: "metricas", label: "Métricas", icon: LineChart, permisos: ["reports.read"] },
  { href: "ajustes", label: "Ajustes", icon: Settings, permisos: ["tenant.settings.manage"] },
];

export default function TenantLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Cargando />}>
      <TenantShell>{children}</TenantShell>
    </Suspense>
  );
}

function TenantShell({ children }: { children: ReactNode }) {
  const { tenantId } = useParams<{ tenantId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { state, signOut } = useSession();

  const tenant = useQuery({
    queryKey: ["tenant", tenantId],
    queryFn: () => tenants.get(tenantId),
    enabled: state.status === "in" && !state.isPlatformAdmin,
  });

  useEffect(() => {
    if (state.status === "anon") router.replace("/entrar");
    // El administrador de la plataforma no tiene panel de negocio: solo administración.
    if (state.status === "in" && state.isPlatformAdmin) router.replace("/admin");
  }, [state, router]);

  if (state.status !== "in" || state.isPlatformAdmin) return <Cargando />;

  const membresia = state.memberships.find((m) => m.tenantId === tenantId && m.status === "active");
  const menu = NAV.filter((item) => tiene(membresia, item.permisos));
  // Compartir la página pública y cambiar ajustes es cosa del dueño.
  const esDueno = tiene(membresia, ["tenant.settings.manage"]);

  const linkPublico = esDueno && tenant.data && (
    <div className="flex flex-col gap-2">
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
        <ShareSheet path={`/${tenant.data.slug}`} businessName={tenant.data.name} className="!p-1 !shadow-card" />
      </div>
    </div>
  );

  const salir = (
    <button
      onClick={() => void signOut().then(() => router.replace("/entrar"))}
      className="text-left font-mono text-xs uppercase underline"
    >
      Salir ({state.user.name})
    </button>
  );

  return (
    <div className="panel flex min-h-[100dvh] flex-1 flex-col md:flex-row">
      {/* Escritorio: barra lateral. */}
      <aside className="hidden shrink-0 flex-col gap-6 border-r border-ink bg-card p-6 md:flex md:w-60">
        <div>
          <p className="font-mono text-xs uppercase text-muted">Negocio</p>
          <p className="text-2xl leading-tight font-bold">{tenant.data?.name ?? "…"}</p>
        </div>

        <nav className="flex flex-col gap-2">
          {menu.map((item) => {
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

        {linkPublico && <div className="border-t border-ink pt-4">{linkPublico}</div>}
        <div className="mt-auto">{salir}</div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col pb-[var(--panel-bottom)] md:pb-0">{children}</section>

      {/* Móvil: compartir la página pública, flotando sobre la navegación. "Salir" va al pie de la hoja. */}
      {esDueno && tenant.data && (
        <div className="fixed right-3 bottom-[calc(var(--panel-bottom)+0.25rem)] z-40 md:hidden">
          <ShareSheet path={`/${tenant.data.slug}`} businessName={tenant.data.name}>
            {salir}
          </ShareSheet>
        </div>
      )}

      {/* Móvil: navegación abajo, al alcance del pulgar. */}
      <nav
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 grid h-[var(--panel-nav)] border border-ink bg-card shadow-lift md:hidden"
        style={{ gridTemplateColumns: `repeat(${Math.max(menu.length, 1)}, minmax(0, 1fr))` }}
      >
        {menu.map((item) => {
          const href = `/t/${tenantId}/${item.href}`;
          const active = pathname.startsWith(href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-1 ${
                active ? "bg-accent" : ""
              }`}
            >
              <Icon aria-hidden size={20} strokeWidth={2.5} />
              <span className="w-full truncate px-0.5 text-center text-[10px] leading-none font-bold">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function Cargando() {
  return <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">Cargando…</main>;
}
