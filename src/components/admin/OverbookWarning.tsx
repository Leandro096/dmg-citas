import { Icon } from "@/components/ui/Icon";

/** Aviso bajo los horarios cuando la doctora elige uno que ya tiene otra cita (sobreturno). */
export function OverbookWarning() {
  return (
    <div role="alert" className="mt-4 flex gap-2 rounded-xl border border-warning/40 bg-amber-soft p-3 text-xs text-warning">
      <Icon icon="lucide:triangle-alert" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <strong>Este horario ya está ocupado.</strong> Si continúas, la cita se agendará como <strong>sobreturno</strong> y compartirá la hora con otra cita.
      </span>
    </div>
  );
}
