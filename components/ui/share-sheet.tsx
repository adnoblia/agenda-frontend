"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Download, ImageIcon, Mail, MessageCircle, MoreHorizontal, Send, Share2, X } from "lucide-react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { buildShareImage } from "@/lib/share-image";

interface Red {
  label: string;
  bg: string;
  icon: ReactNode;
  href: (url: string, text: string) => string;
}

const e = encodeURIComponent;

/** Redes con enlace web para compartir. Instagram no tiene uno: va por "Más apps" (share nativo). */
const REDES: Red[] = [
  {
    label: "WhatsApp",
    bg: "bg-[#25D366] text-ink",
    icon: <MessageCircle aria-hidden size={22} strokeWidth={2.5} />,
    href: (u, t) => `https://wa.me/?text=${e(`${t} ${u}`)}`,
  },
  {
    label: "Facebook",
    bg: "bg-[#1877F2] text-white",
    icon: (
      <span aria-hidden className="text-xl leading-none font-bold">
        f
      </span>
    ),
    href: (u) => `https://www.facebook.com/sharer/sharer.php?u=${e(u)}`,
  },
  {
    label: "X",
    bg: "bg-black text-white",
    icon: (
      <span aria-hidden className="text-xl leading-none font-bold">
        𝕏
      </span>
    ),
    href: (u, t) => `https://twitter.com/intent/tweet?url=${e(u)}&text=${e(t)}`,
  },
  {
    label: "Telegram",
    bg: "bg-[#229ED9] text-white",
    icon: <Send aria-hidden size={22} strokeWidth={2.5} />,
    href: (u, t) => `https://t.me/share/url?url=${e(u)}&text=${e(t)}`,
  },
  {
    label: "Email",
    bg: "bg-pending text-ink",
    icon: <Mail aria-hidden size={22} strokeWidth={2.5} />,
    href: (u, t) => `mailto:?subject=${e(t)}&body=${e(`${t}\n${u}`)}`,
  },
];

/**
 * Botón de compartir la página pública del negocio y la hoja con las redes.
 * `children` se muestra al pie de la hoja (p. ej. "Salir").
 */
