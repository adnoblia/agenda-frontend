import { type ButtonHTMLAttributes } from "react";

type Tone = "ink" | "accent" | "sky" | "confirmed" | "paper";

const TONES: Record<Tone, string> = {
  ink: "bg-ink text-paper",
  accent: "bg-accent text-ink",
  sky: "bg-sky text-ink",
  confirmed: "bg-confirmed text-ink",
  paper: "bg-card text-ink",
};

/** Botón con sombra dura que se"hunde" al apretarlo. */
export function Button({
  tone = "paper",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      {...props}
      className={[
        "border border-ink px-4 py-2 font-bold uppercase tracking-tight shadow-card",
        "transition-[transform,box-shadow] duration-100 active:translate-x-1 active:translate-y-1 active:shadow-none",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:active:translate-x-0 disabled:active:translate-y-0",
        TONES[tone],
        className,
      ].join(" ")}
    />
  );
}
