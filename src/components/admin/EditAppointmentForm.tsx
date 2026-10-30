"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { getAvailability } from "@/app/(admin)/actions/availability";
import { updateStaffAppointment } from "@/app/(admin)/actions/staff-booking";
import { CardLinksFields } from "@/components/admin/CardLinksFields";
import { OverbookWarning } from "@/components/admin/OverbookWarning";
import { Calendar } from "@/components/booking/Calendar";
import { Icon } from "@/components/ui/Icon";
import { DOCTOR, formatDateLong, formatTime, localNow, type AppointmentType, type Slot } from "@/lib/booking";

export type EditInitial = {
  id: string; date: string; time: string; type: AppointmentType; amount: number; status: string;
  mainReason: string; goals: string; fullName: string; phone: string; email: string;
  cardReservationUrl: string; cardFullUrl: string; overbooked: boolean;
};

const panel = "overflow-hidden rounded-2xl border border-line bg-surface shadow-panel";
const panelHead = "border-b border-line px-5 py-4";
const input = "field mt-1.5";
const ring = "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

export function EditAppointmentForm({ initial, workingDays, canOverride }: { initial: EditInitial; workingDays: number[]; canOverride: boolean }) {
  const today = localNow().date;
  const maxDate = new Date(new Date(`${today}T12:00:00Z`).getTime() + DOCTOR.maxDaysAhead * 86400_000).toISOString().slice(0, 10);

  const [f, setF] = useState({
    fullName: initial.fullName, phone: initial.phone, email: initial.email,
    mainReason: initial.mainReason, goals: initial.goals, amount: String(initial.amount), type: initial.type,
    cardReservationUrl: initial.cardReservationUrl, cardFullUrl: initial.cardFullUrl,
  });
  const [month, setMonth] = useState({ year: Number(initial.date.slice(0, 4)), month: Number(initial.date.slice(5, 7)) - 1 });
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [slots, setSlots] = useState<{ date: string; list: Slot[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState<{ moved: boolean } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    let cancelled = false;
    getAvailability(date, initial.id, canOverride).then((list) => !cancelled && setSlots({ date, list }));
    return () => { cancelled = true; };
  }, [date, initial.id, canOverride]);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const fe = (k: string) => fieldErrors[k]?.[0] && <p className="mt-1 text-xs text-danger">{fieldErrors[k][0]}</p>;
  const unchangedSlot = date === initial.date && time === initial.time;
  const pendingStatus = initial.status === "PENDING_INFO" || initial.status === "PENDING_PAYMENT";
  const available = slots?.date === date ? slots.list.filter((s) => s.available).length : null;
  // Sobreturno: la doctora puede elegir un horario ocupado; se detecta por el horario elegido, sin casilla.
  const chosen = slots?.date === date ? slots.list.find((s) => s.time === time) : undefined;
  const overbook = canOverride && !!chosen?.busy;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    start(async () => {
      const res = await updateStaffAppointment({
        id: initial.id, fullName: f.fullName, phone: f.phone, email: f.email, appointmentType: f.type,
        date, time, amount: Number(f.amount), mainReason: f.mainReason, goals: f.goals,
        cardReservationUrl: f.cardReservationUrl, cardFullUrl: f.cardFullUrl, override: canOverride ? overbook : undefined,
      });
      if (res.ok) setSaved({ moved: !unchangedSlot });
      else {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        getAvailability(date, initial.id, canOverride).then((list) => setSlots({ date, list }));
      }
    });
  };

  if (saved) {
    return (
      <div className={`${panel} mx-auto max-w-xl space-y-3 p-8 text-center`} role="status">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-teal-soft text-success"><Icon icon="lucide:check-circle-2" className="text-2xl" /></div>
        <h2 className="text-2xl">Cita actualizada</h2>
        <p className="text-sm text-muted">
          {formatDateLong(date)} · {formatTime(time)}.
          {saved.moved && pendingStatus && " El plazo del paciente se renovó; reenvíale el enlace desde la cita si cambió la fecha."}
          {saved.moved && initial.status === "CONFIRMED" && " Avísale al paciente del cambio de horario."}
        </p>
        <Link href="/dashboard" className="text-sm font-medium text-wine underline">Volver a citas</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[1fr_360px]" noValidate>
      <div className="space-y-5">
        <section className={panel} aria-labelledby="e-paciente">
          <div className={panelHead}>
            <h2 id="e-paciente" className="font-sans font-semibold">1. Paciente y consulta</h2>
            <p className="mt-0.5 text-xs text-muted">Datos de contacto y lo que el paciente indicó para su cita.</p>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-2">
            <label className="text-xs font-medium sm:col-span-2">Nombre completo
              <input value={f.fullName} onChange={(e) => set("fullName", e.target.value)} className={input} />{fe("fullName")}</label>
            <label className="text-xs font-medium">WhatsApp
              <input type="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} className={input} />{fe("phone")}</label>
            <label className="text-xs font-medium">Correo
              <input type="email" value={f.email} onChange={(e) => set("email", e.target.value)} className={input} />{fe("email")}</label>
            <label className="text-xs font-medium sm:col-span-2">Motivo de la consulta
              <textarea rows={2} value={f.mainReason} onChange={(e) => set("mainReason", e.target.value)} className={input} />{fe("mainReason")}</label>
            <label className="text-xs font-medium sm:col-span-2">Objetivo
              <textarea rows={2} value={f.goals} onChange={(e) => set("goals", e.target.value)} className={input} />{fe("goals")}</label>
          </div>
        </section>

        <section className={panel} aria-labelledby="e-fecha">
          <div className={panelHead}>
            <h2 id="e-fecha" className="font-sans font-semibold">2. Fecha y hora</h2>
            <p className="mt-0.5 text-xs text-muted">Elige otro horario disponible para reprogramar.</p>
          </div>
          <div className="p-5">
            <Calendar month={month} onMonthChange={setMonth} selected={date} onSelect={(d) => { setDate(d); setTime(""); }} today={today} maxDate={maxDate} workingDays={workingDays} />
            <div className="mt-5 border-t border-line pt-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-sans text-sm font-semibold">Horarios disponibles</h3>
                  <p className="mt-0.5 text-xs text-muted">{formatDateLong(date)}</p>
                </div>
                {available !== null && <span className="badge badge-ok badge-plain">{available} disponibles</span>}
              </div>
              {slots?.date !== date ? <p className="text-sm text-muted" role="status">Buscando horarios…</p>
                : !slots.list.length ? <p className="text-sm text-muted">No hay horarios este día.</p>
                : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {slots.list.map((s) => (
                      <button key={s.time} type="button" disabled={!s.available} onClick={() => setTime(s.time)} aria-pressed={s.time === time}
                        className={`rounded-xl border px-3 py-2.5 text-sm transition-all ${ring} ${s.time === time ? "border-brand bg-brand text-white shadow-[0_5px_14px_rgba(199,47,122,0.22)]" : s.available && s.busy ? "border-warning/40 bg-amber-soft text-warning hover:border-warning" : s.available ? "border-line hover:border-brand/40 hover:bg-surface" : "cursor-not-allowed border-line bg-cream text-muted/50 line-through"}`}>
                        {formatTime(s.time)}{s.busy && s.available && <span className="block text-[9px] font-semibold uppercase">Sobreturno</span>}
                      </button>
                    ))}
                  </div>
                )}
              {overbook && <OverbookWarning />}
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24">
        <section className={panel} aria-labelledby="e-detalles">
          <div className={panelHead}><h2 id="e-detalles" className="font-sans font-semibold">3. Detalles de la cita</h2></div>
          <div className="space-y-5 p-5">
            <div>
              <span className="text-xs font-medium">Modalidad</span>
              <div role="radiogroup" aria-label="Modalidad" className="mt-2 grid grid-cols-2 gap-2">
                {([["PRESENCIAL", "Presencial", "lucide:map-pin"], ["VIRTUAL", "Virtual", "lucide:video"]] as const).map(([v, l, ic]) => (
                  <button key={v} type="button" role="radio" aria-checked={f.type === v} onClick={() => set("type", v)}
                    className="choice">
                    <Icon icon={ic} className="mr-1 inline h-4 w-4" />{l}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="e-amount" className="text-xs font-medium">Monto de reserva <span className="font-normal text-muted">({DOCTOR.currency})</span></label>
              <div className="relative mt-2">
                <span className="absolute left-3 top-2.5 text-sm text-muted" aria-hidden="true">{DOCTOR.currency}</span>
                <input id="e-amount" type="number" inputMode="decimal" min={0} step="50" value={f.amount} onChange={(e) => set("amount", e.target.value)}
                  className="field pl-12" />
              </div>
              {fe("amount")}
            </div>
            <CardLinksFields reservation={f.cardReservationUrl} full={f.cardFullUrl}
              onChange={(v) => setF((s) => ({ ...s, cardReservationUrl: v.reservation, cardFullUrl: v.full }))}
              errors={{ reservation: fieldErrors.cardReservationUrl?.[0], full: fieldErrors.cardFullUrl?.[0] }} />
            <div className="rounded-xl border border-line bg-cream p-3">
              <div className="text-sm font-semibold">Resumen</div>
              <dl className="mt-3 space-y-2 text-sm">
                {([["Paciente", f.fullName || "—"], ["Fecha", formatDateLong(date)], ["Hora", time ? formatTime(time) : "Por seleccionar"], ["Modalidad", f.type === "VIRTUAL" ? "Virtual" : "Presencial"]] as const).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
                ))}
              </dl>
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button type="submit" disabled={pending || !time}
              className="btn btn-primary w-full">
              <Icon icon={pending ? "lucide:loader-2" : "lucide:save"} className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
              {pending ? "Guardando…" : "Guardar cambios"}
            </button>
            <Link href="/dashboard" className="block text-center text-xs text-muted hover:text-wine">Cancelar y volver a citas</Link>
          </div>
        </section>
      </aside>
    </form>
  );
}
