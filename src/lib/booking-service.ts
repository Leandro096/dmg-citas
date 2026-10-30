import "server-only";
import { getSlots } from "@/lib/availability";
import { DOCTOR, linkMessage, localToUtc, type BookingResult } from "@/lib/booking";
import { db, type AppointmentType, type BookingChannel, type CardLinks, type TokenAppointment } from "@/lib/data";
import { appUrl, sendConfirmationEmail, sendReservationLinkEmail } from "@/lib/email";
import { createCalendarEvent, deleteCalendarEvent, getBusyRanges } from "@/lib/google";
import { whatsappTo } from "@/lib/site";

export const SLOT_TAKEN = "Ese horario ya no está disponible. Elige otro.";

export const reservationLink = (token: string) => `${appUrl()}/cita/${token}`;

/** Estado de la pre-reserva según el enlace: abierta, confirmada o vencida/cancelada. */
export function reservationState(a: TokenAppointment): "OPEN" | "DONE" | "EXPIRED" {
  if (a.status === "CONFIRMED" || a.status === "COMPLETED") return "DONE";
  if (a.status === "CANCELLED") return "EXPIRED";
  return a.expiresAt && new Date(a.expiresAt).getTime() < Date.now() ? "EXPIRED" : "OPEN";
}

const toLocal = (iso: string) => {
  const l = new Date(new Date(iso).getTime() - 4 * 3600_000).toISOString();
  return { date: l.slice(0, 10), time: l.slice(11, 16) };
};

export type BookingParams = {
  patientId: string | null; // paciente existente
  fullName: string;
  email: string | null;
  phone: string;
  channel: BookingChannel;
  appointmentType: AppointmentType;
  date: string;
  time: string;
  amount: number;
  cardLinks: CardLinks;
  override: boolean; // sobreturno (requiere appointments:override, validado en la acción)
};

/**
 * Paso 1 (personal): valida horario, pre-reserva atómica (paciente + cita pendiente que retiene el horario)
 * y envía el enlace por correo (Resend) o devuelve el enlace de WhatsApp con el mensaje listo.
 */
export async function createBooking(p: BookingParams): Promise<BookingResult> {
  const slots = await getSlots(p.date, undefined, p.override);
  const slot = slots.find((s) => s.time === p.time);
  if (!slot?.available) return { ok: false, error: SLOT_TAKEN };
  // Solo es sobreturno si el horario realmente está ocupado.
  const overbook = p.override && !!slot.busy;

  const start = localToUtc(p.date, p.time);
  const end = new Date(start.getTime() + DOCTOR.slotMinutes * 60_000);

  // Revalidación final contra Google justo antes de reservar (un sobreturno ignora lo ocupado a propósito).
  if (!overbook) {
    try {
      const busy = await getBusyRanges(start, end);
      if (busy?.some((b) => b.start < end && b.end > start)) return { ok: false, error: SLOT_TAKEN };
    } catch (e) {
      console.error("[booking] freebusy falló:", e);
    }
  }

  const expiresAt = new Date(Math.min(Date.now() + DOCTOR.holdHours * 3600_000, start.getTime()));
  const out = await db().book({
    patientId: p.patientId, fullName: p.fullName, email: p.email, phone: p.phone, type: p.appointmentType,
    start, end, channel: p.channel, amount: p.amount, expiresAt, override: overbook,
  });

  if (!out.ok) {
    if (out.code === "SLOT_TAKEN") return { ok: false, error: SLOT_TAKEN };
    if (out.code === "PATIENT_NOT_FOUND") return { ok: false, error: "Paciente no encontrado." };
    return { ok: false, error: "No pudimos registrar la cita. Intenta de nuevo." };
  }

  if (p.cardLinks.reservation || p.cardLinks.full) await db().setCardLinks(out.appointmentId, p.cardLinks);

  const link = reservationLink(out.uploadToken);

  if (p.channel === "WHATSAPP") {
    const text = linkMessage({ name: out.patientName, date: p.date, time: p.time, link });
    return { ok: true, appointmentId: out.appointmentId, link, whatsappUrl: whatsappTo(out.patientPhone, text), emailSent: null };
  }

  let emailSent = false;
  try {
    emailSent = !!out.patientEmail && (await sendReservationLinkEmail({
      to: out.patientEmail, name: out.patientName, date: p.date, time: p.time, amount: p.amount, link, holdHours: DOCTOR.holdHours,
    }));
  } catch (e) {
    console.error("[booking] correo falló:", e);
  }
  return { ok: true, appointmentId: out.appointmentId, link, whatsappUrl: null, emailSent };
}

type EventInfo = { id: string; patientName: string; patientEmail: string | null; type: AppointmentType; start: Date; end: Date; mainReason: string | null; goals: string | null };

/** Crea el evento de Google Calendar (best-effort) y guarda su estado de sincronización. Devuelve el enlace de Meet. */
async function syncCalendarEvent(e: EventInfo): Promise<string | undefined> {
  try {
    const ev = await createCalendarEvent({
      appointmentId: e.id,
      summary: `Consulta nutricional: ${e.patientName}`,
      description: `Motivo: ${e.mainReason ?? "—"}\nObjetivo: ${e.goals ?? "—"}`,
      start: e.start,
      end: e.end,
      attendeeEmail: e.patientEmail ?? undefined,
      virtual: e.type === "VIRTUAL",
      location: DOCTOR.address,
    });
    await db().updateSync(e.id, { eventId: ev?.eventId ?? null, meetLink: ev?.meetLink ?? null, status: ev ? "SYNCED" : "SKIPPED" });
    return ev?.meetLink;
  } catch (err) {
    console.error("[booking] Google Calendar falló:", err);
    await db().updateSync(e.id, { eventId: null, meetLink: null, status: "FAILED" });
    return undefined;
  }
}