export function ShareSheet({
  path,
  businessName,
  className = "",
  children,
}: {
  path: string;
  businessName: string;
  className?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [copiado, setCopiado] = useState(false);
  // La hoja solo se dibuja en el cliente tras el clic, así que leer window acá no rompe la hidratación.
  const url = open ? `${window.location.origin}${path}` : path;
  const nativo = open && typeof navigator.share === "function";
  const text = `Reservá tu turno en ${businessName}`;

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Imagen para redes: se genera al abrir la hoja (canvas + QR), no antes.
  const [imagen, setImagen] = useState<{ blob: Blob; src: string } | null>(null);
  const [compartibleComoArchivo, setCompartibleComoArchivo] = useState(false);
  const fileName = `reserva-${path.replace(/^\//, "") || "negocio"}.png`;

  useEffect(() => {
    if (!open) return;
    let src = "";
    let cancelled = false;
    buildShareImage({ businessName, url })
      .then((blob) => {
        if (cancelled) return;
        src = URL.createObjectURL(blob);
        setImagen({ blob, src });
        const file = new File([blob], fileName, { type: "image/png" });
        setCompartibleComoArchivo(typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }));
      })
      .catch(() => toast.error("No pudimos generar la imagen"));
    return () => {
      cancelled = true;
      if (src) URL.revokeObjectURL(src);
      setImagen(null);
    };
  }, [open, url, businessName, fileName]);

  function descargar() {
    if (!imagen) return;
    const a = document.createElement("a");
    a.href = imagen.src;
    a.download = fileName;
    a.click();
  }

  async function compartirImagen() {
    if (!imagen) return;
    const file = new File([imagen.blob], fileName, { type: "image/png" });
    try {
      await navigator.share({ files: [file], title: businessName, text: `${text} ${url}` });
    } catch (err) {
      // Cancelar el menú de compartir no es un error.
      if ((err as Error).name !== "AbortError") toast.error("No se pudo compartir la imagen");
    }
  }

  async function copiar() {
    await navigator.clipboard.writeText(url);
    setCopiado(true);
    toast.success("Link copiado");
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Compartir tu página pública"
        className={`border border-ink bg-card p-3 shadow-lift transition-transform active:translate-x-0.5 active:translate-y-0.5 ${className}`}
      >
        <Share2 aria-hidden size={20} strokeWidth={2.5} />
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end justify-center md:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="Compartir"
          >
            <button
              aria-label="Cerrar"
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-black/40"
            />
            <div className="relative m-3 w-[calc(100%-1.5rem)] max-w-md border border-ink bg-card p-5 shadow-lift pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs uppercase text-muted">
                    Compartí tu página
                  </p>
                  <p className="truncate text-xl font-bold">{businessName}</p>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar"
                  className="border border-ink p-1"
                >
                  <X aria-hidden size={18} strokeWidth={2.5} />
                </button>
              </div>

              <div className="mb-4 flex gap-3 border border-ink bg-paper p-3">
                <div className="flex aspect-[4/5] w-24 shrink-0 items-center justify-center border border-ink bg-card">
                  {imagen ? (
                    // eslint-disable-next-line @next/next/no-img-element -- blob local, no pasa por next/image
                    <img src={imagen.src} alt={`Imagen para compartir de ${businessName}`} className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon aria-hidden size={22} className="animate-pulse text-muted" />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                  <p className="font-mono text-xs font-bold uppercase">Imagen con QR</p>
                  {compartibleComoArchivo && (
                    <button
                      onClick={() => void compartirImagen()}
                      disabled={!imagen}
                      className="flex items-center justify-center gap-2 border border-ink bg-ink px-3 py-2 text-sm font-bold uppercase text-paper disabled:opacity-40"
                    >
                      <Share2 aria-hidden size={16} strokeWidth={2.5} /> Compartir imagen
                    </button>
                  )}
                  <button
                    onClick={descargar}
                    disabled={!imagen}
                    className="flex items-center justify-center gap-2 border border-ink bg-card px-3 py-2 text-sm font-bold uppercase disabled:opacity-40"
                  >
                    <Download aria-hidden size={16} strokeWidth={2.5} /> Descargar
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {REDES.map((r) => (
                  <a
                    key={r.label}
                    href={r.href(url, text)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setOpen(false)}
                    className={`flex flex-col items-center justify-center gap-1 border border-ink py-3 text-xs font-bold shadow-card ${r.bg}`}
                  >
                    {r.icon}
                    {r.label}
                  </a>
                ))}
                {nativo && (
                  <button
                    onClick={() =>
                      void navigator
                        .share({ title: businessName, text, url })
                        .catch(() => undefined)
                    }
                    className="flex flex-col items-center justify-center gap-1 border border-ink bg-paper py-3 text-xs font-bold shadow-card"
                  >
                    <MoreHorizontal aria-hidden size={22} strokeWidth={2.5} />
                    Más apps…
                  </button>
                )}
              </div>

              <div className="mt-4 flex gap-2">
                <a
                  href={path}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate border border-ink bg-paper px-2 py-2 font-mono text-xs font-bold"
                >
                  {url}
                </a>
                <button
                  onClick={() => void copiar()}
                  className="flex items-center gap-1 border border-ink bg-ink px-3 font-mono text-xs font-bold uppercase text-paper"
                >
                  {copiado ? (
                    <Check aria-hidden size={14} />
                  ) : (
                    <Copy aria-hidden size={14} />
                  )}
                  {copiado ? "Listo" : "Copiar"}
                </button>
              </div>

              {children && (
                <div className="mt-5 border-t border-ink pt-4">{children}</div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
