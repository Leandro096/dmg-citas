import Link from "next/link";
import { AppointmentsAgenda } from "@/components/admin/AppointmentsAgenda";
import { Icon } from "@/components/ui/Icon";
import { requirePermission } from "@/lib/auth";
import { currentTime, loadAppointments } from "@/lib/appointments-view";
import { formatDateLong, localNow } from "@/lib/booking";

export default async function DashboardPage() {
  const user = await requirePermission("appointments:read");
  const canWrite = user.permissions.has("appointments:write");
  const canDelete = user.permissions.has("appointments:delete");

  const [{ rows }, { rows: waiting }] = await Promise.all([
    loadAppointments({ statuses: ["CONFIRMED"], limit: 200 }),
    loadAppointments({ statuses: ["PENDING_INFO", "PENDING_PAYMENT"], limit: 100 }),
  ]);
  const cutoff = currentTime() - 3600_000;
  const upcoming = [...waiting, ...rows.filter((r) => r.ts >= cutoff)].sort((a, b) => a.ts - b.ts);
  const toClose = rows.filter((r) => r.ts < cutoff); // confirmadas ya pasadas: falta marcarlas completadas
  const { date: today, minutes: nowMinutes } = localNow();

  return (
    <div>
      <section className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl sm:text-4xl">Hoy</h1>
          <p className="mt-1 text-sm text-muted">{formatDateLong(today)}</p>
        </div>
        {canWrite && (
          <Link href="/dashboard/new" className="btn btn-primary">
            <Icon icon="lucide:plus" className="h-4 w-4" /> Nueva cita
          </Link>
        )}
      </section>

      <AppointmentsAgenda rows={upcoming} toClose={toClose} today={today} nowMinutes={nowMinutes} canWrite={canWrite} canDelete={canDelete} />
    </div>
  );
}
