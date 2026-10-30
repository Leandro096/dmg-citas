import Link from "next/link";

type Props = {
  page: number;
  pages: number;
  total?: number;
  size?: number;
  /** Para listas con la página en la URL (servidor). */
  hrefFor?: (page: number) => string;
  /** Para listas con la página en estado (cliente). */
  onPage?: (page: number) => void;
};

/** Paginación común a todas las listas: Anterior, rango visible y Siguiente. Se oculta si cabe en una página. */
export function Pagination({ page, pages, total, size, hrefFor, onPage }: Props) {
  if (pages <= 1) return null;
  const range = total && size ? `${(page - 1) * size + 1}–${Math.min(page * size, total)} de ${total}` : `Página ${page} de ${pages}`;

  const step = (to: number, label: string, disabled: boolean) => {
    const cls = "btn btn-secondary btn-sm";
    if (disabled) return <span className={`${cls} pointer-events-none opacity-40`} aria-disabled="true">{label}</span>;
    return hrefFor
      ? <Link href={hrefFor(to)} className={cls} scroll>{label}</Link>
      : <button type="button" className={cls} onClick={() => onPage?.(to)}>{label}</button>;
  };

  return (
    <nav className="mt-5 flex items-center justify-between gap-3 text-sm" aria-label="Paginación">
      {step(page - 1, "Anterior", page <= 1)}
      <span className="text-muted" aria-live="polite">{range}</span>
      {step(page + 1, "Siguiente", page >= pages)}
    </nav>
  );
}
