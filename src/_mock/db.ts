import { randomUUID } from "node:crypto";
import type { AppointmentRecord, AppointmentStatus, BankAccount, DataApi, DocumentRecord, PatientRecord, WorkingBlock } from "@/lib/data/types";
import { at, MOCK_APPOINTMENTS, MOCK_BANK_ACCOUNTS, MOCK_PATIENTS, MOCK_USERS, MOCK_WORKING_HOURS, miniPdf, ROLE_PERMISSIONS } from "./data";

type MPatient = PatientRecord & { deletedAt: string | null };
type MAppt = Omit<AppointmentRecord, "patient" | "docs"> & { deletedAt: string | null };
type MDoc = DocumentRecord & { appointmentId: string; bytes: Uint8Array };

type State = { patients: MPatient[]; appts: MAppt[]; docs: MDoc[]; hours: WorkingBlock[]; banks: BankAccount[]; googleConnected: boolean };

const SLOT_MIN = 60;

function seed(): State {
  const patients: MPatient[] = MOCK_PATIENTS.map((p) => ({
    ...p, identificationId: null, notes: null, createdAt: at(-60, "09:00"), deletedAt: null,
  }));
  const appts: MAppt[] = [];
  const docs: MDoc[] = [];
  for (const s of MOCK_APPOINTMENTS) {
    const start = at(s.day, s.time);
    const id = randomUUID();
    const type = s.type ?? "PRESENCIAL";
    appts.push({
      id, patientId: patients[s.patient].id, type, startTime: start, endTime: new Date(new Date(start).getTime() + SLOT_MIN * 60_000).toISOString(),
      status: s.status, mainReason: s.reason, goals: s.goals ?? null,
      meetLink: type === "VIRTUAL" && s.status !== "CANCELLED" ? "https://meet.google.com/mock-demo-call" : null,
      googleEventId: s.status === "CANCELLED" ? null : `mock_evt_${id.slice(0, 8)}`, syncStatus: s.status === "CANCELLED" ? "SKIPPED" : "SYNCED",
      uploadToken: randomUUID(), channel: "WHATSAPP", reservationAmount: 1000, expiresAt: null, deletedAt: null,
      cardReservationUrl: null, cardFullUrl: null, overbooked: false,
      paymentNote: null, paymentStatus: s.status === "CONFIRMED" ? "SUBMITTED" : s.status === "COMPLETED" ? "VERIFIED" : "NONE",
    });
    for (const name of s.docs ?? []) {
      const bytes = miniPdf(name.replace(/\.pdf$/, "").replace(/-/g, " "));
      docs.push({ id: randomUUID(), appointmentId: id, name, mime: "application/pdf", size: bytes.length, ref: name, kind: "LAB", bytes });
    }
  }
  return { patients, appts, docs, hours: MOCK_WORKING_HOURS.map((h) => ({ ...h })), banks: MOCK_BANK_ACCOUNTS.map((b) => ({ ...b })), googleConnected: true };
}

// Un único estado por proceso (sobrevive al HMR de desarrollo).
const g = globalThis as unknown as { __onTimeMock?: State };
export const mockState = () => (g.__onTimeMock ??= seed());
export const resetMock = () => (g.__onTimeMock = seed());

const active = <T extends { deletedAt: string | null }>(x: T) => !x.deletedAt;
const DAY = 86400_000;
const isPending = (st: AppointmentStatus) => st === "PENDING_INFO" || st === "PENDING_PAYMENT";

function hydrate(s: State, a: MAppt): AppointmentRecord {
  const patient = s.patients.find((p) => p.id === a.patientId)!;
  const { deletedAt: _pd, ...pat } = patient;
  void _pd;
  const { deletedAt: _ad, ...rest } = a;
  void _ad;
  return { ...rest, patient: pat, docs: s.docs.filter((d) => d.appointmentId === a.id).map(({ bytes: _b, appointmentId: _i, ...d }) => (void _b, void _i, d)) };
}

