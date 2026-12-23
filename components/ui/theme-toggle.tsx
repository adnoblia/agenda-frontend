"use client";

import { useState } from "react";
import { applyTheme, getStoredTheme, type Theme } from "@/lib/theme";

/** Botón flotante para alternar entre tema claro (por defecto) y oscuro.
 *  El valor inicial se lee de localStorage al vuelo: en el server siempre es "light"
 *  (ver getStoredTheme), así que el emoji puede diferir al hidratar — es lo esperado. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme());

  function alternar() {
    const next = theme === "light" ? "dark" : "light";
    applyTheme(next);
    setTheme(next);
  }

  return (
    <button
      onClick={alternar}
      suppressHydrationWarning
      aria-label={theme === "light" ? "Pasar a tema oscuro" : "Pasar a tema claro"}
      className="theme-toggle fixed right-4 bottom-4 z-40 border border-ink bg-card px-3 py-2 font-mono text-sm font-bold shadow-card"
    >
      {theme === "light" ? "🌙" : "☀️"}
    </button>
  );
}
