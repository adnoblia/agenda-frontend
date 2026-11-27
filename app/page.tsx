import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col justify-between gap-12 px-6 py-10 md:px-12">
      <header className="flex items-center justify-between font-mono text-sm font-bold uppercase">
        <span className="border border-ink bg-card px-2 py-1 shadow-card">Agenda ®</span>
        <Link href="/entrar" className="underline decoration-[3px] underline-offset-4">
          Entrar
        </Link>
      </header>

      <section className="space-y-8">
        <h1 className="text-[clamp(4rem,18vw,14rem)] leading-[0.85] font-bold tracking-[-0.04em] uppercase">
          Turnos
          <br />
          <span className="inline-block bg-accent px-3  border border-ink shadow-lift">sin</span>
          {""}
          caos.
        </h1>
        <p className="max-w-xl text-xl font-medium">
          Arrastrá, soltá y listo. Tu agenda, tus horarios y tus clientes reservando solos, sin llamadas.
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/entrar?modo=crear">
            <Button tone="ink" className="text-lg">
              Crear mi agenda →
            </Button>
          </Link>
          <Link href="/entrar">
            <Button tone="paper" className="text-lg">
              Ya tengo cuenta
            </Button>
          </Link>
        </div>
      </section>

      <footer className="font-mono text-xs uppercase text-muted">
        Hecho para clínicas, consultorios, salas y canchas.
      </footer>
    </main>
  );
}
