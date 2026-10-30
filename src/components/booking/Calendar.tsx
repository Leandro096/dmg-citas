"use client";

import { Icon } from "@/components/ui/Icon";

const DAYS = ["L", "M", "X", "J", "V", "S", "D"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

type Props = {
  month: { year: number; month: number };
  onMonthChange: (m: { year: number; month: number }) => void;
  selected: string | null;
  onSelect: (date: string) => void;
  today: string;
  /** Fechas habilitables: [today, maxDate] y solo días laborables. Ignorado con `anyDay`. */
  maxDate?: string;
  workingDays?: number[];
  /** Panel de agenda: cualquier día es seleccionable (también pasados). */
  anyDay?: boolean;
  /** Días con citas (se marcan con un punto). */
  marked?: ReadonlySet<string>;
  title?: string;
  compact?: boolean;
};

const navBtn = "rounded-lg border border-line p-2 text-ink transition-colors hover:bg-blush disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-rose focus-visible:outline-none";

export function Calendar({ month, onMonthChange, selected, onSelect, today, maxDate, workingDays, anyDay, marked, title = "Mes seleccionado", compact }: Props) {
  const { year, month: m } = month;
  const offset = (new Date(year, m, 1).getDay() + 6) % 7; // semana inicia en lunes
  const total = new Date(year, m + 1, 0).getDate();
  const shift = (delta: number) => {
    const d = new Date(year, m + delta, 1);
    onMonthChange({ year: d.getFullYear(), month: d.getMonth() });
  };
  const canPrev = anyDay || iso(year, m, 1) > today.slice(0, 8) + "01";
  const canNext = anyDay || !maxDate || iso(year, m + 1, 1) <= maxDate;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="text-xs text-muted">{title}</div>
          <div className="font-display text-xl text-ink" aria-live="polite">{MONTHS[m]} {year}</div>
        </div>
        <div className="flex gap-1">
          <button type="button" aria-label="Mes anterior" disabled={!canPrev} onClick={() => shift(-1)} className={navBtn}><Icon icon="lucide:chevron-left" /></button>
          <button type="button" aria-label="Mes siguiente" disabled={!canNext} onClick={() => shift(1)} className={navBtn}><Icon icon="lucide:chevron-right" /></button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {DAYS.map((d) => <span key={d} className="py-1 text-[10px] text-muted">{d}</span>)}
        {Array.from({ length: offset }).map((_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: total }, (_, i) => i + 1).map((d) => {
          const date = iso(year, m, d);
          const dow = (offset + d) % 7; // 0=Dom..6=Sáb
          const enabled = anyDay || (!!workingDays?.includes(dow) && date >= today && (!maxDate || date <= maxDate));
          const isSel = date === selected;
          return (
            <button key={d} type="button" disabled={!enabled} onClick={() => onSelect(date)} aria-pressed={isSel} aria-label={date}
              className={[
                `relative rounded-lg border text-xs transition-all focus-visible:ring-2 focus-visible:ring-rose focus-visible:outline-none ${compact ? "py-2" : "py-2.5"}`,
                isSel ? "border-wine bg-wine font-semibold text-white shadow-[0_5px_14px_rgba(116,52,71,0.2)]"
                  : enabled ? `border-transparent text-ink hover:border-brand/40 hover:bg-surface ${date === today ? "outline-2 outline-offset-1 outline-[#d9b8c1]" : ""}`
                  : "cursor-not-allowed border-transparent text-muted opacity-50",
              ].join(" ")}>
              {d}
              {marked?.has(date) && <span aria-hidden="true" className={`absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${isSel ? "bg-surface" : "bg-wine"}`} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
