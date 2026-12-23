"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Marca } from "@/components/ui/marca";
import { useSession } from "@/lib/session";
import { Cargando } from "./ui";

/** Marco de la administración de la plataforma. Solo para quien figura en PLATFORM_ADMIN_EMAILS. */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Cargando />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}

function AdminGate({ children }: { children: ReactNode }) {
  const { state, signOut } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "anon") router.replace("/entrar");
    if (state.status === "in" && !state.isPlatformAdmin) router.replace("/t");
  }, [state, router]);

  if (state.status !== "in" || !state.isPlatformAdmin) return <Cargando />;

  return (
    <div className="flex min-h-[100dvh] flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ink bg-card px-4 py-3 md:px-8">
        <div className="flex items-center gap-4">
          <Marca />
          <p className="font-mono text-xs font-bold uppercase">Administración</p>
          <nav className="flex gap-2">
            <Link href="/admin" className="border border-ink bg-paper px-3 py-1 font-bold uppercase">
              Negocios
            </Link>
            <Link href="/admin/usuarios" className="border border-ink bg-paper px-3 py-1 font-bold uppercase">
              Usuarios
            </Link>
          </nav>
        </div>
        <button
          onClick={() => void signOut().then(() => router.replace("/entrar"))}
          className="font-mono text-xs uppercase underline"
        >
          Salir ({state.user.name})
        </button>
      </header>
      {children}
    </div>
  );
}
