import Link from "next/link";
import { notFound } from "next/navigation";
import { EditAppointmentForm } from "@/components/admin/EditAppointmentForm";
import { Icon } from "@/components/ui/Icon";
import { requirePermission } from "@/lib/auth";
import { getWorkingDays } from "@/lib/availability";
import { loadAppointments } from "@/lib/appointments-view";

export default async function EditAppointmentPage({ params }: PageProps<"/dashboard/[id]/edit">) {
  const user = await requirePermission("appointments:write");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ rows }, workingDays] = await Promise.all([loadAppointments({ id, limit: 1 }), getWorkingDays()]);
  const a = rows[0];
  if (!a || a.status === "CANCELLED" || a.status === "COMPLETED") notFound();

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-3 flex items-center gap-2 text-xs text-muted">
        <Link href="/dashboard" className="hover:text-wine">Citas</Link><Icon icon="lucide:chevron-right" className="h-3 w-3" /><span className="text-wine">Editar cita</span>
      </div>
      <div className="mb-7">
        <h1 className="font-display text-3xl tracking-tight sm:text-4xl">Editar cita</h1>
        <p className="mt-1 text-sm text-muted">Reprograma o corrige los datos de la consulta de {a.patient.name}.</p>
      </div>
      <EditAppointmentForm
        workingDays={workingDays}
        canOverride={user.permissions.has("appointments:override")}
        initial={{
          id: a.id, date: a.date, time: a.time, type: a.type, amount: a.amount, status: a.status,
          mainReason: a.mainReason ?? "", goals: a.goals ?? "",
          fullName: a.patient.name, phone: a.patient.phone, email: a.patient.email ?? "",
          cardReservationUrl: a.cardReservationUrl ?? "", cardFullUrl: a.cardFullUrl ?? "", overbooked: a.overbooked,
        }}
      />
    </div>
  );
}
