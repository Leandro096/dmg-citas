export const DOCTOR = {
  name: "Dra. Mirian Galán",
  title: "Nutricionista & Nutrióloga Clínica",
  bio: "Especialista en composición corporal, nutrición clínica, tratamientos estéticos integrales y educación nutricional.",
  fee: 4000,
  currency: "RD$",
  city: "Santo Domingo, República Dominicana",
  address: "Consultorio Nutricional, Santo Domingo",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Santo+Domingo",
  timezone: "America/Santo_Domingo",
  utcOffset: "-04:00", // RD no usa horario de verano
  slotMinutes: 60,
  reservationFee: 1000, // monto por defecto de la reserva (editable al crear cada cita)
  holdHours: 24, // tiempo para que la paciente complete datos y pague antes de liberar el horario
  minNoticeMinutes: 60,
  maxDaysAhead: 90,
  defaultWorkingDays: [1, 2, 3, 4, 5],
} as const;

export const APPOINTMENT_TYPES = ["PRESENCIAL", "VIRTUAL"] as const;
export type AppointmentType = (typeof APPOINTMENT_TYPES)[number];

export const PATIENT_TYPES = ["NEW", "EXISTING"] as const;
export type PatientType = (typeof PATIENT_TYPES)[number];

export const BOOKING_CHANNELS = ["WHATSAPP", "EMAIL"] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];

/** Estados que retienen el horario mientras la paciente completa datos y paga la reserva. */
export const PENDING_STATUSES = ["PENDING_INFO", "PENDING_PAYMENT"] as const;

export const STATUS_LABEL = {
  PENDING_INFO: "Esperando datos",
  PENDING_PAYMENT: "Esperando pago",
  CONFIRMED: "Confirmada",
  COMPLETED: "Completada",
  CANCELLED: "Cancelada",
} as const;

export const PAYMENT_LABEL = { NONE: "Sin pago", SUBMITTED: "Comprobante por verificar", VERIFIED: "Pago verificado", REJECTED: "Comprobante rechazado" } as const;

export const money = (n: number, currency: "DOP" | "USD" = "DOP") =>
  `${currency === "USD" ? "US$" : DOCTOR.currency}${n.toLocaleString("es-DO", { maximumFractionDigits: 2 })}`;

/** Mensaje (WhatsApp / correo) con el enlace para completar la cita y pagar la reserva. */
export function linkMessage(p: { name: string; date: string; time: string; link: string }) {
  return `Hola ${p.name.split(" ")[0]}, soy del consultorio de la ${DOCTOR.name}. Reservamos tu cita para el ${formatDateLong(p.date)} a las ${formatTime(p.time)}. ` +
    `Para confirmarla, completa tus datos (motivo, objetivo y analíticas recientes si tienes) y realiza el pago de la reserva aquí: ${p.link}`;
}

/** Mensaje cuando el comprobante no pudo verificarse y la paciente debe subir uno correcto. */
export function paymentRetryMessage(p: { name: string; note: string | null; link: string }) {
  return `Hola ${p.name.split(" ")[0]}, no pudimos verificar tu comprobante de pago de la reserva${p.note ? ` (${p.note})` : ""}. ` +
    `Por favor sube el comprobante correcto en el mismo enlace: ${p.link}`;
}

export type Slot = { time: string; available: boolean; busy?: boolean }; // busy: ya hay una cita u ocupación en ese horario

export type BookingResult =
  | { ok: true; appointmentId: string; link: string; whatsappUrl: string | null; emailSent: boolean | null }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export function formatTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function formatDateLong(date: string) {
  const d = new Date(`${date}T12:00:00${DOCTOR.utcOffset}`);
  const s = new Intl.DateTimeFormat("es-DO", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: DOCTOR.timezone }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Convierte fecha + hora locales del consultorio a un instante UTC. */
export function localToUtc(date: string, time: string) {
  return new Date(`${date}T${time}:00${DOCTOR.utcOffset}`);
}

/** Fecha (YYYY-MM-DD) y minutos del día en hora local del consultorio. */
export function localNow(now = Date.now()) {
  const d = new Date(now - 4 * 3600_000);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
