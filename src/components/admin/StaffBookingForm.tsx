"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { getAvailability } from "@/app/(admin)/actions/availability";
import { createStaffAppointment } from "@/app/(admin)/actions/staff-booking";
import { CardLinksFields } from "@/components/admin/CardLinksFields";
import { OverbookWarning } from "@/components/admin/OverbookWarning";
import { Calendar } from "@/components/booking/Calendar";
import { CopyButton } from "@/components/ui/CopyButton";
import { Icon } from "@/components/ui/Icon";
import { DOCTOR, formatDateLong, formatTime, localNow, type AppointmentType, type BookingChannel, type Slot } from "@/lib/booking";

type PatientOption = { id: string; name: string; email: string | null; phone: string };

const panel = "overflow-hidden rounded-2xl border border-line bg-surface shadow-panel";
const panelHead = "border-b border-line px-5 py-4";
const input = "field mt-1.5";
const ring = "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
const TINTS = ["bg-brand-soft text-wine", "bg-teal-soft text-success", "bg-neutral-soft text-ink"];

function Steps({ step }: { step: 1 | 2 | 3 }) {
  const items = ["Paciente", "Fecha y hora", "Confirmar"];
  return (
    <ol className="hidden items-center gap-2 text-xs text-muted sm:flex" aria-label="Pasos">
      {items.map((l, i) => {
        const n = i + 1;
        const cls = step === n ? "border-brand bg-brand text-white" : step > n ? "border-teal/30 bg-teal-soft text-success" : "border-line";
        return (
          <li key={l} className="flex items-center gap-2" aria-current={step === n ? "step" : undefined}>
            <span className={`grid h-7 w-7 place-items-center rounded-full border font-semibold transition-colors ${cls}`}>{step > n ? "✓" : n}</span>
            <span>{l}</span>
            {n < 3 && <span className="h-px w-7 bg-line" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

export function StaffBookingForm({ patients, workingDays, initialPatientId, canOverride }: { patients: PatientOption[]; workingDays: number[]; initialPatientId?: string; canOverride: boolean }) {
  const today = localNow().date;
  const maxDate = new Date(new Date(`${today}T12:00:00Z`).getTime() + DOCTOR.maxDaysAhead * 86400_000).toISOString().slice(0, 10);

  const [mode, setMode] = useState<"EXISTING" | "NEW">(initialPatientId || patients.length ? "EXISTING" : "NEW");
  const [filter, setFilter] = useState("");
  const [patientId, setPatientId] = useState(initialPatientId ?? patients[0]?.id ?? "");
  const [np, setNp] = useState({ fullName: "", email: "", phone: "" });
  const [type, setType] = useState<AppointmentType>("PRESENCIAL");
  const [channel, setChannel] = useState<BookingChannel>("WHATSAPP");
  const [amount, setAmount] = useState(String(DOCTOR.reservationFee));
  const [card, setCard] = useState({ reservation: "", full: "" });
  const [month, setMonth] = useState({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 });
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<{ date: string; list: Slot[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [done, setDone] = useState<{ link: string; whatsappUrl: string | null; emailSent: boolean | null } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    getAvailability(date, undefined, canOverride).then((list) => !cancelled && setSlots({ date, list }));
    return () => { cancelled = true; };
  }, [date, canOverride]);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return patients.filter((p) => p.id === patientId || !q || p.name.toLowerCase().includes(q) || (p.email ?? "").toLowerCase().includes(q) || p.phone.includes(q));
  }, [patients, filter, patientId]);

  const selected = patients.find((p) => p.id === patientId);
  const patientName = mode === "EXISTING" ? selected?.name : np.fullName.trim();
  const step: 1 | 2 | 3 = !patientName ? 1 : !date || !time ? 2 : 3;
  const available = slots?.date === date ? slots.list.filter((s) => s.available).length : null;
  // Sobreturno: la doctora puede elegir un horario ocupado; se detecta por el horario elegido, sin casilla.
  const chosen = slots?.date === date ? slots.list.find((s) => s.time === time) : undefined;
  const overbook = canOverride && !!chosen?.busy;

  const fe = (k: string) => fieldErrors[k]?.[0] && <p className="mt-1 text-xs text-danger">{fieldErrors[k][0]}</p>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "EXISTING" && !patientId) return setError("Selecciona un paciente.");
    if (!date || !time) return setError("Selecciona una fecha y un horario.");
    setError(null);
    setFieldErrors({});
    start(async () => {
      const res = await createStaffAppointment({
        ...(mode === "EXISTING" ? { patientId } : { ...np }),
        channel, appointmentType: type, date, time, amount: Number(amount),
        cardReservationUrl: card.reservation, cardFullUrl: card.full, override: overbook,
      });
      if (res.ok) setDone({ link: res.link, whatsappUrl: res.whatsappUrl, emailSent: res.emailSent });
      else {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        if (!res.fieldErrors) getAvailability(date, undefined, canOverride).then((list) => setSlots({ date, list }));
      }
    });
  };

  if (done) {
    return (
      <div className={`${panel} mx-auto max-w-xl space-y-4 p-8 text-center`} role="status">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-blush text-wine"><Icon icon="lucide:calendar-clock" className="text-2xl" /></div>
        <h2 className="text-2xl">Cita pre-reservada</h2>
        <p className="text-sm text-muted">
          {date && time && `${formatDateLong(date)} · ${formatTime(time)}`}. El horario queda apartado {DOCTOR.holdHours} horas; la cita se confirma cuando el paciente
          complete sus datos y suba el comprobante de la reserva.
        </p>
        {done.whatsappUrl && (
          <a href={done.whatsappUrl} target="_blank" rel="noreferrer"
            className="btn btn-primary mx-auto">
            <Icon icon="logos:whatsapp-icon" /> Enviar enlace por WhatsApp
          </a>
        )}
        {done.emailSent === true && <p className="text-sm text-success">Enlace enviado por correo al paciente.</p>}
        {done.emailSent === false && <p className="text-sm text-danger">No se pudo enviar el correo (revisa RESEND_API_KEY). Copia el enlace y envíalo manualmente.</p>}
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
          <CopyButton value={done.link} label="Copiar enlace" />
          <Link href="/dashboard" className="font-medium text-wine underline">Ir a citas</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-3xl sm:text-4xl">Nueva cita</h1>
          <p className="mt-1 text-sm text-muted">Programa una consulta en pocos pasos y envía al paciente su enlace.</p>
        </div>
        <Steps step={step} />
      </div>

      <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[1fr_360px]" noValidate>
        <div className="space-y-5">
          <section className={panel} aria-labelledby="s-paciente">
            <div className={`${panelHead} flex items-center justify-between gap-3`}>
              <div>
                <h2 id="s-paciente" className="font-sans font-semibold">1. Paciente</h2>
                <p className="mt-0.5 text-xs text-muted">Selecciona un paciente existente o registra uno nuevo.</p>
              </div>
              <div role="radiogroup" aria-label="Tipo de paciente" className="flex rounded-xl border border-line bg-cream p-1">
                {([["EXISTING", "Existente"], ["NEW", "Nuevo"]] as const).map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => { setMode(v); setFieldErrors({}); }}
                    className={`rounded-lg px-3 py-1.5 text-xs transition-colors ${ring} ${mode === v ? "bg-brand font-semibold text-white" : "text-muted"}`}>{l}</button>
                ))}
              </div>
            </div>
            <div className="p-5">
              {mode === "EXISTING" ? (
                <div>
                  <div className="relative rounded-xl border border-line bg-cream focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand-soft">
                    <Icon icon="lucide:search" className="absolute left-3 top-3.5 h-4 w-4 text-muted" />
                    <input aria-label="Buscar paciente" placeholder="Buscar por nombre, correo o teléfono" value={filter} onChange={(e) => setFilter(e.target.value)}
                      className="w-full bg-transparent py-3 pl-9 pr-3 text-sm outline-none" />
                  </div>
                  <div role="group" aria-label="Pacientes" className="mt-2 max-h-56 overflow-hidden overflow-y-auto rounded-xl border border-line">
                    {shown.map((p, i) => {
                      const on = p.id === patientId;
                      return (
                        <button key={p.id} type="button" aria-pressed={on} onClick={() => setPatientId(p.id)}
                          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${ring} ${i > 0 ? "border-t border-line" : ""} ${on ? "bg-blush shadow-[inset_3px_0_#c72f7a]" : "hover:bg-blush"}`}>
                          <span className={`grid h-9 w-9 place-items-center rounded-full text-xs font-semibold ${TINTS[i % TINTS.length]}`} aria-hidden="true">{initials(p.name)}</span>
                          <span className="flex-1">
                            <span className="block text-sm font-medium">{p.name}</span>
                            <span className="block text-xs text-muted">{[p.email, p.phone].filter(Boolean).join(" · ")}</span>
                          </span>
                          {on && <Icon icon="lucide:check-circle-2" className="h-4 w-4 text-wine" />}
                        </button>
                      );
                    })}
                    {!shown.length && <p className="p-4 text-sm text-muted">{patients.length ? "Sin resultados." : "Aún no hay pacientes: registra uno nuevo."}</p>}
                  </div>
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-blush/70 p-3 text-xs text-muted">
                    <Icon icon="lucide:info" className="mt-0.5 h-4 w-4 shrink-0 text-wine" />
                    <span>El motivo, objetivo y analíticas los completa el paciente desde el enlace de la cita.</span>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium sm:col-span-2">Nombre completo
                    <input value={np.fullName} onChange={(e) => setNp({ ...np, fullName: e.target.value })} placeholder="Ej. María García" className={input} />{fe("fullName")}</label>
                  <label className="text-xs font-medium">{channel === "EMAIL" ? "Correo" : "Correo (opcional)"}
                    <input type="email" value={np.email} onChange={(e) => setNp({ ...np, email: e.target.value })} placeholder="correo@ejemplo.com" className={input} />{fe("email")}</label>
                  <label className="text-xs font-medium">WhatsApp
                    <input type="tel" value={np.phone} onChange={(e) => setNp({ ...np, phone: e.target.value })} placeholder="829-000-0000" className={input} />{fe("phone")}</label>
                </div>
              )}
            </div>
          </section>

          <section className={panel} aria-labelledby="s-fecha">
            <div className={panelHead}>
              <h2 id="s-fecha" className="font-sans font-semibold">2. Fecha y hora</h2>
              <p className="mt-0.5 text-xs text-muted">Elige un horario disponible para la consulta.</p>
            </div>
            <div className="p-5">
              <Calendar month={month} onMonthChange={setMonth} selected={date} onSelect={(d) => { setDate(d); setTime(null); }} today={today} maxDate={maxDate} workingDays={workingDays} />
              <div className="mt-5 border-t border-line pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-sans text-sm font-semibold">Horarios disponibles</h3>
                    <p className="mt-0.5 text-xs text-muted">{date ? formatDateLong(date) : "Selecciona un día"}</p>
                  </div>
                  {available !== null && <span className="badge badge-ok badge-plain">{available} disponibles</span>}
                </div>
                {!date ? <p className="text-sm text-muted">Elige un día en el calendario.</p>
                  : slots?.date !== date ? <p className="text-sm text-muted" role="status">Buscando horarios…</p>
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
          <section className={panel} aria-labelledby="s-detalles">
            <div className={panelHead}><h2 id="s-detalles" className="font-sans font-semibold">3. Detalles de la cita</h2></div>
            <div className="space-y-5 p-5">
              <div>
                <span className="text-xs font-medium">Modalidad</span>
                <div role="radiogroup" aria-label="Modalidad" className="mt-2 grid grid-cols-2 gap-2">
                  {([["PRESENCIAL", "Presencial", "lucide:map-pin"], ["VIRTUAL", "Virtual", "lucide:video"]] as const).map(([v, l, ic]) => (
                    <button key={v} type="button" role="radio" aria-checked={type === v} onClick={() => setType(v)}
                      className="choice">
                      <Icon icon={ic} className="mr-1 inline h-4 w-4" />{l}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="text-xs font-medium">Enviar enlace / instrucciones por</span>
                <div role="radiogroup" aria-label="Canal de envío" className="mt-2 grid grid-cols-2 gap-2">
                  {([["WHATSAPP", "WhatsApp", "lucide:message-circle"], ["EMAIL", "Correo", "lucide:mail"]] as const).map(([v, l, ic]) => (
                    <button key={v} type="button" role="radio" aria-checked={channel === v} onClick={() => setChannel(v)}
                      className="choice">
                      <Icon icon={ic} className="mr-1 inline h-4 w-4" />{l}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="sb-amount" className="text-xs font-medium">Monto de reserva <span className="font-normal text-muted">({DOCTOR.currency})</span></label>
                <div className="relative mt-2">
                  <span className="absolute left-3 top-2.5 text-sm text-muted" aria-hidden="true">{DOCTOR.currency}</span>
                  <input id="sb-amount" type="number" inputMode="decimal" min={0} step="50" value={amount} onChange={(e) => setAmount(e.target.value)}
                    className="field pl-12" />
                </div>
                {fe("amount")}
                <p className="mt-1.5 text-[11px] text-muted">El paciente verá este monto antes de confirmar.</p>
              </div>
              <CardLinksFields reservation={card.reservation} full={card.full} onChange={setCard}
                errors={{ reservation: fieldErrors.cardReservationUrl?.[0], full: fieldErrors.cardFullUrl?.[0] }} />
              <div className="rounded-xl border border-line bg-cream p-3">
                <div className="text-sm font-semibold">Resumen</div>
                <dl className="mt-3 space-y-2 text-sm">
                  {([["Paciente", patientName || "Por seleccionar"], ["Fecha", date ? formatDateLong(date) : "Por seleccionar"], ["Hora", time ? formatTime(time) : "Por seleccionar"], ["Modalidad", type === "VIRTUAL" ? "Virtual" : "Presencial"]] as const).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
                  ))}
                </dl>
              </div>
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <button type="submit" disabled={pending}
                className="btn btn-primary w-full">
                <Icon icon={pending ? "lucide:loader-2" : "lucide:calendar-plus"} className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
                {pending ? "Creando…" : "Crear cita y generar enlace"}
              </button>
              <Link href="/dashboard" className="block text-center text-xs text-muted hover:text-wine">Cancelar y volver a citas</Link>
            </div>
          </section>
          <div className="flex gap-2 rounded-xl border border-line bg-blush/70 p-3 text-xs text-muted">
            <Icon icon="lucide:shield-check" className="h-4 w-4 shrink-0 text-wine" />
            <span>La información del paciente se mantiene dentro del sistema y el enlace solo se comparte con el contacto seleccionado.</span>
          </div>
        </aside>
      </form>
    </>
  );
}
