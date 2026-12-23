"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/api/errors";
import { me } from "@/lib/api/endpoints";
import { useSession } from "@/lib/session";

/** Entrada al panel: manda a la empresa activa, o explica qué falta. */
export default function PanelIndex() {
  const { state, reload } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (state.status === "anon") router.replace("/entrar");
    // El administrador de la plataforma no tiene panel de negocio.
    if (state.status === "in" && state.isPlatformAdmin) router.replace("/admin");
    if (state.status === "in" && !state.isPlatformAdmin) {
      const first = state.memberships.find((m) => m.status === "active" && m.tenantStatus === "active");
      if (first) router.replace(`/t/${first.tenantId}/agenda`);
    }
  }, [state, router]);

  if (state.status !== "in" || state.isPlatformAdmin) return <Loading />;

  const invites = state.memberships.filter((m) => m.status === "invited");
  if (invites.length === 0 && state.memberships.length === 0) {
    return (
      <Shell title="Todavía no tenés negocio">
        <p className="text-lg">Creá el tuyo en un minuto.</p>
        <Link href="/nueva-empresa">
          <Button tone="confirmed">Empezar →</Button>
        </Link>
      </Shell>
    );
  }
  return (
    <Shell title="Invitaciones pendientes">
      <ul className="flex flex-col gap-3">
        {invites.map((m) => (
          <li key={m.id} className="border border-ink bg-card p-4 shadow-card">
            <span className="font-bold">{m.tenantName}</span>
            <Button
              tone="confirmed"
              className="ml-4"
              onClick={async () => {
                try {
                  await me.accept(m.id);
                  await reload();
                  toast.success(`Ya sos parte de ${m.tenantName}`);
                } catch (err) {
                  toast.error(messageFor(err));
                }
              }}
            >
              Aceptar
            </Button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 md:p-8">
      <h1 className="text-4xl md:text-5xl font-bold uppercase tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

function Loading() {
  return (
    <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">Cargando…</main>
  );
}