/** Borra el evento de Google Calendar de la cita (si existe) y limpia su sincronización. */
export async function dropCalendarEvent(appointmentId: string) {
  const eventId = await db().getEventId(appointmentId);
  if (eventId) await deleteCalendarEvent(eventId).catch((e) => console.error("[booking] borrar evento:", e));
  await db().updateSync(appointmentId, { eventId: null, meetLink: null, status: "PENDING" });
}

/**
 * Paso final (paciente): el comprobante de pago confirma la cita. Evento de Google Calendar y correo de
 * confirmación (con la guía de preparación) son best-effort: la cita ya quedó confirmada en la BD.
 */
export async function confirmReservation(appt: TokenAppointment): Promise<boolean> {
  if (!(await db().confirmReservation(appt.id))) return false;

  const { date, time } = toLocal(appt.startTime);
  const meetLink = await syncCalendarEvent({
    id: appt.id, patientName: appt.patientName, patientEmail: appt.patientEmail, type: appt.type,
    start: new Date(appt.startTime), end: new Date(appt.endTime), mainReason: appt.mainReason, goals: appt.goals,
  });

  if (appt.patientEmail) {
    try {
      await sendConfirmationEmail({ to: appt.patientEmail, name: appt.patientName, date, time, type: appt.type, meetLink });
    } catch (e) {
      console.error("[booking] correo de confirmación falló:", e);
    }
  }
  return true;
}

export type EditParams = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  appointmentType: AppointmentType;
  date: string;
  time: string;
  amount: number;
  mainReason: string | null;
  goals: string | null;
  cardReservationUrl: string | null;
  cardFullUrl: string | null;
  override?: boolean; // sobreturno; si se omite se conserva el valor actual de la cita
};

/** Edición por el personal: datos de la paciente, motivo/objetivo, monto, modalidad y reprogramación. */
export async function editAppointment(p: EditParams): Promise<{ ok: true } | { ok: false; error: string }> {
  const cur = (await db().listAppointments({ id: p.id, limit: 1 })).rows[0];
  if (!cur || cur.status === "CANCELLED" || cur.status === "COMPLETED") return { ok: false, error: "Esta cita ya no se puede editar." };

  const oldStart = new Date(cur.startTime);
  const oldEnd = new Date(cur.endTime);
  const start = localToUtc(p.date, p.time);
  const end = new Date(start.getTime() + DOCTOR.slotMinutes * 60_000);
  const moved = start.getTime() !== oldStart.getTime();
  // Sin permiso (override omitido) se conserva el sobreturno solo si no se movió la cita.
  let override = p.override ?? (cur.overbooked && !moved);
  if (override && moved) {
    // Es sobreturno solo si el nuevo horario realmente está ocupado.
    const slot = (await getSlots(p.date, p.id, true)).find((s) => s.time === p.time);
    if (!slot?.available) return { ok: false, error: SLOT_TAKEN };
    override = !!slot.busy;
  }

  // Con sobreturno no se valida el solape; una cita que deja de ser sobreturno sí debe tener el horario libre.
  if (!override && (moved || cur.overbooked)) {
    const slots = await getSlots(p.date, p.id);
    if (!slots.some((s) => s.time === p.time && s.available)) return { ok: false, error: SLOT_TAKEN };
    try {
      // El evento de esta misma cita aparece como ocupado en Google: se ignora el rango que ocupa hoy.
      const busy = await getBusyRanges(start, end);
      const own = (b: { start: Date; end: Date }) => b.start.getTime() === oldStart.getTime() && b.end.getTime() === oldEnd.getTime();
      if (busy?.some((b) => !own(b) && b.start < end && b.end > start)) return { ok: false, error: SLOT_TAKEN };
    } catch (e) {
      console.error("[booking] freebusy falló:", e);
    }
  }

  const pend = cur.status === "PENDING_INFO" || cur.status === "PENDING_PAYMENT";
  const upd = await db().updateAppointment(p.id, {
    start: moved ? start : oldStart, end: moved ? end : oldEnd, type: p.appointmentType, amount: p.amount, mainReason: p.mainReason, goals: p.goals,
    cardReservationUrl: p.cardReservationUrl, cardFullUrl: p.cardFullUrl, overbooked: override,
    expiresAt: moved && pend ? new Date(Math.min(Date.now() + DOCTOR.holdHours * 3600_000, start.getTime())) : undefined,
  });
  if (upd === "SLOT_TAKEN") return { ok: false, error: SLOT_TAKEN };
  if (upd !== "OK") return { ok: false, error: "No se pudo guardar la cita." };

  const pat = await db().updatePatient(cur.patientId, { fullName: p.fullName, phone: p.phone, email: p.email });
  if (pat === "EMAIL_TAKEN") return { ok: false, error: "Ese correo ya pertenece a otra paciente. La cita sí se guardó." };
  if (pat !== "OK") return { ok: false, error: "La cita se guardó, pero no se pudieron actualizar los datos de la paciente." };

  // Cita confirmada: el evento de Google se rehace con los datos nuevos (el invitado recibe la actualización).
  if (cur.status === "CONFIRMED") {
    await dropCalendarEvent(p.id);
    await syncCalendarEvent({
      id: p.id, patientName: p.fullName, patientEmail: p.email, type: p.appointmentType,
      start: moved ? start : oldStart, end: moved ? end : oldEnd, mainReason: p.mainReason, goals: p.goals,
    });
  }
  return { ok: true };
}
