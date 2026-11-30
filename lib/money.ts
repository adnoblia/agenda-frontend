/**
 * Precios. El back guarda centavos (enteros, nunca decimales) y cada negocio
 * define su moneda y su locale: el formato sale de ahí, no del navegador.
 */

/** 1500000 + "ARS" + "es-AR" -> "$ 15.000,00". 0 -> "Gratis". */
export function formatPrice(priceCents: number, currency: string, locale: string): string {
  if (priceCents === 0) return "Gratis";
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(priceCents / 100);
}
