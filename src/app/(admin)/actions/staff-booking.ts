"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { APPOINTMENT_TYPES, BOOKING_CHANNELS, type BookingResult } from "@/lib/booking";
import { createBooking, editAppointment } from "@/lib/booking-service";
import { db } from "@/lib/data";

/** Enlace https de Billet (opcional): vacío = sin enlace. */
const cardUrl = z
  .string()
  .trim()
  .max(500, "El enlace es demasiado largo")
  .refine((v) => !v || /^https:\/\/\S+$/i.test(v), "El enlace debe empezar con https://")
  .optional()
  .transform((v) => v || null);

const staffSchema = z
  .object({
    patientId: z.uuid().optional(),
    fullName: z.string().trim().max(100).optional(),
    email: z.email("Correo inválido").max(150).optional().or(z.literal("")),
    phone: z.string().trim().min(7, "Teléfono inválido").max(20).optional().or(z.literal("")),
    channel: z.enum(BOOKING_CHANNELS),
    appointmentType: z.enum(APPOINTMENT_TYPES),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    amount: z.number().min(0, "Monto inválido").max(1_000_000),
    cardReservationUrl: cardUrl,
    cardFullUrl: cardUrl,
    override: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.patientId) return;
    const need = (k: "fullName" | "email" | "phone", msg: string) => !v[k] && ctx.addIssue({ code: "custom", path: [k], message: msg });
    need("fullName", "Ingresa el nombre");
    need("phone", "Ingresa el teléfono");
    if (v.channel === "EMAIL") need("email", "Ingresa el correo para enviar el enlace");
  });

export type StaffBookingInput = z.input<typeof staffSchema>;

/**
 * Cita creada por la doctora o personal con `appointments:write`: pre-reserva el horario y genera el enlace
 * para que la paciente (existente o nueva) complete sus datos y pague la reserva.
 */
export async function createStaffAppointment(input: StaffBookingInput): Promise<BookingResult> {
  const user = await assertPermission("appointments:write");
  const parsed = staffSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Revisa los datos ingresados.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }
  const v = parsed.data;
  if (v.override && !user.permissions.has("appointments:override")) return { ok: false, error: "No tienes permiso para agendar más de una cita en el mismo horario." };

  let { fullName, email, phone } = { fullName: v.fullName ?? "", email: v.email || null, phone: v.phone ?? "" };
  if (v.patientId) {
    const p = await db().getPatient(v.patientId);
    if (!p) return { ok: false, error: "Paciente no encontrada." };
    ({ fullName, email, phone } = p);
    if (v.channel === "EMAIL" && !email) return { ok: false, error: "Esta paciente no tiene correo registrado. Usa WhatsApp." };
  }

  const res = await createBooking({
    patientId: v.patientId ?? null,
    fullName, email, phone,
    channel: v.channel,
    appointmentType: v.appointmentType,
    date: v.date,
    time: v.time,
    amount: v.amount,
    cardLinks: { reservation: v.cardReservationUrl, full: v.cardFullUrl },
    override: !!v.override,
  });
  if (res.ok) {
    revalidatePath("/dashboard");
    revalidatePath("/history");
    revalidatePath("/patients");
  }
  return res;
}

const editSchema = z.object({
  id: z.uuid(),
  fullName: z.string().trim().min(2, "Ingresa el nombre").max(100),
  phone: z.string().trim().min(7, "Teléfono inválido").max(20),
  email: z.email("Correo inválido").max(150).optional().or(z.literal("")),
  appointmentType: z.enum(APPOINTMENT_TYPES),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  amount: z.number().min(0, "Monto inválido").max(1_000_000),
  mainReason: z.string().trim().max(1000).optional(),
  goals: z.string().trim().max(1000).optional(),
  cardReservationUrl: cardUrl,
  cardFullUrl: cardUrl,
  override: z.boolean().optional(),
});

export type EditAppointmentInput = z.input<typeof editSchema>;

/** Edita una cita (fecha/hora, modalidad, monto, motivo, objetivo y datos de contacto de la paciente). */
export async function updateStaffAppointment(input: EditAppointmentInput): Promise<{ ok: true } | { ok: false; error: string; fieldErrors?: Record<string, string[]> }> {
  const user = await assertPermission("appointments:write");
  await assertPermission("patients:write");
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisa los datos ingresados.", fieldErrors: z.flattenError(parsed.error).fieldErrors };
  const v = parsed.data;

  const res = await editAppointment({
    id: v.id, fullName: v.fullName, phone: v.phone, email: v.email || null, appointmentType: v.appointmentType,
    date: v.date, time: v.time, amount: v.amount, mainReason: v.mainReason || null, goals: v.goals || null,
    cardReservationUrl: v.cardReservationUrl, cardFullUrl: v.cardFullUrl,
    // Sin permiso se conserva el sobreturno que ya tenga la cita (el personal puede editarla sin deshacerlo).
    override: user.permissions.has("appointments:override") ? !!v.override : undefined,
  });
  revalidatePath("/dashboard");
  revalidatePath("/history");
  revalidatePath("/patients", "layout");
  return res;
}
