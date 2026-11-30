import { Suspense } from "react";
import type { Metadata } from "next";
import { MiTurno } from "./mi-turno";

export const metadata: Metadata = {
  title: "Tu turno · Agenda",
  description: "Mirá, cancelá o cambiá la hora de tu turno.",
};

/**
 * Página pública de gestión de un turno: /<slug>/mi-turno/<bookingId>?t=<manageToken>.
 * El token va en la URL porque es la única forma de identificar al cliente sin cuenta; por eso
 * esta pantalla es el link que se le da al terminar de reservar (ver app/[slug]/reserva.tsx).
 */
export default function MiTurnoPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <MiTurno />
    </Suspense>
  );
}

function Cargando() {
  return (
    <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">Cargando…</main>
  );
}
