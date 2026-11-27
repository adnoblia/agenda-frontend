"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { messageFor } from "@/lib/api/errors";
import { api } from "@/lib/api/client";
import { useSession } from "@/lib/session";
import type { Tenant } from "@/lib/api/types";

/** Onboarding de una sola pregunta: nombre del negocio. La zona horaria se detecta sola. */
export default function NuevaEmpresa() {
  const router = useRouter();
  const { reload } = useSession();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const tenant = await api<Tenant>("/tenants", {
        method: "POST",
        body: { name: name.trim(), slug, timezone },
      });
      await reload();
      router.push(`/t/${tenant.id}/agenda`);
    } catch (err) {
      toast.error(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form onSubmit={onSubmit} className="w-full max-w-2xl space-y-8">
        <p className="font-mono text-sm font-bold uppercase">Paso 1 de 1</p>
        <label className="block">
          <span className="text-[clamp(2.5rem,7vw,5rem)] leading-[0.95] font-bold uppercase tracking-tight">
            ¿Cómo se llama tu negocio?
          </span>
          <input
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Clínica Sol"
            className="mt-6 w-full border-b-2 border-ink bg-transparent py-2 text-4xl font-bold outline-none placeholder:text-muted focus:bg-hold"
          />
        </label>
        <p className="font-mono text-sm">
          Tu página pública: <span className="bg-hold px-1 font-bold">/{slug || "tu-negocio"}</span>
          <br />
          Zona horaria detectada: <span className="font-bold">{timezone}</span>
        </p>
        <Button type="submit" tone="confirmed" disabled={busy || slug.length < 2} className="text-lg">
          {busy ? "Creando…" : "Crear negocio →"}
        </Button>
      </form>
    </main>
  );
}
