import type { InputHTMLAttributes } from "react";

/** Label + input de un formulario, con el estilo del proyecto. Usado en casi toda pantalla con ABM. */
export function Field({
  label,
  name,
  ...input
}: { label: string; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-xs font-bold uppercase">{label}</span>
      <input
        name={name}
        className="border border-ink bg-paper px-3 py-2 text-lg outline-none focus:bg-hold"
        {...input}
      />
    </label>
  );
}
