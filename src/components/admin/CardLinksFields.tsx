const input = "mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft";

type Props = {
  reservation: string;
  full: string;
  onChange: (v: { reservation: string; full: string }) => void;
  errors?: { reservation?: string; full?: string };
};

/** Enlaces de pago con tarjeta (Billet) de ESTA cita. Se crean a mano en Billet y vencen a las 24 horas. */
export function CardLinksFields({ reservation, full, onChange, errors }: Props) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-line bg-cream p-3">
      <legend className="px-1 text-xs font-medium">Pago con tarjeta (Billet) <span className="font-normal text-muted">· opcional</span></legend>
      <p className="text-[11px] leading-relaxed text-muted">
        Crea los enlaces <strong>manualmente</strong> en Billet y pégalos aquí. Vencen a las 24 horas, igual que el horario apartado: si los
        creas de nuevo, edita la cita y reemplázalos. Si dejas una casilla vacía, el paciente no verá esa opción.
      </p>
      <label className="block text-xs font-medium">Enlace de pago de la reserva
        <input type="url" inputMode="url" autoComplete="off" placeholder="https://…" value={reservation} className={input}
          onChange={(e) => onChange({ reservation: e.target.value, full })} />
        {errors?.reservation && <p className="mt-1 text-xs text-danger">{errors.reservation}</p>}
      </label>
      <label className="block text-xs font-medium">Enlace de pago completo de la consulta
        <input type="url" inputMode="url" autoComplete="off" placeholder="https://…" value={full} className={input}
          onChange={(e) => onChange({ reservation, full: e.target.value })} />
        {errors?.full && <p className="mt-1 text-xs text-danger">{errors.full}</p>}
      </label>
    </fieldset>
  );
}
