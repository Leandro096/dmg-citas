import "server-only";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import type { AppointmentRecord, BankAccount, DataApi, DocumentRecord, PatientRecord, PermissionCode, Role } from "./types";

type PatientRow = {
  id: string; full_name: string; email: string | null; phone: string; birth_date: string | null;
  identification_id: string | null; health_conditions: string | null; notes: string | null; created_at: string;
};
type ApptRow = {
  id: string; patient_id: string; start_time: string; end_time: string; status: AppointmentRecord["status"];
  appointment_type: AppointmentRecord["type"]; main_reason: string | null; goals: string | null; meet_link: string | null;
  google_event_id: string | null; google_sync_status: AppointmentRecord["syncStatus"]; upload_token: string;
  channel: AppointmentRecord["channel"]; reservation_amount: number | string; payment_status: AppointmentRecord["paymentStatus"]; payment_note: string | null; expires_at: string | null;
  card_reservation_url: string | null; card_full_url: string | null; is_overbook: boolean;
  patients: PatientRow;
  appointment_documents: { id: string; file_name: string; mime_type: string; size_bytes: number; storage_path: string; kind: DocumentRecord["kind"]; deleted_at: string | null }[];
};

const toPatient = (p: PatientRow): PatientRecord => ({
  id: p.id, fullName: p.full_name, email: p.email, phone: p.phone, birthDate: p.birth_date,
  identificationId: p.identification_id, healthConditions: p.health_conditions, notes: p.notes, createdAt: p.created_at,
});

type BankRow = {
  id: string; bank_name: string; holder_name: string; id_number: string; account_number: string;
  account_type: BankAccount["accountType"]; currency: BankAccount["currency"]; notes: string | null; is_active: boolean;
};
const toBank = (b: BankRow): BankAccount => ({
  id: b.id, bankName: b.bank_name, holderName: b.holder_name, idNumber: b.id_number, accountNumber: b.account_number,
  accountType: b.account_type, currency: b.currency, notes: b.notes, active: b.is_active,
});

const PATIENT_COLS = "id, full_name, email, phone, birth_date, identification_id, health_conditions, notes, created_at";
const DAY = 86400_000;

