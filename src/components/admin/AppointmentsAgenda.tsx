"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AppointmentCard, type AppointmentView } from "@/components/admin/AppointmentCard";
import { Calendar } from "@/components/booking/Calendar";
import { PaymentReviewQueue } from "@/components/admin/PaymentReviewQueue";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { Ring, type RingTone } from "@/components/ui/Ring";
import { formatDateLong, formatTime, money } from "@/lib/booking";

type Filter = "all" | "today" | "pending" | "virtual";
type Tab = "citas" | "pagos" | "cerrar";

const PAGE = 10;

const needsPayment = (a: AppointmentView) => a.status === "PENDING_INFO" || a.status === "PENDING_PAYMENT" || a.paymentStatus === "SUBMITTED";
const minutesOf = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Stat({ label, value, tone = "text-ink", onClick }: { label: string; value: string | number; tone?: string; onClick?: () => void }) {
  const body = (
    <>
      <span className={`block font-display text-xl font-semibold leading-none sm:text-2xl ${tone}`}>{value}</span>
      <span className="mt-1 block text-xs text-muted">{label}</span>
    </>
  );
  return onClick
    ? <button type="button" onClick={onClick} className="rounded-lg text-left transition-colors hover:text-wine">{body}</button>
    : <div>{body}</div>;
}

