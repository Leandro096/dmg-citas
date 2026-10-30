const TINTS = ["bg-brand-soft text-brand-dark", "bg-teal-soft text-teal", "bg-neutral-soft text-wine"];

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
const tintOf = (name: string) => TINTS[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % TINTS.length];

/** Iniciales sobre un color estable por nombre, para reconocer a una paciente de un vistazo. */
export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  const dim = size === "lg" ? "h-16 w-16 text-xl" : "h-10 w-10 text-sm";
  return <span className={`grid shrink-0 place-items-center rounded-full font-semibold ${dim} ${tintOf(name)}`} aria-hidden="true">{initials(name)}</span>;
}