export const supabaseData: DataApi = {
  async getUser(id) {
    const { data: row } = await supabaseAdmin()
      .from("users")
      .select("id, email, full_name, is_active, roles(name, role_permissions(permissions(code)))")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!row || !row.is_active) return null;
    const role = row.roles as unknown as { name: Role; role_permissions: { permissions: { code: PermissionCode } }[] };
    return { id: row.id, email: row.email, fullName: row.full_name, role: role.name, permissions: role.role_permissions.map((rp) => rp.permissions.code) };
  },

  async getWorkingHours() {
    const { data } = await supabaseAdmin().from("working_hours").select("day_of_week, start_time, end_time").eq("is_active", true).is("deleted_at", null).order("start_time");
    return (data ?? []).map((r) => ({ day: r.day_of_week as number, start: String(r.start_time).slice(0, 5), end: String(r.end_time).slice(0, 5) }));
  },

  async saveWorkingHours(blocks) {
    const db = supabaseAdmin();
    const del = await db.from("working_hours").update({ deleted_at: new Date().toISOString() }).is("deleted_at", null);
    if (del.error) return false;
    if (!blocks.length) return true;
    const ins = await db.from("working_hours").insert(blocks.map((b) => ({ day_of_week: b.day, start_time: b.start, end_time: b.end })));
    return !ins.error;
  },

  async expireStale() {
    await supabaseAdmin()
      .from("appointments")
      .update({ status: "CANCELLED" })
      .in("status", ["PENDING_INFO", "PENDING_PAYMENT"])
      .lt("expires_at", new Date().toISOString());
  },

  async getBookedRanges(from, to, excludeId) {
    await supabaseData.expireStale();
    let q = supabaseAdmin()
      .from("appointments")
      .select("start_time, end_time")
      .neq("status", "CANCELLED")
      .is("deleted_at", null)
      .lt("start_time", to.toISOString())
      .gt("end_time", from.toISOString());
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q;
    return (data ?? []).map((a) => ({ start: new Date(a.start_time), end: new Date(a.end_time) }));
  },

  async book(p) {
    const { data, error } = await supabaseAdmin()
      .rpc("book_appointment", {
        p_patient_id: p.patientId,
        p_full_name: p.fullName,
        p_email: p.email,
        p_phone: p.phone,
        p_type: p.type,
        p_start: p.start.toISOString(),
        p_end: p.end.toISOString(),
        p_channel: p.channel,
        p_amount: p.amount,
        p_expires: p.expiresAt.toISOString(),
        p_override: p.override,
      })
      .single();
    if (error || !data) {
      if (error?.code === "23P01") return { ok: false, code: "SLOT_TAKEN" };
      if (error?.code === "P0002") return { ok: false, code: "PATIENT_NOT_FOUND" };
      console.error("[data] rpc book_appointment falló:", error);
      return { ok: false, code: "ERROR" };
    }
    const r = data as { appointment_id: string; patient_id: string; upload_token: string; patient_name: string; patient_email: string | null; patient_phone: string };
    return {
      ok: true, appointmentId: r.appointment_id, patientId: r.patient_id, uploadToken: r.upload_token,
      patientName: r.patient_name, patientEmail: r.patient_email, patientPhone: r.patient_phone,
    };
  },

  async updateSync(id, v) {
    await supabaseAdmin().from("appointments").update({ google_event_id: v.eventId, meet_link: v.meetLink, google_sync_status: v.status }).eq("id", id);
  },

  async listAppointments(f) {
    const db = supabaseAdmin();
    const limit = f.limit ?? 200;
    const offset = f.offset ?? 0;

    let query = db
      .from("appointments")
      .select(
        `id, patient_id, start_time, end_time, status, appointment_type, main_reason, goals, meet_link, google_event_id, google_sync_status, upload_token, channel, reservation_amount, payment_status, payment_note, expires_at, card_reservation_url, card_full_url, is_overbook, patients!inner(${PATIENT_COLS}), appointment_documents(id, file_name, mime_type, size_bytes, storage_path, kind, deleted_at)`,
        { count: "exact" },
      )
      .is("deleted_at", null)
      .is("patients.deleted_at", null);

    if (f.id) query = query.eq("id", f.id);
    if (f.patientId) query = query.eq("patient_id", f.patientId);
    if (f.statuses?.length) query = query.in("status", f.statuses);
    if (f.q) query = query.ilike("patients.full_name", `%${f.q.replace(/[%_,()]/g, " ").trim()}%`);
    if (f.from) query = query.gte("start_time", new Date(`${f.from}T00:00:00-04:00`).toISOString());
    if (f.to) query = query.lt("start_time", new Date(new Date(`${f.to}T00:00:00-04:00`).getTime() + DAY).toISOString());

    const { data, count } = await query
      .order("start_time", { ascending: f.ascending ?? true })
      .range(offset, offset + limit - 1)
      .overrideTypes<ApptRow[], { merge: false }>();

    const rows = (data ?? []).map<AppointmentRecord>((r) => ({
      id: r.id, patientId: r.patient_id, patient: toPatient(r.patients), type: r.appointment_type,
      startTime: r.start_time, endTime: r.end_time, status: r.status, mainReason: r.main_reason, goals: r.goals,
      meetLink: r.meet_link, googleEventId: r.google_event_id, syncStatus: r.google_sync_status, uploadToken: r.upload_token,
      channel: r.channel, reservationAmount: Number(r.reservation_amount), paymentStatus: r.payment_status, paymentNote: r.payment_note, expiresAt: r.expires_at,
      cardReservationUrl: r.card_reservation_url, cardFullUrl: r.card_full_url, overbooked: r.is_overbook,
      docs: r.appointment_documents.filter((d) => !d.deleted_at).map((d) => ({ id: d.id, name: d.file_name, mime: d.mime_type, size: d.size_bytes, ref: d.storage_path, kind: d.kind })),
    }));
    return { rows, total: count ?? rows.length };
  },

  async getAppointmentByToken(token) {
    const { data } = await supabaseAdmin()
      .from("appointments")
      .select("id, patient_id, start_time, end_time, appointment_type, status, payment_status, reservation_amount, payment_note, expires_at, card_reservation_url, card_full_url, main_reason, goals, patients(full_name, email)")
      .eq("upload_token", token)
      .is("deleted_at", null)
      .maybeSingle();
    if (!data) return null;
    const p = data.patients as unknown as { full_name: string; email: string | null };
    return {
      id: data.id, patientId: data.patient_id, startTime: data.start_time, endTime: data.end_time, patientName: p.full_name, patientEmail: p.email,
      type: data.appointment_type, status: data.status, paymentStatus: data.payment_status, reservationAmount: Number(data.reservation_amount),
      paymentNote: data.payment_note, expiresAt: data.expires_at, mainReason: data.main_reason, goals: data.goals,
      cardReservationUrl: data.card_reservation_url, cardFullUrl: data.card_full_url,
    };
  },

  async countDocuments(appointmentId, kind) {
    const { count } = await supabaseAdmin().from("appointment_documents").select("id", { count: "exact", head: true }).eq("appointment_id", appointmentId).eq("kind", kind).is("deleted_at", null);
    return count ?? 0;
  },

  async addDocument(appt, file, kind) {
    const db = supabaseAdmin();
    const storagePath = `${appt.patientId}/${appt.id}/${randomUUID()}.${file.ext}`;
    const up = await db.storage.from("patient-documents").upload(storagePath, file.bytes, { contentType: file.mime });
    if (up.error) {
      console.error("[data] storage:", up.error);
      return false;
    }
    const ins = await db.from("appointment_documents").insert({
      appointment_id: appt.id, patient_id: appt.patientId, storage_path: storagePath,
      file_name: file.name.slice(0, 255), mime_type: file.mime, size_bytes: file.size, kind,
    });
    if (ins.error) {
      await db.storage.from("patient-documents").remove([storagePath]);
      return false;
    }
    return true;
  },

  async saveDetails(id, v) {
    const { data, error } = await supabaseAdmin()
      .from("appointments")
      .update({ main_reason: v.mainReason, goals: v.goals, status: "PENDING_PAYMENT" })
      .eq("id", id)
      .in("status", ["PENDING_INFO", "PENDING_PAYMENT"])
      .is("deleted_at", null)
      .select("id");
    return !error && !!data?.length;
  },

  async confirmReservation(id) {
    const { data, error } = await supabaseAdmin()
      .from("appointments")
      .update({ status: "CONFIRMED", payment_status: "SUBMITTED", payment_note: null, expires_at: null })
      .eq("id", id)
      .eq("status", "PENDING_PAYMENT")
      .is("deleted_at", null)
      .select("id");
    return !error && !!data?.length;
  },

  async setPaymentStatus(id, status) {
    const { error } = await supabaseAdmin().from("appointments").update({ payment_status: status }).eq("id", id).is("deleted_at", null);
    return !error;
  },

  async rejectPayment(id, note, expiresAt) {
    const { data, error } = await supabaseAdmin()
      .from("appointments")
      .update({ status: "PENDING_PAYMENT", payment_status: "REJECTED", payment_note: note, expires_at: expiresAt.toISOString() })
      .eq("id", id)
      .eq("status", "CONFIRMED")
      .eq("payment_status", "SUBMITTED")
      .is("deleted_at", null)
      .select("id");
    return !error && !!data?.length;
  },

  async updateAppointment(id, v) {
    const { data, error } = await supabaseAdmin()
      .from("appointments")
      .update({
        start_time: v.start.toISOString(), end_time: v.end.toISOString(), appointment_type: v.type, reservation_amount: v.amount,
        main_reason: v.mainReason, goals: v.goals, card_reservation_url: v.cardReservationUrl, card_full_url: v.cardFullUrl,
        ...(v.overbooked !== undefined ? { is_overbook: v.overbooked } : {}),
        ...(v.expiresAt ? { expires_at: v.expiresAt.toISOString() } : {}),
      })
      .eq("id", id)
      .is("deleted_at", null)
      .select("id");
    if (error?.code === "23P01") return "SLOT_TAKEN"; // EXCLUDE constraint: horario ocupado
    return error || !data?.length ? "ERROR" : "OK";
  },

  async updatePatient(id, v) {
    const { error } = await supabaseAdmin().from("patients").update({ full_name: v.fullName, phone: v.phone, email: v.email }).eq("id", id).is("deleted_at", null);
    if (error?.code === "23505") return "EMAIL_TAKEN";
    return error ? "ERROR" : "OK";
  },

  async documentUrls(docs: DocumentRecord[]) {
    if (!docs.length) return new Map();
    const { data } = await supabaseAdmin().storage.from("patient-documents").createSignedUrls(docs.map((d) => d.ref), 3600);
    const byPath = new Map((data ?? []).map((s) => [s.path, s.signedUrl]));
    return new Map(docs.flatMap((d) => (byPath.get(d.ref) ? [[d.id, byPath.get(d.ref)!] as const] : [])));
  },

  async setStatus(id, status) {
    const { error } = await supabaseAdmin().from("appointments").update({ status }).eq("id", id).is("deleted_at", null);
    return !error;
  },

  async softDeleteAppointment(id) {
    const { error } = await supabaseAdmin().from("appointments").update({ deleted_at: new Date().toISOString() }).eq("id", id).is("deleted_at", null);
    return !error;
  },

  async getEventId(id) {
    const { data } = await supabaseAdmin().from("appointments").select("google_event_id").eq("id", id).maybeSingle();
    return data?.google_event_id ?? null;
  },

  async listBankAccounts(activeOnly) {
    let q = supabaseAdmin().from("bank_accounts").select("id, bank_name, holder_name, id_number, account_number, account_type, currency, notes, is_active").is("deleted_at", null);
    if (activeOnly) q = q.eq("is_active", true);
    const { data } = await q.order("sort_order").order("created_at");
    return (data ?? []).map((b) => toBank(b as BankRow));
  },

  async saveBankAccount(a) {
    const row = {
      bank_name: a.bankName, holder_name: a.holderName, id_number: a.idNumber, account_number: a.accountNumber,
      account_type: a.accountType, currency: a.currency, notes: a.notes, is_active: a.active,
    };
    const db = supabaseAdmin();
    const { error } = a.id ? await db.from("bank_accounts").update(row).eq("id", a.id).is("deleted_at", null) : await db.from("bank_accounts").insert(row);
    return !error;
  },

  async deleteBankAccount(id) {
    const { error } = await supabaseAdmin().from("bank_accounts").update({ deleted_at: new Date().toISOString() }).eq("id", id).is("deleted_at", null);
    return !error;
  },

  async setCardLinks(id, l) {
    const { data, error } = await supabaseAdmin()
      .from("appointments")
      .update({ card_reservation_url: l.reservation, card_full_url: l.full })
      .eq("id", id)
      .is("deleted_at", null)
      .select("id");
    return !error && !!data?.length;
  },

  async listPatients() {
    const { data } = await supabaseAdmin().from("patients").select(`${PATIENT_COLS}, appointments(id, deleted_at)`).is("deleted_at", null).order("full_name");
    return (data ?? []).map((p) => ({
      ...toPatient(p as unknown as PatientRow),
      appointmentCount: (p.appointments as { deleted_at: string | null }[]).filter((a) => !a.deleted_at).length,
    }));
  },

  async getPatient(id) {
    const { data } = await supabaseAdmin().from("patients").select(PATIENT_COLS).eq("id", id).is("deleted_at", null).maybeSingle();
    return data ? toPatient(data as PatientRow) : null;
  },

  async softDeletePatient(id) {
    // El trigger trg_cascade_patient_soft_delete propaga el soft-delete a sus citas.
    const { error } = await supabaseAdmin().from("patients").update({ deleted_at: new Date().toISOString() }).eq("id", id).is("deleted_at", null);
    return !error;
  },
};
