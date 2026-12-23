"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Marca } from "@/components/ui/marca";
import { messageFor } from "@/lib/api/errors";
import { useSession } from "@/lib/session";

export default function EntrarPage() {
  return (
    <Suspense fallback={null}>
      <EntrarForm />
    </Suspense>
  );
}

function EntrarForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { signIn, signUp } = useSession();
  const [mode, setMode] = useState<"entrar" | "crear">(params.get("modo") === "crear" ? "crear" : "entrar");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "");
    const password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "entrar") {
        await signIn(email, password);
      } else {
        await signUp(email, password, String(f.get("name") ?? ""));
      }
      router.push("/t");
    } catch (err) {
      toast.error(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-1 items-start justify-center p-4 md:items-center md:p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 border border-ink bg-card shadow-lift md:grid-cols-2">
        <div className="@container flex flex-col justify-between gap-6 border-b border-ink bg-accent p-5 md:gap-8 md:border-b-0 md:p-8 md:border-r">
          <div className="flex items-center justify-between">
            <Marca />
            <Link href="/" className="font-mono text-sm font-bold uppercase underline">
              ← inicio
            </Link>
          </div>
          <p className="text-[clamp(2rem,14cqi,6rem)] leading-[0.85] break-words font-bold tracking-[-0.04em] uppercase">
            {mode === "entrar" ? "Hola de nuevo" : "Arranquemos"}
          </p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-5 p-5 md:gap-6 md:p-8">
          <div className="flex gap-2">
            {(["entrar", "crear"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`border border-ink px-3 py-1 font-bold uppercase ${
                  mode === m ? "bg-ink text-paper" : "bg-card"
                }`}
              >
                {m === "entrar" ? "Entrar" : "Crear cuenta"}
              </button>
            ))}
          </div>

          {mode === "crear" && <Field name="name" label="¿Cómo te llamás?" autoComplete="name" required />}
          <Field name="email" label="Email" type="email" autoComplete="email" required />
          <Field
            name="password"
            label={mode === "crear" ? "Contraseña (10+ caracteres)" : "Contraseña"}
            type="password"
            autoComplete={mode === "crear" ? "new-password" : "current-password"}
            minLength={mode === "crear" ? 10 : undefined}
            required
          />

          <Button type="submit" tone="confirmed" disabled={busy} className="mt-2 text-lg">
            {busy ? "Un segundo…" : mode === "entrar" ? "Entrar →" : "Crear cuenta →"}
          </Button>
        </form>
      </div>
    </main>
  );
}
