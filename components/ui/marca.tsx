import Link from "next/link";

/** El badge "Agenda ®": antes copiado a mano en la home y en la página pública. */
export function Marca({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="border border-ink bg-card px-2 py-1 font-mono text-sm font-bold uppercase shadow-card"
    >
      Agenda ®
    </Link>
  );
}
