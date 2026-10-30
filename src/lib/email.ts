import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isMock } from "@/lib/mode";
import { DOCTOR, formatDateLong, formatTime, money, type AppointmentType } from "@/lib/booking";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

type Attachment = { filename: string; content: string };

/** Envío vía Resend. Sin RESEND_API_KEY (o en modo demo) solo registra en consola y devuelve false. */
async function send(p: { to: string; subject: string; html: string; attachments?: Attachment[] }, demoNote: string) {
  const key = process.env.RESEND_API_KEY;
  if (isMock() || !key) {
    if (isMock()) console.info(`[demo] Correo a ${p.to}: ${demoNote}`);
    else console.warn("[email] RESEND_API_KEY no configurada; no se envió correo a", p.to);
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? `${DOCTOR.name} <onboarding@resend.dev>`,
      to: [p.to],
      subject: p.subject,
      html: p.html,
      attachments: p.attachments,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return true;
}

const button = (href: string, label: string) =>
  `<p><a href="${esc(href)}" style="background:#c87a8e;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none">${esc(label)}</a></p>`;
const footer = `<p style="font-size:12px;color:#8a6a72">${esc(DOCTOR.name)} · ${esc(DOCTOR.title)}</p>`;
const wrap = (inner: string) => `<div style="font-family:Arial,sans-serif;color:#5a2d38;max-width:520px;margin:auto">${inner}${footer}</div>`;

/** Enlace para que la paciente complete sus datos y pague la reserva (la cita aún no está confirmada). */
export function sendReservationLinkEmail(p: { to: string; name: string; date: string; time: string; amount: number; link: string; holdHours: number; retryNote?: string }) {
  const html = wrap(`
    <h2 style="color:#3d1c24">Hola, ${esc(p.name.split(" ")[0])}</h2>
    <p>Reservamos un espacio para ti el <strong>${esc(formatDateLong(p.date))}</strong> a las <strong>${esc(formatTime(p.time))}</strong>.</p>
    ${p.retryNote !== undefined ? `<p><strong>No pudimos verificar tu comprobante de pago${p.retryNote ? `: ${esc(p.retryNote)}` : ""}.</strong> Por favor sube el comprobante correcto en el mismo enlace.</p>` : ""}
    <p>Para confirmar tu cita, completa tus datos (motivo, objetivo y analíticas recientes si las tienes) y realiza el pago de la reserva de <strong>${esc(money(p.amount))}</strong>.</p>
    ${button(p.link, "Completar mi cita")}
    <p style="font-size:13px">El horario se mantiene apartado por ${p.holdHours} horas; si no se completa el pago, se libera.</p>`);
  return send(
    { to: p.to, subject: `Completa tu cita: ${formatDateLong(p.date)}, ${formatTime(p.time)}`, html },
    `enlace de reserva ${p.date} ${p.time}: ${p.link}`,
  );
}

/** Confirmación tras recibir el comprobante, con la guía de preparación (PDF) adjunta. */
export async function sendConfirmationEmail(p: { to: string; name: string; date: string; time: string; type: AppointmentType; meetLink?: string }) {
  const where =
    p.type === "PRESENCIAL"
      ? esc(DOCTOR.address)
      : p.meetLink
        ? `Videollamada: <a href="${esc(p.meetLink)}">${esc(p.meetLink)}</a>`
        : "Videollamada por Google Meet (el enlace llegará en la invitación de calendario)";
  const html = wrap(`
    <h2 style="color:#3d1c24">¡Cita confirmada condicionalmente, ${esc(p.name.split(" ")[0])}!</h2>
    <p><strong>${esc(formatDateLong(p.date))}</strong> a las <strong>${esc(formatTime(p.time))}</strong><br>${where}</p>
    <p>Recibimos tu comprobante de pago de la reserva. Tu cita queda <strong>confirmada condicionalmente</strong> hasta que nuestro personal autorizado valide el pago; si hay algún problema te contactaremos. Adjuntamos la <strong>guía de preparación</strong> para tu evaluación nutricional.</p>`);

  const key = process.env.RESEND_API_KEY;
  const pdf = !isMock() && key ? await readFile(path.join(process.cwd(), "src", "assets", "guia-preparacion.pdf")) : null;
  return send(
    {
      to: p.to,
      subject: `Cita confirmada: ${formatDateLong(p.date)}, ${formatTime(p.time)}`,
      html,
      attachments: pdf ? [{ filename: "Guia-de-preparacion.pdf", content: pdf.toString("base64") }] : undefined,
    },
    `cita confirmada ${p.date} ${p.time}. Adjunta guía PDF.`,
  );
}
