"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { confirmReservation, reservationState } from "@/lib/booking-service";
import { db, type TokenAppointment } from "@/lib/data";
import { readUpload, realFiles } from "@/lib/uploads";

const MAX_LABS_PER_APPOINTMENT = 10;
const MAX_LABS_PER_SEND = 3;
const MAX_RECEIPTS = 6;

export type StepResult = { ok: true } | { ok: false; error: string };

/** El token de la cita (enviado por WhatsApp o correo) es la credencial: sin login para la paciente. */
async function openAppointment(token: string): Promise<{ appt: TokenAppointment } | { error: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return { error: "Enlace inválido." };
  const appt = await db().getAppointmentByToken(token);
  if (!appt) return { error: "Enlace inválido o cita no encontrada." };
  const state = reservationState(appt);
  if (state === "EXPIRED") return { error: "Este enlace venció. Pide a la clínica que genere uno nuevo." };
  if (state === "DONE") return { error: "Esta cita ya está confirmada." };
  return { appt };
}

const detailsSchema = z.object({
  mainReason: z.string().trim().min(3, "Cuéntanos el motivo de tu consulta.").max(1000),
  goals: z.string().trim().max(1000),
});

/** Paso 1: motivo, objetivo y analíticas recientes (opcionales). */
export async function submitDetails(token: string, formData: FormData): Promise<StepResult> {
  const opened = await openAppointment(token);
  if ("error" in opened) return { ok: false, error: opened.error };
  const { appt } = opened;

  const parsed = detailsSchema.safeParse({ mainReason: formData.get("mainReason") ?? "", goals: formData.get("goals") ?? "" });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos." };

  const files = realFiles(formData, "files");
  if (files.length > MAX_LABS_PER_SEND) return { ok: false, error: `Sube máximo ${MAX_LABS_PER_SEND} archivos por envío.` };
  if ((await db().countDocuments(appt.id, "LAB")) + files.length > MAX_LABS_PER_APPOINTMENT) {
    return { ok: false, error: `Máximo ${MAX_LABS_PER_APPOINTMENT} archivos por cita.` };
  }

  // Validar todos los archivos antes de guardar nada.
  const checked = [];
  for (const f of files) {
    const r = await readUpload(f);
    if (!r.ok) return r;
    checked.push(r.file);
  }

  if (!(await db().saveDetails(appt.id, { mainReason: parsed.data.mainReason, goals: parsed.data.goals || null }))) {
    return { ok: false, error: "No pudimos guardar tus datos. Intenta de nuevo." };
  }
  for (const file of checked) {
    if (!(await db().addDocument({ id: appt.id, patientId: appt.patientId }, file, "LAB"))) {
      return { ok: false, error: "Tus datos se guardaron, pero no pudimos subir un archivo. Puedes continuar y llevarlo impreso." };
    }
  }
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Paso 2: el comprobante de la transferencia confirma la cita. */
export async function submitPayment(token: string, formData: FormData): Promise<StepResult> {
  const opened = await openAppointment(token);
  if ("error" in opened) return { ok: false, error: opened.error };
  const { appt } = opened;
  if (appt.status !== "PENDING_PAYMENT") return { ok: false, error: "Primero completa tus datos." };

  if ((await db().countDocuments(appt.id, "PAYMENT_RECEIPT")) >= MAX_RECEIPTS) return { ok: false, error: "Alcanzaste el máximo de comprobantes. Escríbenos por WhatsApp." };

  const files = realFiles(formData, "receipt");
  if (files.length !== 1) return { ok: false, error: "Sube la captura o PDF del comprobante de pago." };
  const r = await readUpload(files[0]);
  if (!r.ok) return r;

  if (!(await db().addDocument({ id: appt.id, patientId: appt.patientId }, r.file, "PAYMENT_RECEIPT"))) {
    return { ok: false, error: "No pudimos guardar el comprobante. Intenta de nuevo." };
  }
  if (!(await confirmReservation(appt))) return { ok: false, error: "No pudimos confirmar la cita. Intenta de nuevo." };

  revalidatePath("/dashboard");
  revalidatePath("/history");
  return { ok: true };
}
