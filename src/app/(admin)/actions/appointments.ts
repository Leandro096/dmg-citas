"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth";
import { DOCTOR } from "@/lib/booking";
import { dropCalendarEvent, reservationLink } from "@/lib/booking-service";
import { db, type AppointmentStatus } from "@/lib/data";
import { sendReservationLinkEmail } from "@/lib/email";
import { deleteCalendarEvent } from "@/lib/google";

type Result = { ok: true } | { ok: false; error: string };
const STATUSES: AppointmentStatus[] = ["CONFIRMED", "CANCELLED", "COMPLETED"]; // los estados PENDING_* los gestiona el flujo de la paciente

async function dropEvent(appointmentId: string) {
  const eventId = await db().getEventId(appointmentId);
  if (eventId) await deleteCalendarEvent(eventId).catch((e) => console.error("[admin] borrar evento:", e));
}

export async function setAppointmentStatus(id: string, status: AppointmentStatus): Promise<Result> {
  if (!STATUSES.includes(status)) return { ok: false, error: "Estado inválido." };
  // Cancelar requiere appointments:delete (solo DOCTOR); el resto, appointments:write.
  await assertPermission(status === "CANCELLED" ? "appointments:delete" : "appointments:write");

  if (!(await db().setStatus(id, status))) return { ok: false, error: "No se pudo actualizar la cita." };
  if (status === "CANCELLED") await dropEvent(id);
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/patients", "layout");
  return { ok: true };
}

/** El comprobante no sirve: la cita vuelve a "esperando pago" y la paciente sube uno correcto con el mismo enlace. */
export async function rejectPayment(id: string, note: string): Promise<Result> {
  await assertPermission("appointments:write");
  const cur = (await db().listAppointments({ id, limit: 1 })).rows[0];
  if (!cur) return { ok: false, error: "Cita no encontrada." };
  const expiresAt = new Date(Math.min(Date.now() + DOCTOR.holdHours * 3600_000, new Date(cur.startTime).getTime()));
  if (!(await db().rejectPayment(id, note.trim().slice(0, 300) || null, expiresAt))) {
    return { ok: false, error: "Solo se puede rechazar un comprobante pendiente de verificar." };
  }
  await dropCalendarEvent(id).catch((e) => console.error("[admin] borrar evento:", e));
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/patients", "layout");
  return { ok: true };
}

/** La doctora/personal verifica (o desmarca) el comprobante de pago de la reserva. */
export async function setPaymentVerified(id: string, verified: boolean): Promise<Result> {
  await assertPermission("appointments:write");
  if (!(await db().setPaymentStatus(id, verified ? "VERIFIED" : "SUBMITTED"))) return { ok: false, error: "No se pudo actualizar el pago." };
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/patients", "layout");
  return { ok: true };
}

/** Reenvía por correo el enlace de una pre-reserva abierta. */
export async function resendReservationEmail(id: string): Promise<Result> {
  await assertPermission("appointments:write");
  const { rows } = await db().listAppointments({ id, limit: 1 });
  const a = rows[0];
  if (!a || (a.status !== "PENDING_INFO" && a.status !== "PENDING_PAYMENT")) return { ok: false, error: "La cita ya no está pendiente." };
  if (!a.patient.email) return { ok: false, error: "La paciente no tiene correo registrado." };

  const local = new Date(new Date(a.startTime).getTime() - 4 * 3600_000).toISOString();
  try {
    const sent = await sendReservationLinkEmail({
      to: a.patient.email, name: a.patient.fullName, date: local.slice(0, 10), time: local.slice(11, 16),
      amount: a.reservationAmount, link: reservationLink(a.uploadToken), holdHours: DOCTOR.holdHours,
      retryNote: a.paymentStatus === "REJECTED" ? (a.paymentNote ?? "") : undefined,
    });
    return sent ? { ok: true } : { ok: false, error: "No se pudo enviar el correo (revisa RESEND_API_KEY)." };
  } catch (e) {
    console.error("[admin] reenviar correo:", e);
    return { ok: false, error: "No se pudo enviar el correo." };
  }
}

export async function deleteAppointment(id: string): Promise<Result> {
  await assertPermission("appointments:delete");
  if (!(await db().softDeleteAppointment(id))) return { ok: false, error: "No se pudo eliminar la cita." };
  await dropEvent(id);
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/patients", "layout");
  return { ok: true };
}

export async function deletePatient(id: string): Promise<Result> {
  await assertPermission("appointments:delete");
  if (!(await db().softDeletePatient(id))) return { ok: false, error: "No se pudo eliminar el paciente." };
  revalidatePath("/patients", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/history");
  return { ok: true };
}
