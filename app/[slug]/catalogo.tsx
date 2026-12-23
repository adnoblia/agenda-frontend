"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { publicCatalog } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/api/errors";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/time";
import { Marca } from "@/components/ui/marca";
import type { PublicCatalog } from "@/lib/api/types";
import { Reserva } from "./reserva";

/** Fotos de muestra: sin storage de imágenes en el back, son bloques de color a la espera de fotos reales. */
const FOTOS = [
  { label: "El local", tone: "bg-sky" },
  { label: "El equipo", tone: "bg-hold" },
  { label: "Trabajos", tone: "bg-confirmed" },
  { label: "Detalles", tone: "bg-accent" },
  { label: "Ambiente", tone: "bg-pending" },
] as const;

/** Catálogo público de un negocio: su nombre, sus servicios, y la entrada al flujo de reserva. */
export function Catalogo() {
  const { slug } = useParams<{ slug: string }>();
  const [servicioId, setServicioId] = useState<string | null>(null);
  const [categoria, setCategoria] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");
  const [galeriaAbierta, setGaleriaAbierta] = useState(false);
  const [fotoActiva, setFotoActiva] = useState(0);

  const catalogo = useQuery({
    queryKey: ["catalogo-publico", slug],
    queryFn: () => publicCatalog(slug),
  });

  if (catalogo.isPending) return <Cargando />;

  if (catalogo.isError) {
    // El 404 del back significa una sola cosa: esa dirección no es de nadie.
    if (catalogo.error instanceof ApiError && catalogo.error.status === 404) {
      return <NoExiste slug={slug} />;
    }
    return <Problema mensaje={messageFor(catalogo.error)} onReintentar={() => void catalogo.refetch()} />;
  }

  const { tenant, services } = catalogo.data;

  if (servicioId) {
    return (
      <Reserva slug={slug} catalogo={catalogo.data} servicioId={servicioId} onVolver={() => setServicioId(null)} />
    );
  }

  const categorias = ["Todos", ...new Set(services.map((s) => s.category).filter((c): c is string => !!c))];
  const needle = busqueda.trim().toLowerCase();
  const visibles = services.filter(
    (s) => (needle ? s.name.toLowerCase().includes(needle) : categoria === "Todos" || s.category === categoria),
  );

  const grupos = agrupar(visibles);

  return (
    <main className="mx-auto flex h-screen w-full max-w-2xl flex-col gap-6 p-4 md:p-8">
      <header className="flex shrink-0 items-center justify-between font-mono text-xs font-bold uppercase">
        <Marca />
        <div className="flex items-center gap-3">
          <span className="text-muted">{tenant.slug}</span>
          <button
            onClick={() => setGaleriaAbierta((v) => !v)}
            className="border border-ink bg-card px-3 py-2"
          >
            {galeriaAbierta ? "Cerrar" : "Fotos"}
          </button>
        </div>
      </header>

      {galeriaAbierta && (
        <div className="shrink-0 border border-ink bg-card">
          <div className={`flex aspect-4/3 items-end justify-between p-3 ${FOTOS[fotoActiva].tone}`}>
            <span className="bg-paper px-2 py-1 font-mono text-xs font-bold text-ink">
              Foto {fotoActiva + 1} · {FOTOS[fotoActiva].label}
            </span>
            <span className="bg-ink px-2 py-1 font-mono text-xs font-bold text-paper">
              {fotoActiva + 1} / {FOTOS.length}
            </span>
          </div>
          <div className="grid grid-cols-5 border-t border-ink">
            {FOTOS.map((f, i) => (
              <button
                key={f.label}
                aria-label={`Ver foto ${i + 1}: ${f.label}`}
                onClick={() => setFotoActiva(i)}
                className={`aspect-square border-r border-ink last:border-r-0 ${f.tone} ${
                  i === fotoActiva ? "ring-ink ring-4 ring-inset" : "opacity-70"
                }`}
              />
            ))}
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
        <h1 className="shrink-0 text-[clamp(2.5rem,10vw,5rem)] leading-[0.85] font-bold tracking-[-0.04em] uppercase">
          {tenant.name}
        </h1>

        {services.length === 0 ? (
          <div className="border border-ink bg-hold p-6 shadow-lift">
            <p className="text-3xl font-bold uppercase">Todavía sin servicios</p>
            <p className="mt-2 text-lg">
              Este negocio no publicó su lista de servicios. Pasá de nuevo en un rato.
            </p>
          </div>
        ) : (
          <>
            <label className="relative block shrink-0">
              <span className="sr-only">Buscar servicio</span>
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar servicio…"
                className="w-full border border-ink bg-card px-3 py-3 font-mono text-sm outline-none focus:bg-hold"
              />
            </label>

            {categorias.length > 2 && (
              <nav className="flex shrink-0 gap-2 overflow-x-auto pb-1">
                {categorias.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setCategoria(c);
                      setBusqueda("");
                    }}
                    aria-pressed={!needle && categoria === c}
                    className={`shrink-0 border border-ink px-4 py-2 font-mono text-xs font-bold uppercase transition-transform ${
                      !needle && categoria === c
                        ? "bg-ink text-paper shadow-card -translate-x-0.5 -translate-y-0.5"
                        : "bg-card"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </nav>
            )}

            <p className="shrink-0 font-mono text-xs font-bold uppercase text-muted">
              Servicios · {visibles.length}
            </p>

            {visibles.length === 0 ? (
              <p className="font-mono text-sm text-muted">Sin resultados para esa búsqueda.</p>
            ) : (
              <div className="flex flex-col gap-6 overflow-y-auto pb-2">
                {grupos.map(([nombre, lista]) => (
                  <section key={nombre} className="flex flex-col gap-3">
                    {grupos.length > 1 && (
                      <h2 className="font-mono text-xs font-bold uppercase text-muted">{nombre}</h2>
                    )}
                    <ul className="flex flex-col gap-3">
                      {lista.map((servicio) => (
                        <li
                          key={servicio.id}
                          className="flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-4 border border-ink bg-card p-4 shadow-card"
                        >
                          <div className="min-w-0">
                            <p className="text-xl font-bold uppercase tracking-tight">{servicio.name}</p>
                            <p className="font-mono text-xs font-bold uppercase text-muted">
                              {formatDuration(servicio.durationMinutes)} ·{" "}
                              {formatPrice(servicio.priceCents, servicio.currency, tenant.locale)}
                              {servicio.requiresPayment && " · pago por transferencia"}
                            </p>
                          </div>
                          <Button tone="confirmed" onClick={() => setServicioId(servicio.id)}>
                            Reservar
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-between font-mono text-xs uppercase text-muted">
        <span>Agenda ®</span>
        <Link href="/entrar" className="underline decoration-[3px] underline-offset-4">
          ¿Sos el dueño? Entrar
        </Link>
      </footer>
    </main>
  );
}

function Cargando() {
  return (
    <main className="flex flex-1 items-center justify-center font-mono font-bold uppercase">
      Cargando…
    </main>
  );
}

/** El slug no es de ningún negocio activo: lo más probable es un error de tipeo. */
function NoExiste({ slug }: { slug: string }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-4 md:p-8">
      <div className="border border-ink bg-accent p-6 shadow-lift">
        <p className="text-[clamp(2rem,8vw,3.5rem)] leading-[0.85] font-bold tracking-[-0.04em] uppercase">
          Este negocio no existe
        </p>
        <p className="mt-4 text-lg">
          No hay ningún negocio en <span className="font-mono font-bold">/{slug}</span>. Revisá la
          dirección: puede tener una letra de más o de menos.
        </p>
      </div>
      <Link
        href="/"
        className="font-mono text-xs font-bold uppercase underline decoration-[3px] underline-offset-4"
      >
        ← Ir al inicio
      </Link>
    </main>
  );
}

/** Cualquier otra falla: el back caído, sin internet, o 429 por ir muy rápido. */
function Problema({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 p-4 md:p-8">
      <div className="border border-ink bg-card p-6 shadow-lift">
        <p className="text-3xl font-bold uppercase">No pudimos cargar el catálogo</p>
        <p className="mt-2 text-lg">{mensaje}</p>
        <Button tone="ink" className="mt-6" onClick={onReintentar}>
          Probar de nuevo
        </Button>
      </div>
    </main>
  );
}

type ServicioPublico = PublicCatalog["services"][number];

/** Servicios por categoría, en el orden en que aparece cada una. Los que no tienen categoría van a "Otros". */
function agrupar(lista: ServicioPublico[]): [string, ServicioPublico[]][] {
  const mapa = new Map<string, ServicioPublico[]>();
  for (const s of lista) {
    const clave = s.category ?? "Otros";
    mapa.set(clave, [...(mapa.get(clave) ?? []), s]);
  }
  return Array.from(mapa.entries());
}
