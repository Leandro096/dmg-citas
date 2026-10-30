import Link from "next/link";
import { notFound } from "next/navigation";
import { AppointmentCard } from "@/components/admin/AppointmentCard";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { requirePermission } from "@/lib/auth";
import { loadAppointments } from "@/lib/appointments-view";
import { db } from "@/lib/data";
import { whatsappTo } from "@/lib/site";

export default async function PatientDetailPage({ params }: PageProps<"/patients/[id]">) {
  const user = await requirePermission("patients:read");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const p = await db().getPatient(id);
  if (!p) notFound();

  const { rows } = await loadAppointments({ patientId: id, ascending: false, limit: 200 });
  const done = rows.filter((r) => r.status === "COMPLETED").length;
  const canWrite = user.permissions.has("appointments:write");

  return (
    <div className="space-y-6">
      <Link href="/patients" className="btn btn-ghost btn-sm -ml-3">
        <Icon icon="lucide:arrow-left" className="h-4 w-4" />Pacientes
      </Link>

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-panel sm:p-6" aria-labelledby="paciente">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={p.fullName} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 id="paciente" className="text-3xl sm:text-4xl">{p.fullName}</h1>
            <p className="mt-1 text-sm text-muted">{rows.length} {rows.length === 1 ? "cita" : "citas"} en total · {done} completadas</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={whatsappTo(p.phone, `Hola ${p.fullName.split(" ")[0]}, te escribimos del consultorio de la Dra. Galán.`)} target="_blank" rel="noreferrer" className="btn btn-secondary">
              <Icon icon="logos:whatsapp-icon" className="h-4 w-4" />WhatsApp
            </a>
            {canWrite && (
              <Link href={`/dashboard/new?patient=${p.id}`} className="btn btn-primary">
                <Icon icon="lucide:plus" className="h-4 w-4" />Agendar nueva cita
              </Link>
            )}
          </div>
        </div>

        <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Item k="Correo" v={p.email ?? "—"} />
          <Item k="WhatsApp" v={p.phone} />
          <Item k="Nacimiento" v={p.birthDate ? p.birthDate.split("-").reverse().join("/") : "—"} />
          <Item k="Cédula" v={p.identificationId ?? "—"} />
          <div className="sm:col-span-2 lg:col-span-4"><Item k="Condiciones de salud" v={p.healthConditions ?? "—"} /></div>
        </dl>
      </section>

      <section className="space-y-3" aria-labelledby="hist">
        <h2 id="hist" className="text-xl">Historial de citas</h2>
        {rows.map((a) => <AppointmentCard key={a.id} a={a} canWrite={canWrite} canDelete={user.permissions.has("appointments:delete")} />)}
        {!rows.length && (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
            <p className="text-sm text-muted">Esta paciente aún no tiene citas.</p>
            {canWrite && <Link href={`/dashboard/new?patient=${p.id}`} className="btn btn-primary btn-sm mt-3">Agendar la primera cita</Link>}
          </div>
        )}
      </section>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{k}</dt>
      <dd className="mt-0.5 whitespace-pre-line font-medium">{v}</dd>
    </div>
  );
}
