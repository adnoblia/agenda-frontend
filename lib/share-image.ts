import QRCode from "qrcode";

/** Nombre de la app que va al pie de la imagen (el mismo del badge "Agenda ®"). */
export const APP_NAME = "Agenda";

const W = 1080;
const H = 1350;
const M = 72; // margen
const INK = "#111111";
const PAPER = "#fafafa";
const CARD = "#ffffff";
const ACCENT = "#ff6f69";
const MUTED = "#6b6b6b";

/** Familias reales de next/font (los nombres llevan hash): se leen de las variables CSS del <html>. */
function fonts() {
  const css = getComputedStyle(document.documentElement);
  const sans = css.getPropertyValue("--font-grotesk").trim() || "system-ui, sans-serif";
  const mono = css.getPropertyValue("--font-mono-face").trim() || "ui-monospace, monospace";
  return { sans, mono };
}

/** Parte `text` en líneas que entren en `maxWidth` con la fuente actual del contexto. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) line = test;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Caja con borde y sombra dura, como las tarjetas de la app. */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, shadow = 16) {
  if (shadow) {
    ctx.fillStyle = INK;
    ctx.fillRect(x + shadow, y + shadow, w, h);
  }
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  ctx.strokeRect(x, y, w, h);
}

/**
 * Dibuja la imagen para compartir: "Haga su reserva en <negocio>", un QR a la página pública
 * y el nombre de la app con el copyright al pie. Devuelve un PNG.
 */
export async function buildShareImage({ businessName, url }: { businessName: string; url: string }): Promise<Blob> {
  const { sans, mono } = fonts();
  await Promise.all([
    document.fonts.load(`700 40px ${sans}`),
    document.fonts.load(`700 40px ${mono}`),
    document.fonts.load(`400 40px ${mono}`),
  ]).catch(() => undefined);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Badge de la marca
  ctx.font = `700 30px ${mono}`;
  const badge = `${APP_NAME.toUpperCase()} ®`;
  const bw = ctx.measureText(badge).width + 40;
  box(ctx, M, M, bw, 64, CARD, 6);
  ctx.fillStyle = INK;
  ctx.fillText(badge, M + 20, M + 43);

  // Bloque de color con el nombre del negocio, achicando la letra hasta que entre en 3 líneas.
  const blockY = 180;
  const innerW = W - 2 * M - 96;
  let size = 112;
  let lines: string[] = [];
  do {
    ctx.font = `700 ${size}px ${sans}`;
    lines = wrap(ctx, businessName.toUpperCase(), innerW);
    size -= 4;
  } while ((lines.length > 3 || lines.some((l) => ctx.measureText(l).width > innerW)) && size > 40);
  size += 4;
  const lineH = size * 0.92;
  const blockH = 48 + 40 + 28 + lines.length * lineH + 40;
  box(ctx, M, blockY, W - 2 * M, blockH, ACCENT);
  ctx.fillStyle = INK;
  ctx.font = `700 34px ${mono}`;
  ctx.fillText("HAGA SU RESERVA EN", M + 48, blockY + 48 + 30);
  ctx.font = `700 ${size}px ${sans}`;
  lines.forEach((l, i) => ctx.fillText(l, M + 48, blockY + 48 + 40 + 28 + (i + 1) * lineH - size * 0.12));

  // Mensaje
  const msgY = blockY + blockH + 110;
  ctx.font = `700 64px ${sans}`;
  ctx.fillText("¡LE ESPERAMOS!", M, msgY);

  // QR a la página pública
  const footerY = H - M - 70;
  const qrTop = msgY + 60;
  const qrBox = Math.min(440, footerY - qrTop - 150);
  const qrX = (W - qrBox) / 2;
  box(ctx, qrX, qrTop, qrBox, qrBox, CARD);
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const pad = 28;
  const cell = Math.floor((qrBox - 2 * pad) / n);
  const off = (qrBox - cell * n) / 2;
  ctx.fillStyle = INK;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) ctx.fillRect(qrX + off + c * cell, qrTop + off + r * cell, cell, cell);

  ctx.textAlign = "center";
  ctx.font = `700 28px ${mono}`;
  ctx.fillText("ESCANEE EL CÓDIGO PARA RESERVAR", W / 2, qrTop + qrBox + 70);
  ctx.font = `400 26px ${mono}`;
  ctx.fillStyle = MUTED;
  const shown = url.replace(/^https?:\/\//, "");
  ctx.fillText(shown.length > 52 ? `${shown.slice(0, 51)}…` : shown, W / 2, qrTop + qrBox + 112);

  // Pie: nombre de la app y copyright
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.fillRect(M, footerY, W - 2 * M, 4);
  ctx.font = `700 34px ${sans}`;
  ctx.fillText(`${APP_NAME} ®`, M, footerY + 56);
  ctx.textAlign = "right";
  ctx.font = `400 24px ${mono}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(`© ${new Date().getFullYear()} ${APP_NAME}. Todos los derechos reservados.`, W - M, footerY + 54);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo generar la imagen"))), "image/png"),
  );
}