export const mockData: DataApi = {
  async getUser(id) {
    const u = MOCK_USERS.find((x) => x.id === id);
    return u ? { id: u.id, email: u.email, fullName: u.fullName, role: u.role, permissions: ROLE_PERMISSIONS[u.role] } : null;
  },

  async getWorkingHours() {
    return mockState().hours.map((h) => ({ ...h }));
  },
  async saveWorkingHours(blocks) {
    mockState().hours = blocks.map((b) => ({ ...b }));
    return true;
  },

  async expireStale() {
    const now = Date.now();
    for (const a of mockState().appts) {
      if (isPending(a.status) && a.expiresAt && new Date(a.expiresAt).getTime() < now) a.status = "CANCELLED";
    }
  },

  async getBookedRanges(from, to, excludeId) {
    await mockData.expireStale();
    return mockState()
      .appts.filter((a) => a.id !== excludeId && active(a) && a.status !== "CANCELLED" && new Date(a.startTime) < to && new Date(a.endTime) > from)
      .map((a) => ({ start: new Date(a.startTime), end: new Date(a.endTime) }));
  },

  async book(p) {
    await mockData.expireStale();
    const s = mockState();
    let patient = p.patientId
      ? s.patients.find((x) => active(x) && x.id === p.patientId)
      : p.email ? s.patients.find((x) => active(x) && x.email?.toLowerCase() === p.email!.toLowerCase()) : undefined;
    if (p.patientId && !patient) return { ok: false, code: "PATIENT_NOT_FOUND" };

    // Solapamiento con cualquier cita activa (equivale al EXCLUDE constraint).
    if (!p.override && s.appts.some((a) => active(a) && !a.overbooked && a.status !== "CANCELLED" && new Date(a.startTime) < p.end && new Date(a.endTime) > p.start)) {
      return { ok: false, code: "SLOT_TAKEN" };
    }

    if (!patient) {
      patient = {
        id: randomUUID(), fullName: p.fullName, email: p.email, phone: p.phone, birthDate: null,
        identificationId: null, healthConditions: null, notes: null, createdAt: new Date().toISOString(), deletedAt: null,
      };
      s.patients.push(patient);
    }

    const appt: MAppt = {
      id: randomUUID(), patientId: patient.id, type: p.type, startTime: p.start.toISOString(), endTime: p.end.toISOString(),
      status: "PENDING_INFO", mainReason: null, goals: null, meetLink: null, googleEventId: null, syncStatus: "PENDING",
      uploadToken: randomUUID(), channel: p.channel, reservationAmount: p.amount, paymentStatus: "NONE", paymentNote: null, expiresAt: p.expiresAt.toISOString(), deletedAt: null, cardReservationUrl: null, cardFullUrl: null, overbooked: p.override,
    };
    s.appts.push(appt);
    return { ok: true, appointmentId: appt.id, patientId: patient.id, uploadToken: appt.uploadToken, patientName: patient.fullName, patientEmail: patient.email, patientPhone: patient.phone };
  },

  async updateSync(id, v) {
    const a = mockState().appts.find((x) => x.id === id);
    if (a) Object.assign(a, { googleEventId: v.eventId, meetLink: v.meetLink, syncStatus: v.status });
  },

  async listAppointments(f) {
    const s = mockState();
    const q = f.q?.trim().toLowerCase();
    const from = f.from ? new Date(`${f.from}T00:00:00-04:00`).getTime() : null;
    const to = f.to ? new Date(`${f.to}T00:00:00-04:00`).getTime() + DAY : null;

    const rows = s.appts
      .filter((a) => active(a) && active(s.patients.find((p) => p.id === a.patientId)!))
      .filter((a) => !f.id || a.id === f.id)
      .filter((a) => !f.patientId || a.patientId === f.patientId)
      .filter((a) => !f.statuses || f.statuses.includes(a.status))
      .filter((a) => !q || s.patients.find((p) => p.id === a.patientId)!.fullName.toLowerCase().includes(q))
      .filter((a) => from === null || new Date(a.startTime).getTime() >= from)
      .filter((a) => to === null || new Date(a.startTime).getTime() < to)
      .sort((a, b) => (new Date(a.startTime).getTime() - new Date(b.startTime).getTime()) * ((f.ascending ?? true) ? 1 : -1));

    const offset = f.offset ?? 0;
    return { total: rows.length, rows: rows.slice(offset, offset + (f.limit ?? 200)).map((a) => hydrate(s, a)) };
  },

  async getAppointmentByToken(token) {
    const s = mockState();
    const a = s.appts.find((x) => active(x) && x.uploadToken === token);
    if (!a) return null;
    const p = s.patients.find((x) => x.id === a.patientId)!;
    return {
      id: a.id, patientId: a.patientId, startTime: a.startTime, endTime: a.endTime, patientName: p.fullName, patientEmail: p.email,
      type: a.type, status: a.status, paymentStatus: a.paymentStatus, reservationAmount: a.reservationAmount, paymentNote: a.paymentNote, expiresAt: a.expiresAt,
      cardReservationUrl: a.cardReservationUrl, cardFullUrl: a.cardFullUrl, mainReason: a.mainReason, goals: a.goals,
    };
  },

  async countDocuments(appointmentId, kind) {
    return mockState().docs.filter((d) => d.appointmentId === appointmentId && d.kind === kind).length;
  },

  async addDocument(appt, file, kind) {
    mockState().docs.push({ id: randomUUID(), appointmentId: appt.id, name: file.name, mime: file.mime, size: file.size, ref: file.name, kind, bytes: file.bytes });
    return true;
  },

  async saveDetails(id, v) {
    const a = mockState().appts.find((x) => x.id === id && active(x) && isPending(x.status));
    if (!a) return false;
    Object.assign(a, { mainReason: v.mainReason, goals: v.goals, status: "PENDING_PAYMENT" });
    return true;
  },

  async confirmReservation(id) {
    const a = mockState().appts.find((x) => x.id === id && active(x) && x.status === "PENDING_PAYMENT");
    if (!a) return false;
    Object.assign(a, { status: "CONFIRMED", paymentStatus: "SUBMITTED", paymentNote: null, expiresAt: null });
    return true;
  },

  async setPaymentStatus(id, status) {
    const a = mockState().appts.find((x) => x.id === id && active(x));
    if (!a) return false;
    a.paymentStatus = status;
    return true;
  },

  async rejectPayment(id, note, expiresAt) {
    const a = mockState().appts.find((x) => x.id === id && active(x) && x.status === "CONFIRMED" && x.paymentStatus === "SUBMITTED");
    if (!a) return false;
    Object.assign(a, { status: "PENDING_PAYMENT", paymentStatus: "REJECTED", paymentNote: note, expiresAt: expiresAt.toISOString() });
    return true;
  },

  async updateAppointment(id, v) {
    const s = mockState();
    const a = s.appts.find((x) => x.id === id && active(x));
    if (!a) return "ERROR";
    const overbooked = v.overbooked ?? a.overbooked;
    if (!overbooked && s.appts.some((x) => x.id !== id && active(x) && !x.overbooked && x.status !== "CANCELLED" && new Date(x.startTime) < v.end && new Date(x.endTime) > v.start)) return "SLOT_TAKEN";
    Object.assign(a, {
      startTime: v.start.toISOString(), endTime: v.end.toISOString(), type: v.type, reservationAmount: v.amount, mainReason: v.mainReason, goals: v.goals,
      cardReservationUrl: v.cardReservationUrl, cardFullUrl: v.cardFullUrl, overbooked,
      ...(v.expiresAt ? { expiresAt: v.expiresAt.toISOString() } : {}),
    });
    return "OK";
  },

  async updatePatient(id, v) {
    const s = mockState();
    const p = s.patients.find((x) => x.id === id && active(x));
    if (!p) return "ERROR";
    if (v.email && s.patients.some((x) => x.id !== id && active(x) && x.email?.toLowerCase() === v.email!.toLowerCase())) return "EMAIL_TAKEN";
    Object.assign(p, { fullName: v.fullName, phone: v.phone, email: v.email });
    return "OK";
  },

  async documentUrls(docs) {
    return new Map(docs.map((d) => [d.id, `/api/mock-files/${d.id}`]));
  },

  async setStatus(id, status: AppointmentStatus) {
    const a = mockState().appts.find((x) => x.id === id && active(x));
    if (!a) return false;
    a.status = status;
    return true;
  },

  async softDeleteAppointment(id) {
    const a = mockState().appts.find((x) => x.id === id && active(x));
    if (!a) return false;
    a.deletedAt = new Date().toISOString();
    return true;
  },

  async getEventId(id) {
    return mockState().appts.find((x) => x.id === id)?.googleEventId ?? null;
  },

  async listBankAccounts(activeOnly) {
    return mockState().banks.filter((b) => !activeOnly || b.active).map((b) => ({ ...b }));
  },
  async saveBankAccount(a) {
    const s = mockState();
    const i = a.id ? s.banks.findIndex((b) => b.id === a.id) : -1;
    if (i >= 0) s.banks[i] = { ...a, id: a.id! };
    else s.banks.push({ ...a, id: randomUUID() });
    return true;
  },
  async deleteBankAccount(id) {
    const s = mockState();
    const before = s.banks.length;
    s.banks = s.banks.filter((b) => b.id !== id);
    return s.banks.length < before;
  },

  async setCardLinks(id, l) {
    const a = mockState().appts.find((x) => x.id === id && active(x));
    if (!a) return false;
    Object.assign(a, { cardReservationUrl: l.reservation, cardFullUrl: l.full });
    return true;
  },

  async listPatients() {
    const s = mockState();
    return s.patients
      .filter(active)
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .map(({ deletedAt: _d, ...p }) => (void _d, { ...p, appointmentCount: s.appts.filter((a) => a.patientId === p.id && active(a)).length }));
  },

  async getPatient(id) {
    const p = mockState().patients.find((x) => x.id === id && active(x));
    if (!p) return null;
    const { deletedAt: _d, ...rest } = p;
    void _d;
    return rest;
  },

  async softDeletePatient(id) {
    const s = mockState();
    const p = s.patients.find((x) => x.id === id && active(x));
    if (!p) return false;
    const now = new Date().toISOString();
    p.deletedAt = now;
    s.appts.filter((a) => a.patientId === id && active(a)).forEach((a) => (a.deletedAt = now)); // equivale al trigger de cascada
    return true;
  },
};

/** Archivo de ejemplo (para /api/mock-files/[id]). */
export function mockFile(id: string) {
  const d = mockState().docs.find((x) => x.id === id);
  return d ? { bytes: d.bytes, mime: d.mime, name: d.name } : null;
}
