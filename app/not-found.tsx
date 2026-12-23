import Link from "next/link";

/** 404 propio: reemplaza la pantalla en inglés de Next para cualquier ruta que no exista. */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-4 md:p-8">
      <div className="border border-ink bg-accent p-6 shadow-lift">
        <p className="text-[clamp(2.5rem,10vw,5rem)] leading-[0.85] font-bold tracking-[-0.04em] uppercase">
          Página no encontrada
        </p>
        <p className="mt-4 text-lg">Esta dirección no existe. Puede tener una letra de más o de menos.</p>
      </div>
      <div className="flex gap-6 font-mono text-xs font-bold uppercase">
        <Link href="/" className="underline decoration-[3px] underline-offset-4">
          ← Ir al inicio
        </Link>
        <Link href="/t" className="underline decoration-[3px] underline-offset-4">
          Ir a mi panel
        </Link>
      </div>
    </main>
  );
}
