import { Icon } from "@/components/ui/Icon";
import { BankAccountsManager } from "@/components/admin/BankAccountsManager";
import { WorkingHoursForm } from "@/components/admin/WorkingHoursForm";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/data";
import { googleAvailable, isGoogleConnected } from "@/lib/google";
import { disconnectGoogle } from "../actions/settings";

const card = "rounded-2xl border border-line bg-surface p-6 shadow-panel";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  await requirePermission("settings:manage");
  const sp = await searchParams;
  const flash = typeof sp.google === "string" ? sp.google : null;

  const [initial, banks] = await Promise.all([db().getWorkingHours(), db().listBankAccounts(false)]);
  const configured = googleAvailable();
  const connected = await isGoogleConnected();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl text-ink">Configuración</h1>

      <section className={card} aria-labelledby="gcal">
        <h2 id="gcal" className="mb-2 flex items-center gap-2 text-xl text-ink"><Icon icon="logos:google-calendar" /> Google Calendar</h2>
        {flash === "connected" && <p role="status" className="mb-2 text-sm text-teal">Cuenta conectada correctamente.</p>}
        {flash === "error" && <p role="alert" className="mb-2 text-sm text-danger">No se pudo conectar la cuenta de Google. Intenta de nuevo.</p>}
        {!configured ? (
          <p className="text-sm text-muted">Faltan las variables GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y GOOGLE_REDIRECT_URI.</p>
        ) : connected ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="flex items-center gap-1 text-teal"><Icon icon="lucide:check-circle-2" /> Conectado: la disponibilidad y las citas se sincronizan con tu calendario.</span>
            <form action={disconnectGoogle}><button className="text-xs font-medium text-danger hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none">Desconectar</button></form>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-muted">Conecta tu cuenta para bloquear horarios ocupados y crear los eventos (con Google Meet en citas virtuales).</p>
            <a href="/api/auth/google/start" className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 font-semibold text-white shadow-md transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none">
              <Icon icon="lucide:link" /> Conectar Google Calendar
            </a>
          </div>
        )}
      </section>

      <section className={card} aria-labelledby="horario">
        <h2 id="horario" className="mb-3 flex items-center gap-2 text-xl text-ink"><Icon icon="lucide:clock" className="text-wine" /> Horario de atención</h2>
        <WorkingHoursForm initial={initial} />
      </section>

      <section className={card} aria-labelledby="bancos">
        <h2 id="bancos" className="mb-1 flex items-center gap-2 text-xl text-ink"><Icon icon="lucide:landmark" className="text-wine" /> Cuentas bancarias</h2>
        <p className="mb-3 text-sm text-muted">Cuentas donde las pacientes transfieren la reserva de su cita. Ellas copian cada dato con un toque.</p>
        <BankAccountsManager accounts={banks} />
      </section>
    </div>
  );
}
