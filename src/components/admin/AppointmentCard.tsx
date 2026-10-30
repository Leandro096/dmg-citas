"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { deleteAppointment, rejectPayment, resendReservationEmail, setAppointmentStatus, setPaymentVerified } from "@/app/(admin)/actions/appointments";
import { CopyButton } from "@/components/ui/CopyButton";
import { Icon } from "@/components/ui/Icon";
import { formatDateLong, formatTime, linkMessage, money, PAYMENT_LABEL, paymentRetryMessage, STATUS_LABEL } from "@/lib/booking";
import { whatsappTo } from "@/lib/site";

export type AppointmentView = {
  id: string;
  date: string;
  time: string;
  status: "PENDING_INFO" | "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | "COMPLETED";
  type: "PRESENCIAL" | "VIRTUAL";
  mainReason: string | null;
  goals: string | null;
  meetLink: string | null;
  syncStatus: string;
  link: string;
  channel: "WHATSAPP" | "EMAIL";
  paymentStatus: "NONE" | "SUBMITTED" | "VERIFIED" | "REJECTED";
  paymentNote: string | null;
  cardReservationUrl: string | null;
  cardFullUrl: string | null;
  overbooked: boolean;
  amount: number;
  expiresAt: string | null;
  patient: { name: string; email: string | null; phone: string; birthDate: string | null; age: number | null; conditions: string | null };
  docs: { id: string; name: string; kind: "LAB" | "PAYMENT_RECEIPT"; url: string | null }[];
};

const btn = "btn btn-secondary btn-sm";
const btnDanger = "btn btn-ghost btn-sm hover:!text-danger";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

function PaymentChip({ a }: { a: AppointmentView }) {
  if (a.status === "CANCELLED") return null;
  if (a.paymentStatus === "VERIFIED") return <span className="badge badge-ok">Pagada</span>;
  if (a.paymentStatus === "SUBMITTED") return <span className="badge badge-action">Verificar pago</span>;
  if (a.paymentStatus === "REJECTED") return <span className="badge badge-danger">Comprobante rechazado</span>;
  if (a.status === "PENDING_INFO" || a.status === "PENDING_PAYMENT") return <span className="badge badge-action">Pago pendiente</span>;
  return null;
}

