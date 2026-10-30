// Anillo de marca: reloj y plato a la vez. Cada segmento es una cita del día y su color indica el estado.
export type RingTone = "done" | "action" | "pending";

const TONE_COLOR: Record<RingTone, string> = {
  done: "var(--color-teal)",
  action: "var(--color-warning)",
  pending: "var(--color-brand)",
};

export function Ring({ segments, size = 112, label, children }: {
  segments: RingTone[];
  size?: number;
  label: string;
  children?: React.ReactNode;
}) {
  const stroke = Math.max(6, size / 12);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const n = Math.max(segments.length, 1);
  const gap = n > 1 ? Math.min(6, c / n / 4) : 0;
  const len = c / n - gap;

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        {segments.length === 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />}
        {segments.map((tone, i) => (
          <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" strokeLinecap="round"
            stroke={TONE_COLOR[tone]} strokeWidth={stroke}
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-(i * (c / n))} />
        ))}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
