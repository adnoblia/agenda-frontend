import { Suspense } from "react";
import type { Metadata } from "next";
import { Catalogo } from "./catalogo";

/**
 * Metadata estática. `metadata` solo funciona en server components (este
 * archivo no es "use client"). Poner el nombre del negocio en el título
 * implicaría leer el slug acá, que con cacheComponents exige decidir el
 * cacheado explícitamente ('use cache' + cacheTag): queda para más adelante.
 */
export const metadata: Metadata = {
  title: "Reservá tu turno · Agenda",
  description: "Mirá los servicios del negocio y sacá tu turno online.",
};

/**
 * Página pública de un negocio: /<slug>. El contenido va en un componente
 * cliente porque lee el slug con useParams(), y por eso está envuelto en
 * <Suspense>: esta ruta dinámica no tiene generateStaticParams, y sin este
 * boundary el build falla (en dev funciona igual, así que la falla no se
 * nota hasta compilar). Mismo patrón que ya usa app/entrar/page.tsx.
 */
export default function NegocioPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Catalogo />
    </Suspense>
  );
}

function Cargando() {
  return (
    <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">
      Cargando…
    </main>
  );
}
