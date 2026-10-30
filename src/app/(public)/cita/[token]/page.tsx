import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailsForm, PaymentPanel } from "@/components/booking/ReservationFlow";
import { Icon } from "@/components/ui/Icon";
import { DOCTOR, formatDateLong, formatTime } from "@/lib/booking";
import { reservationState } from "@/lib/booking-service";
import { db } from "@/lib/data";
import { whatsappLink } from "@/lib/site";

export const metadata: Metadata = { title: "Completa tu cita | Dra. Mirian Galán", robots: { index: false } };
export const dynamic = "force-dynamic";

const card = "rounded-3xl border border-roseBrand-200 bg-white p-6 shadow-bento";

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const items = ["Tus datos", "Pago de la reserva", "Cita confirmada"];
  return (
    <ol className="flex items-center justify-center gap-2 text-xs" aria-label="Pasos">
      {items.map((l, i) => (
        <li key={l} aria-current={current === i + 1 ? "step" : undefined}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium ${current === i + 1 ? "bg-roseBrand-600 text-white" : current > i + 1 ? "bg-teal-soft text-teal" : "bg-roseBrand-100 text-roseBrand-800"}`}>
          <span>{current > i + 1 ? "✓" : i + 1}</span><span className="hidden sm:inline">{l}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function CitaPage({ params }: PageProps<"/cita/[token]">) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();

  await db().expireStale();
  const appt = await db().getAppointmentByToken(token);
  if (!appt) notFound();

  const local = new Date(new Date(appt.startTime).getTime() - 4 * 3600_000).toISOString();
  const when = `${formatDateLong(local.slice(0, 10))} a las ${formatTime(local.slice(11, 16))}`;
  const name = appt.patientName.split(" ")[0];
  const state = reservationState(appt);
  const step = state === "DONE" ? 3 : appt.status === "PENDING_PAYMENT" ? 2 : 1;
  const banks = state === "OPEN" && step === 2 ? await db().listBankAccounts(true) : [];

  return (
    <main className="mx-auto w-full max-w-lg space-y-6 px-4 py-10">
      <div className="space-y-2 text-center">
        <span className="text-sm font-semibold text-roseBrand-700">{DOCTOR.name}</span>
        <h1 className="text-3xl text-roseBrand-900 sm:text-4xl">Hola, {name}</h1>
        <p className="text-sm text-roseBrand-800/80">
          Tu cita {appt.type === "VIRTUAL" ? "virtual " : ""}es el <strong>{when}</strong>.
        </p>
      </div>

      {state === "EXPIRED" ? (
        <div className={`${card} space-y-3 text-center`} role="status">
          <Icon icon="lucide:clock-alert" className="mx-auto text-4xl text-roseBrand-700" />
          <h2 className="text-xl text-roseBrand-900">Este enlace ya no está activo</h2>
          <p className="text-sm text-roseBrand-800/80">El tiempo para completar la reserva terminó y el horario se liberó. Escríbenos y con gusto te agendamos de nuevo.</p>
          <a href={whatsappLink("Hola Dra. Galán, mi enlace de reserva venció. ¿Podemos agendar de nuevo?")} target="_blank" rel="noreferrer"
            className="btn btn-primary">
            <Icon icon="logos:whatsapp-icon" /> Escribir por WhatsApp
          </a>
        </div>
      ) : (
        <>
          <Steps current={step} />
          <div className={card}>
            {state === "DONE" ? (
              <div className="space-y-3 text-center" role="status">
                <Icon icon="lucide:check-circle-2" className="mx-auto text-4xl text-teal" />
                <h2 className="text-2xl text-roseBrand-900">{appt.paymentStatus === "VERIFIED" ? "¡Cita confirmada!" : "Cita confirmada condicionalmente"}</h2>
                <p className="text-sm text-roseBrand-800/80">
                  {appt.paymentStatus === "VERIFIED"
                    ? "Verificamos tu pago. "
                    : "Recibimos tu comprobante. Tu cita queda confirmada de forma condicional hasta que nuestro personal autorizado valide tu pago; si hay algún problema te contactaremos. "}
                  {appt.patientEmail ? "Te enviamos la guía de preparación por correo. " : ""}
                  {appt.type === "PRESENCIAL" ? `Te esperamos en ${DOCTOR.address}.` : "Recibirás el enlace de la videollamada antes de tu cita."}
                </p>
              </div>
            ) : step === 1 ? (
              <DetailsForm token={token} />
            ) : (
              <PaymentPanel token={token} amount={appt.reservationAmount} banks={banks} cardLinks={{ reservation: appt.cardReservationUrl, full: appt.cardFullUrl }} rejected={appt.paymentStatus === "REJECTED" ? { note: appt.paymentNote } : null} />
            )}
          </div>
          {state === "OPEN" && appt.expiresAt && (
            <p className="text-center text-xs text-roseBrand-800/75">Tu horario está apartado hasta el {new Intl.DateTimeFormat("es-DO", { dateStyle: "medium", timeStyle: "short", timeZone: DOCTOR.timezone }).format(new Date(appt.expiresAt))}.</p>
          )}
        </>
      )}
    </main>
  );
}
