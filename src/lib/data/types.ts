// Contrato de acceso a datos. Dos implementaciones: Supabase (lib/data/supabase.ts) y datos de ejemplo (_mock/db.ts).

export type Role = "DOCTOR" | "ASSISTANT";

export type PermissionCode =
  | "appointments:read"
  | "appointments:write"
  | "appointments:delete"
  | "appointments:override"
  | "patients:read"
  | "patients:write"
  | "settings:manage";

export type UserRecord = { id: string; email: string; fullName: string; role: Role; permissions: PermissionCode[] };

export type WorkingBlock = { day: number; start: string; end: string };

export type AppointmentStatus = "PENDING_INFO" | "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | "COMPLETED";
export type PaymentStatus = "NONE" | "SUBMITTED" | "VERIFIED" | "REJECTED";
export type BookingChannel = "WHATSAPP" | "EMAIL";
export type DocumentKind = "LAB" | "PAYMENT_RECEIPT";
export type AppointmentType = "PRESENCIAL" | "VIRTUAL";
export type SyncStatus = "PENDING" | "SYNCED" | "FAILED" | "SKIPPED";

export type PatientRecord = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  birthDate: string | null;
  identificationId: string | null;
  healthConditions: string | null;
  notes: string | null;
  createdAt: string;
};

export type DocumentRecord = { id: string; name: string; mime: string; size: number; ref: string; kind: DocumentKind };

export type AccountType = "AHORROS" | "CORRIENTE";
export type Currency = "DOP" | "USD";
export type BankAccount = {
  id: string;
  bankName: string;
  holderName: string;
  idNumber: string; // cédula o RNC del titular
  accountNumber: string;
  accountType: AccountType;
  currency: Currency;
  notes: string | null;
  active: boolean;
};
export type BankAccountInput = Omit<BankAccount, "id"> & { id?: string };

/** Enlaces de pago con tarjeta de UNA cita (creados a mano en Billet; vencen a las 24 h): reserva y pago completo. */
export type CardLinks = { reservation: string | null; full: string | null };

export type AppointmentRecord = {
  id: string;
  patientId: string;
  patient: PatientRecord;
  type: AppointmentType;
  startTime: string; // ISO UTC
  endTime: string;
  status: AppointmentStatus;
  mainReason: string | null;
  goals: string | null;
  meetLink: string | null;
  googleEventId: string | null;
  syncStatus: SyncStatus;
  uploadToken: string;
  channel: BookingChannel;
  reservationAmount: number;
  paymentStatus: PaymentStatus;
  paymentNote: string | null;
  expiresAt: string | null;
  cardReservationUrl: string | null;
  cardFullUrl: string | null;
  overbooked: boolean; // sobreturno: comparte horario con otra cita (permiso appointments:override)
  docs: DocumentRecord[];
};

export type AppointmentFilter = {
  id?: string;
  patientId?: string;
  statuses?: AppointmentStatus[];
  q?: string; // nombre del paciente
  from?: string; // YYYY-MM-DD (hora local RD)
  to?: string;
  ascending?: boolean;
  limit?: number;
  offset?: number;
};

export type BookParams = {
  patientId: string | null; // paciente existente; si es null se crea (o reutiliza por correo) con los datos siguientes
  fullName: string;
  email: string | null;
  phone: string;
  type: AppointmentType;
  start: Date;
  end: Date;
  channel: BookingChannel;
  amount: number;
  expiresAt: Date; // vence la pre-reserva si la paciente no paga
  override: boolean; // sobreturno: permite solapar con otra cita
};

export type BookOutcome =
  | { ok: true; appointmentId: string; patientId: string; uploadToken: string; patientName: string; patientEmail: string | null; patientPhone: string }
  | { ok: false; code: "SLOT_TAKEN" | "PATIENT_NOT_FOUND" | "ERROR" };

