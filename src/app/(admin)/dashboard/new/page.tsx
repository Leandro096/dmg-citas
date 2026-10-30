import Link from "next/link";
import { StaffBookingForm } from "@/components/admin/StaffBookingForm";
import { Icon } from "@/components/ui/Icon";
import { requirePermission } from "@/lib/auth";
import { getWorkingDays } from "@/lib/availability";
import { db } from "@/lib/data";

export default async function NewAppointmentPage({ searchParams }: PageProps<"/dashboard/new">) {
  const user = await requirePermission("appointments:write");
  const sp = await searchParams;
  const initial = typeof sp.patient === "string" && /^[0-9a-f-]{36}$/i.test(sp.patient) ? sp.patient : undefined;

  const [list, workingDays] = await Promise.all([db().listPatients(), getWorkingDays()]);
  const patients = list.map((p) => ({ id: p.id, name: p.fullName, email: p.email, phone: p.phone }));

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-3 flex items-center gap-2 text-xs text-muted">
        <Link href="/dashboard" className="hover:text-wine">Citas</Link><Icon icon="lucide:chevron-right" className="h-3 w-3" /><span className="text-wine">Nueva cita</span>
      </div>
      <StaffBookingForm patients={patients} workingDays={workingDays} initialPatientId={initial} canOverride={user.permissions.has("appointments:override")} />
    </div>
  );
}