/** Agenda: resumen del día con anillo, búsqueda, filtros, línea de tiempo por día y calendario. */
export function AppointmentsAgenda({ rows, toClose, today, nowMinutes, canWrite, canDelete }: { rows: AppointmentView[]; toClose: AppointmentView[]; today: string; nowMinutes: number; canWrite: boolean; canDelete: boolean }) {
  const [tab, setTab] = useState<Tab>("citas");
  const [page, setPage] = useState(1);
  const [closePage, setClosePage] = useState(1);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 });
  const panel = useRef<HTMLElement>(null);

  const dayMs = (d: string, add = 0) => new Date(new Date(`${d}T12:00:00Z`).getTime() + add * 86400_000).toISOString().slice(0, 10);
  const weekEnd = useMemo(() => dayMs(today, 7), [today]);
  const tomorrow = useMemo(() => dayMs(today, 1), [today]);
  const marked = useMemo(() => new Set(rows.map((r) => r.date)), [rows]);

  const todayRows = useMemo(() => rows.filter((r) => r.date === today).sort((a, b) => a.time.localeCompare(b.time)), [rows, today]);
  const segments: RingTone[] = todayRows.map((r) => needsPayment(r) ? "action" : minutesOf(r.time) < nowMinutes ? "done" : "pending");
  const next = rows.find((r) => r.date > today || (r.date === today && minutesOf(r.time) >= nowMinutes));

  const review = useMemo(() => rows.filter((r) => r.paymentStatus === "SUBMITTED"), [rows]);

  const kpi = useMemo(() => ({
    pending: rows.filter(needsPayment).length,
    virtual: rows.filter((r) => r.type === "VIRTUAL" && r.date >= today && r.date <= weekEnd).length,
    reserved: rows.filter((r) => r.paymentStatus === "SUBMITTED" || r.paymentStatus === "VERIFIED").reduce((s, r) => s + r.amount, 0),
  }), [rows, today, weekEnd]);

  const counts: Record<Filter, number> = {
    all: rows.length,
    today: todayRows.length,
    pending: kpi.pending,
    virtual: rows.filter((r) => r.type === "VIRTUAL").length,
  };

  const needle = q.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (needle && !`${r.patient.name} ${r.patient.email ?? ""} ${r.patient.phone}`.toLowerCase().includes(needle)) return false;
    if (day && r.date !== day) return false;
    if (filter === "today") return r.date === today;
    if (filter === "pending") return needsPayment(r);
    if (filter === "virtual") return r.type === "VIRTUAL";
    return true;
  });

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * PAGE, cur * PAGE);
  const groups = useMemo(() => {
    const map = new Map<string, AppointmentView[]>();
    for (const r of slice) map.set(r.date, [...(map.get(r.date) ?? []), r]);
    return [...map.entries()];
  }, [slice]);

  const closePages = Math.max(1, Math.ceil(toClose.length / PAGE));
  const closeCur = Math.min(closePage, closePages);

  const dayLabel = (d: string) => d === today ? "Hoy" : d === tomorrow ? "Mañana" : formatDateLong(d).replace(/ de \d{4}$/, "");

  const summaryDay = day ?? today;
  const summary = rows.filter((r) => r.date === summaryDay);

  const filters: [Filter, string][] = [["all", "Todas"], ["today", "Hoy"], ["pending", "Pago pendiente"], ["virtual", "Virtual"]];
  const ringLabel = `Hoy: ${plural(todayRows.length, "cita", "citas")}. ${segments.filter((s) => s === "done").length} pasadas, ${segments.filter((s) => s === "pending").length} por atender, ${segments.filter((s) => s === "action").length} por revisar.`;

  return (
    <>
      <section className="mb-6 flex flex-col gap-6 rounded-3xl border border-line bg-surface p-5 shadow-panel sm:flex-row sm:items-center sm:p-6" aria-label="Resumen del día">
        <div className="flex items-center gap-5">
          <Ring segments={segments} size={112} label={ringLabel}>
            <span>
              <span className="block font-display text-3xl font-semibold leading-none">{todayRows.length}</span>
              <span className="mt-1 block text-[11px] text-muted">{todayRows.length === 1 ? "cita hoy" : "citas hoy"}</span>
            </span>
          </Ring>
          <div className="min-w-0 sm:hidden">
            <NextAppointment next={next} today={today} dayLabel={dayLabel} />
          </div>
        </div>

        <div className="hidden min-w-0 flex-1 sm:block">
          <NextAppointment next={next} today={today} dayLabel={dayLabel} />
          {segments.length > 0 && (
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <Legend color="bg-teal" label="Pasadas" /><Legend color="bg-brand" label="Por atender" /><Legend color="bg-warning" label="Por revisar" />
            </p>
          )}
        </div>

        <dl className="grid grid-cols-3 gap-3 border-t border-line pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
          <Stat label="Pagos por revisar" value={review.length} tone={review.length ? "text-warning" : "text-ink"} onClick={() => setTab("pagos")} />
          <Stat label="Virtuales, 7 días" value={kpi.virtual} />
          <Stat label="Reservado" value={money(kpi.reserved)} />
        </dl>
      </section>

      <div role="tablist" aria-label="Vistas de la agenda" className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
        {([["citas", "Citas", rows.length, false], ["pagos", "Pagos por revisar", review.length, true], ...(toClose.length ? [["cerrar", "Por cerrar", toClose.length, true]] : [])] as [Tab, string, number, boolean][]).map(([k, label, n, alert]) => (
          <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} onClick={() => setTab(k)}
            className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${tab === k ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-wine"}`}>
            {label}
            <span className={`badge badge-plain ${alert && n > 0 ? "badge-action" : "badge-neutral"}`}>{n}</span>
          </button>
        ))}
      </div>

      {tab === "citas" && (
        <div role="tabpanel" id="panel-citas" aria-labelledby="tab-citas">
        <section className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center" aria-label="Buscar y filtrar">
          <div className="relative flex-1">
            <Icon icon="lucide:search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Buscar paciente" placeholder="Buscar paciente por nombre, correo o teléfono" className="field pl-10" />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 lg:pb-0" role="group" aria-label="Filtros">
            {filters.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => { setFilter(k); setPage(1); }}
                className={`btn btn-sm whitespace-nowrap ${filter === k ? "bg-brand-soft text-brand-dark" : "btn-secondary"}`}>
                {label} <span className="opacity-60">{counts[k]}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => panel.current?.scrollIntoView({ behavior: "smooth", block: "center" })} className="btn btn-secondary btn-sm lg:hidden">
            <Icon icon="lucide:calendar" className="h-4 w-4" /> Calendario
          </button>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[1fr_310px]">
          <section aria-label="Citas">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="font-display text-lg font-semibold">{day ? dayLabel(day) : "Próximas citas"}</h2>
              {day
                ? <button type="button" onClick={() => { setDay(null); setPage(1); }} className="text-sm font-medium text-brand-dark hover:underline">Quitar filtro de día</button>
                : <Link href="/history" className="text-sm font-medium text-brand-dark hover:underline">Ver historial completo</Link>}
            </div>

            <div className="space-y-7">
              {groups.map(([date, items]) => (
                <div key={date}>
                  <h3 className="mb-2 flex items-baseline gap-2 px-1">
                    <span className={`text-sm font-semibold ${date === today ? "text-brand-dark" : "text-ink"}`}>{dayLabel(date)}</span>
                    <span className="text-xs text-muted">{plural(items.length, "cita", "citas")}</span>
                  </h3>
                  <ul className="space-y-3">
                    {items.map((a) => (
                      <li key={a.id} className="sm:grid sm:grid-cols-[4.75rem_1fr] sm:gap-3">
                        <div className="hidden pt-[1.35rem] text-right text-sm font-semibold tabular-nums text-wine sm:block">{formatTime(a.time)}</div>
                        <AppointmentCard a={a} canWrite={canWrite} canDelete={canDelete} hideTime />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {!shown.length && (
              <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-brand-soft text-brand-dark"><Icon icon="lucide:calendar-days" className="h-5 w-5" /></div>
                <h3 className="mt-3 font-sans font-semibold">{rows.length ? "No hay citas con este filtro" : "No hay citas próximas"}</h3>
                <p className="mt-1 text-sm text-muted">{rows.length ? "Cambia el filtro o busca otro nombre." : "Agenda la primera cita para que aparezca aquí."}</p>
                {!rows.length && canWrite && <Link href="/dashboard/new" className="btn btn-primary mt-4">Nueva cita</Link>}
              </div>
            )}
            <Pagination page={cur} pages={pages} total={shown.length} size={PAGE} onPage={setPage} />
          </section>

          <aside ref={panel} aria-label="Calendario" className="rounded-2xl border border-line bg-surface p-4 shadow-panel lg:sticky lg:top-24">
            <Calendar title="Agenda" month={month} onMonthChange={setMonth} selected={day} onSelect={(d) => { setDay((prev) => (prev === d ? null : d)); setPage(1); }} today={today} anyDay marked={marked} compact />
            <div className="mt-5 border-t border-line pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">Resumen del día</span>
                <span className="text-xs text-muted">{summaryDay === today ? "Hoy" : summaryDay.slice(8) + "/" + summaryDay.slice(5, 7)}</span>
              </div>
              <ul className="space-y-2">
                {summary.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 text-sm">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${r.paymentStatus === "VERIFIED" ? "bg-teal" : needsPayment(r) ? "bg-warning" : "bg-brand"}`} aria-hidden="true" />
                    <span className="tabular-nums text-muted">{formatTime(r.time)}</span>
                    <span className="truncate font-medium">{r.patient.name}</span>
                  </li>
                ))}
                {!summary.length && <li className="text-sm text-muted">Sin citas este día.</li>}
              </ul>
            </div>
          </aside>
        </div>
        </div>
      )}

      {tab === "pagos" && (
        <div role="tabpanel" id="panel-pagos" aria-labelledby="tab-pagos">
          <PaymentReviewQueue rows={review} canWrite={canWrite} />
        </div>
      )}

      {tab === "cerrar" && (
        <div role="tabpanel" id="panel-cerrar" aria-labelledby="tab-cerrar" className="space-y-3">
          <p className="text-sm text-muted">Citas que ya pasaron y siguen confirmadas. Márcalas como completadas o cancélalas.</p>
          {[...toClose].reverse().slice((closeCur - 1) * PAGE, closeCur * PAGE).map((a) => <AppointmentCard key={a.id} a={a} canWrite={canWrite} canDelete={canDelete} />)}
          <Pagination page={closeCur} pages={closePages} total={toClose.length} size={PAGE} onPage={setClosePage} />
        </div>
      )}
    </>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${color}`} aria-hidden="true" />{label}</span>;
}

function NextAppointment({ next, today, dayLabel }: { next?: AppointmentView; today: string; dayLabel: (d: string) => string }) {
  if (!next) return <p className="text-sm text-muted">No hay citas próximas.</p>;
  return (
    <div>
      <p className="text-sm text-muted">{next.date === today ? "Siguiente cita" : `Siguiente cita, ${dayLabel(next.date).toLowerCase()}`}</p>
      <p className="mt-1 font-display text-xl font-semibold leading-tight sm:text-2xl">{formatTime(next.time)} · {next.patient.name}</p>
      <p className="mt-1 text-sm text-muted">{next.type === "VIRTUAL" ? "Virtual" : "Presencial"}{next.mainReason ? ` · ${next.mainReason}` : ""}</p>
    </div>
  );
}