export type AppointmentEdit = {
  start: Date;
  end: Date;
  type: AppointmentType;
  amount: number;
  mainReason: string | null;
  goals: string | null;
  cardReservationUrl: string | null;
  cardFullUrl: string | null;
  overbooked?: boolean; // si se omite, no cambia
  expiresAt?: Date | null; // solo pre-reservas: renueva el plazo al reprogramar
};

export type UploadedFile = { name: string; mime: string; size: number; ext: string; bytes: Uint8Array };

export type TokenAppointment = {
  id: string;
  patientId: string;
  startTime: string;
  endTime: string;
  patientName: string;
  patientEmail: string | null;
  type: AppointmentType;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  reservationAmount: number;
  paymentNote: string | null;
  expiresAt: string | null;
  cardReservationUrl: string | null;
  cardFullUrl: string | null;
  mainReason: string | null;
  goals: string | null;
};

export interface DataApi {
  getUser(id: string): Promise<UserRecord | null>;

  getWorkingHours(): Promise<WorkingBlock[]>;
  saveWorkingHours(blocks: WorkingBlock[]): Promise<boolean>;
  /** Rangos de citas activas que se cruzan con [from, to). */
  getBookedRanges(from: Date, to: Date, excludeId?: string): Promise<{ start: Date; end: Date }[]>;

  /** Pre-reserva atómica: paciente (nueva/existente) + cita pendiente sin solapamientos. */
  book(p: BookParams): Promise<BookOutcome>;
  /** Cancela las pre-reservas vencidas para liberar su horario. */
  expireStale(): Promise<void>;
  updateSync(id: string, v: { eventId: string | null; meetLink: string | null; status: SyncStatus }): Promise<void>;

  listAppointments(f: AppointmentFilter): Promise<{ rows: AppointmentRecord[]; total: number }>;
  getAppointmentByToken(token: string): Promise<TokenAppointment | null>;
  countDocuments(appointmentId: string, kind: DocumentKind): Promise<number>;
  addDocument(appt: { id: string; patientId: string }, file: UploadedFile, kind: DocumentKind): Promise<boolean>;
  /** Enlaces de pago con tarjeta de la cita (se pegan al crearla; vencen a las 24 h). */
  setCardLinks(id: string, l: CardLinks): Promise<boolean>;
  /** La paciente completó motivo/objetivo: PENDING_INFO -> PENDING_PAYMENT. */
  saveDetails(id: string, v: { mainReason: string; goals: string | null }): Promise<boolean>;
  /** La paciente subió el comprobante: PENDING_PAYMENT -> CONFIRMED (pago por verificar). */
  confirmReservation(id: string): Promise<boolean>;
  setPaymentStatus(id: string, status: "SUBMITTED" | "VERIFIED"): Promise<boolean>;
  /** Comprobante rechazado: CONFIRMED -> PENDING_PAYMENT para que la paciente suba uno nuevo con el mismo enlace. */
  rejectPayment(id: string, note: string | null, expiresAt: Date): Promise<boolean>;
  /** Edición por el personal (incluye reprogramar). */
  updateAppointment(id: string, v: AppointmentEdit): Promise<"OK" | "SLOT_TAKEN" | "ERROR">;
  updatePatient(id: string, v: { fullName: string; phone: string; email: string | null }): Promise<"OK" | "EMAIL_TAKEN" | "ERROR">;
  documentUrls(docs: DocumentRecord[]): Promise<Map<string, string>>;
  setStatus(id: string, status: AppointmentStatus): Promise<boolean>;
  softDeleteAppointment(id: string): Promise<boolean>;
  getEventId(id: string): Promise<string | null>;

  listBankAccounts(activeOnly: boolean): Promise<BankAccount[]>;
  saveBankAccount(a: BankAccountInput): Promise<boolean>;
  deleteBankAccount(id: string): Promise<boolean>;

  listPatients(): Promise<(PatientRecord & { appointmentCount: number })[]>;
  getPatient(id: string): Promise<PatientRecord | null>;
  softDeletePatient(id: string): Promise<boolean>;
}
