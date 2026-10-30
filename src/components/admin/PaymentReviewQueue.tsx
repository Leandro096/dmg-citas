"use client";

import { useState, useTransition } from "react";
import { rejectPayment, setPaymentVerified } from "@/app/(admin)/actions/appointments";
import type { AppointmentView } from "@/components/admin/AppointmentCard";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { formatDateLong, formatTime, money } from "@/lib/booking";

const PAGE = 6;
const isPdf = (name: string) => /\.pdf$/i.test(name);

function ReviewItem({ a, canWrite }: { a: AppointmentView; canWrite: boolean }) {
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const receipt = a.docs.filter((d) => d.kind === "PAYMENT_RECEIPT").at(-1);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "No se pudo completar la acción.");
    });
  };

  return (
    <li className={`grid gap-4 rounded-2xl border border-warning/30 bg-surface p-4 sm:p-5 ${receipt?.url ? "sm:grid-cols-[9rem_1fr]" : ""}`}>
      {receipt?.url && (
        <div className="h-40 overflow-hidden rounded-xl border border-line bg-cream sm:h-full sm:min-h-36">
          {!isPdf(receipt.name) ? (
            <a href={receipt.url} target="_blank" rel="noreferrer" aria-label={`Abrir comprobante de ${a.patient.name}`} className="block h-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={receipt.url} alt={`Comprobante de ${a.patient.name}`} className="h-full w-full object-cover" />
            </a>
          ) : (
            <a href={receipt.url} target="_blank" rel="noreferrer" className="flex h-full flex-col items-center justify-center gap-2 text-sm font-medium text-wine hover:bg-blush">
              <Icon icon="lucide:file-text" className="h-7 w-7" />Abrir PDF
            </a>
          )}
        </div>
      )}

      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="font-sans text-base font-semibold">{a.patient.name}</h3>
          <span className="font-display text-lg font-semibold">{money(a.amount)}</span>
        </div>
        <p className="mt-1 text-sm text-muted">
          {formatDateLong(a.date).replace(/ de \d{4}$/, "")} · {formatTime(a.time)} · {a.type === "VIRTUAL" ? "Virtual" : "Presencial"}
        </p>

        {canWrite && !rejecting && (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => run(() => setPaymentVerified(a.id, true))}>
              <Icon icon="lucide:check" className="h-4 w-4" />Aprobar pago
            </button>
            <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => setRejecting(true)}>Rechazar</button>
          </div>
        )}

        {canWrite && rejecting && (
          <div className="mt-4 space-y-2">
            <label className="block text-sm font-medium" htmlFor={`rej-${a.id}`}>Motivo para la paciente <span className="font-normal text-muted">(opcional)</span></label>
            <input id={`rej-${a.id}`} className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. el monto no coincide" autoFocus />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => run(() => rejectPayment(a.id, note))}>Rechazar comprobante</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => { setRejecting(false); setNote(""); }}>Volver</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    </li>
  );
}

/** Comprobantes enviados: la imagen junto a los datos de la cita, con aprobar o rechazar en un paso. */
export function PaymentReviewQueue({ rows, canWrite }: { rows: AppointmentView[]; canWrite: boolean }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);

  if (!rows.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-teal-soft text-teal"><Icon icon="lucide:check-circle-2" className="h-5 w-5" /></div>
        <h3 className="mt-3 font-sans font-semibold">No hay pagos por revisar</h3>
        <p className="mt-1 text-sm text-muted">Cuando una paciente envíe su comprobante, aparecerá aquí.</p>
      </div>
    );
  }

  return (
    <div>
      <ul className="grid gap-4 lg:grid-cols-2">
        {rows.slice((cur - 1) * PAGE, cur * PAGE).map((a) => <ReviewItem key={a.id} a={a} canWrite={canWrite} />)}
      </ul>
      <Pagination page={cur} pages={pages} total={rows.length} size={PAGE} onPage={setPage} />
    </div>
  );
}
