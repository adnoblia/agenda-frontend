"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 border border-ink bg-card shadow-lift md:grid-cols-2">
        <div className="flex flex-col justify-between gap-8 border-b border-ink bg-accent p-8 md:border-b-0 md:border-r">
          <Link href="/" className="font-mono text-sm font-bold uppercase underline">
            ← inicio
          </Link>
          <p className="text-[clamp(3rem,8vw,6rem)] leading-[0.85] font-bold tracking-[-0.04em] uppercase">
            {mode === "entrar" ? "Hola de nuevo" : "Arranquemos"}
          </p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-6 p-8">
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

function Field({
  label,
  name,
  ...input
}: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-xs font-bold uppercase">{label}</span>
      <input
        name={name}
        className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
        {...input}
      />
    </label>
  );
}