export function AppointmentCard({ a, canWrite, canDelete, hideTime = false }: { a: AppointmentView; canWrite: boolean; canDelete: boolean; hideTime?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const isPending = a.status === "PENDING_INFO" || a.status === "PENDING_PAYMENT";
  const labs = a.docs.filter((d) => d.kind === "LAB");
  const receipts = a.docs.filter((d) => d.kind === "PAYMENT_RECEIPT");
  const lastReceipt = receipts.at(-1);
  const paid = a.paymentStatus === "VERIFIED";

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, confirmMsg?: string) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setError(null);
    setNotice(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Error");
    });
  };

  const boxTone = paid ? "border-teal/30 bg-teal-soft" : a.paymentStatus === "REJECTED" ? "border-danger/30 bg-danger-soft" : "border-warning/30 bg-amber-soft";
  const boxText = paid ? "text-teal" : a.paymentStatus === "REJECTED" ? "text-danger" : "text-warning";

  return (
    <article className="rounded-2xl border border-line bg-surface shadow-panel">
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold ${paid ? "bg-teal-soft text-teal" : "bg-brand-soft text-brand-dark"}`} aria-hidden="true">{initials(a.patient.name)}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <h2 className="font-sans text-base font-semibold text-ink">{a.patient.name}</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`badge badge-plain badge-info ${hideTime ? "sm:hidden" : ""}`}>{formatTime(a.time)}</span>
                <span className="badge badge-plain badge-neutral">{a.type === "VIRTUAL" ? "Virtual" : "Presencial"}</span>
                <span className={`badge ${a.status === "CONFIRMED" || a.status === "COMPLETED" ? "badge-ok" : a.status === "CANCELLED" ? "badge-neutral" : "badge-action"}`}>{STATUS_LABEL[a.status]}</span>
                <PaymentChip a={a} />
                {a.overbooked && a.status !== "CANCELLED" && <span className="badge badge-info">Sobreturno</span>}
                {labs.length > 0 && <span className="badge badge-plain badge-neutral"><Icon icon="lucide:paperclip" />{labs.length}</span>}
                {a.syncStatus === "FAILED" && <span className="badge badge-danger">Sin sincronizar con Google</span>}
              </div>
            </div>
            <p className="mt-1 text-xs text-muted">{formatDateLong(a.date)}{a.mainReason ? ` · ${a.mainReason}` : ""}</p>
          </div>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? "Ocultar detalles" : "Mostrar detalles"}
            className="btn btn-ghost !min-h-9 !px-2">
            <Icon icon={open ? "lucide:chevron-up" : "lucide:chevron-down"} className="h-4 w-4" />
          </button>
        </div>

        {open && (
          <div className="mt-4 border-t border-line pt-4">
            <div className="grid gap-5 text-sm sm:grid-cols-2">
              <div className="space-y-3">
                <Item k="Contacto" v={`${a.patient.email ?? "Sin correo"}\n${a.patient.phone}`} />
                <Item k="Nacimiento" v={a.patient.birthDate ? `${a.patient.birthDate}${a.patient.age !== null ? ` (${a.patient.age} años)` : ""}` : "—"} />
                <Item k="Condiciones" v={a.patient.conditions ?? "—"} />
              </div>
              <div className="space-y-3">
                <Item k="Motivo de consulta" v={a.mainReason ?? (isPending ? "Pendiente: lo completa la paciente" : "—")} />
                <Item k="Objetivo" v={a.goals ?? "—"} />
                {a.meetLink && (
                  <div>
                    <div className="text-xs text-muted">Enlace de consulta</div>
                    <a className="mt-1 inline-flex items-center gap-1 text-wine hover:underline" href={a.meetLink} target="_blank" rel="noreferrer">Google Meet <Icon icon="lucide:external-link" className="h-3 w-3" /></a>
                  </div>
                )}
                <div>
                  <div className="text-xs text-muted">Estudios y analíticas</div>
                  <div className="mt-1">{labs.length ? <DocList docs={labs} /> : <span className="text-muted">Aún no ha subido archivos.</span>}</div>
                </div>
              </div>
            </div>

            <div className={`mt-5 flex flex-col justify-between gap-3 rounded-xl border p-3 sm:flex-row sm:items-center ${boxTone}`}>
              <div>
                <div className="text-sm font-semibold">Reserva · {money(a.amount)}</div>
                <div className={`mt-0.5 text-xs ${boxText}`}>{PAYMENT_LABEL[a.paymentStatus]}{a.paymentStatus === "REJECTED" && a.paymentNote ? ` · ${a.paymentNote}` : ""}</div>
                {receipts.length > 1 && <div className="mt-1 text-[11px] text-muted">{receipts.length} comprobantes enviados</div>}
              </div>
              <div className="flex flex-wrap gap-2">
                {lastReceipt?.url && (
                  <a href={lastReceipt.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Ver comprobante</a>
                )}
                {canWrite && a.paymentStatus === "SUBMITTED" && (
                  <>
                    <button className="btn btn-ok btn-sm" disabled={pending} onClick={() => run(() => setPaymentVerified(a.id, true))}>
                      Marcar pagado
                    </button>
                    <button className="btn btn-danger btn-sm" disabled={pending}
                      onClick={() => {
                        const note = window.prompt("Rechazar comprobante. Motivo para la paciente (opcional, ej. «el monto no coincide»):");
                        if (note !== null) run(() => rejectPayment(a.id, note));
                      }}>
                      Rechazar
                    </button>
                  </>
                )}
                {canWrite && paid && (
                  <button className={btn} disabled={pending} onClick={() => run(() => setPaymentVerified(a.id, false))}>Desmarcar verificación</button>
                )}
              </div>
            </div>

            {isPending && (
              <div className="mt-4 rounded-xl border border-line bg-cream p-3">
                <div className="text-sm font-semibold">Enlace para la paciente</div>
                {a.expiresAt && <p className="mt-1 text-xs text-muted">Horario apartado hasta {new Date(a.expiresAt).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "medium", timeStyle: "short" })}.</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <a className={btn} target="_blank" rel="noreferrer"
                    href={whatsappTo(a.patient.phone, a.paymentStatus === "REJECTED"
                      ? paymentRetryMessage({ name: a.patient.name, note: a.paymentNote, link: a.link })
                      : linkMessage({ name: a.patient.name, date: a.date, time: a.time, link: a.link }))}>
                    <Icon icon="logos:whatsapp-icon" /> Enviar por WhatsApp
                  </a>
                  {a.patient.email && canWrite && (
                    <button className={btn} disabled={pending} onClick={() => start(async () => {
                      setError(null); setNotice(null);
                      const r = await resendReservationEmail(a.id);
                      if (r.ok) setNotice("Correo enviado."); else setError(r.error);
                    })}>
                      <Icon icon="lucide:mail" className="mr-1 inline" />Enviar por correo
                    </button>
                  )}
                  <CopyButton value={a.link} label="Copiar enlace" />
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {canWrite && (isPending || a.status === "CONFIRMED") && (
                <Link href={`/dashboard/${a.id}/edit`} className={btn}>Editar / reprogramar</Link>
              )}
              {canWrite && a.status === "CONFIRMED" && (
                <button className={btn} disabled={pending} onClick={() => run(() => setAppointmentStatus(a.id, "COMPLETED"))}>Completar</button>
              )}
              {canWrite && (a.status === "COMPLETED" || a.status === "CANCELLED") && (
                <button className={btn} disabled={pending} onClick={() => run(() => setAppointmentStatus(a.id, "CONFIRMED"))}>Reabrir</button>
              )}
              {canDelete && a.status !== "CANCELLED" && (
                <button className={btnDanger} disabled={pending}
                  onClick={() => run(() => setAppointmentStatus(a.id, "CANCELLED"), "¿Cancelar esta cita? Se eliminará el evento de Google Calendar.")}>
                  Cancelar
                </button>
              )}
              {canDelete && (
                <button className={btnDanger} disabled={pending} onClick={() => run(() => deleteAppointment(a.id), "¿Eliminar esta cita del listado?")}>
                  <Icon icon="lucide:trash-2" className="mr-1 inline" />Eliminar
                </button>
              )}
              {error && <span role="alert" className="text-xs text-danger">{error}</span>}
              {notice && <span role="status" className="text-xs text-success">{notice}</span>}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-xs text-muted">{k}</div>
      <div className="mt-1 whitespace-pre-line">{v}</div>
    </div>
  );
}

function DocList({ docs }: { docs: AppointmentView["docs"] }) {
  return (
    <ul className="space-y-1">
      {docs.map((d) => (
        <li key={d.id} className="flex items-center gap-1.5">
          <Icon icon="lucide:file-text" className="text-wine" />
          {d.url ? <a href={d.url} target="_blank" rel="noreferrer" className="text-wine underline">{d.name}</a> : d.name}
        </li>
      ))}
    </ul>
  );
}
