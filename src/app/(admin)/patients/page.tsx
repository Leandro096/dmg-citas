import Link from "next/link";
import { DeletePatientButton } from "@/components/admin/DeletePatientButton";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { requirePermission } from "@/lib/auth";
import { db } from "@/lib/data";

const PAGE = 15;
const dmy = (d: string) => d.split("-").reverse().join("/");

export default async function PatientsPage({ searchParams }: PageProps<"/patients">) {
  const user = await requirePermission("patients:read");
  const canDelete = user.permissions.has("appointments:delete");
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);

  const all = await db().listPatients();
  const needle = q.toLowerCase();
  const patients = needle
    ? all.filter((p) => `${p.fullName} ${p.email ?? ""} ${p.phone}`.toLowerCase().includes(needle))
    : all;

  const pages = Math.max(1, Math.ceil(patients.length / PAGE));
  const page = Math.min(pages, Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1));
  const visible = patients.slice((page - 1) * PAGE, page * PAGE);
  const hrefFor = (n: number) => `/patients?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl sm:text-4xl">Pacientes</h1>
          <p className="mt-1 text-sm text-muted">{all.length} {all.length === 1 ? "paciente registrada" : "pacientes registradas"}</p>
        </div>
        <form role="search" className="relative w-full sm:max-w-sm">
          <Icon icon="lucide:search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={q} aria-label="Buscar paciente" placeholder="Buscar por nombre, correo o teléfono" className="field pl-10" />
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-panel">
        <ul className="divide-y divide-line">
          {visible.map((p) => (
            <li key={p.id} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-cream sm:px-5">
              <Link href={`/patients/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg">
                <Avatar name={p.fullName} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{p.fullName}</span>
                  <span className="block truncate text-sm text-muted">{[p.email, p.phone].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
              <div className="hidden w-28 text-sm text-muted md:block">{p.birthDate ? dmy(p.birthDate) : "Sin fecha"}</div>
              <div className="hidden w-56 truncate text-sm text-muted lg:block" title={p.healthConditions ?? undefined}>{p.healthConditions ?? "Sin condiciones"}</div>
              <span className="badge badge-plain badge-neutral">{p.appointmentCount} {p.appointmentCount === 1 ? "cita" : "citas"}</span>
              {canDelete && <DeletePatientButton id={p.id} name={p.fullName} />}
            </li>
          ))}
        </ul>
        {!patients.length && (
          <div className="p-10 text-center">
            <div className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-brand-soft text-brand-dark"><Icon icon="lucide:users" className="h-5 w-5" /></div>
            <h2 className="mt-3 font-sans text-base font-semibold">{q ? "Sin resultados" : "Aún no hay pacientes"}</h2>
            <p className="mt-1 text-sm text-muted">{q ? "Prueba con otro nombre, correo o teléfono." : "Se registran al crear la primera cita."}</p>
            {q && <Link href="/patients" className="btn btn-secondary btn-sm mt-4">Quitar búsqueda</Link>}
          </div>
        )}
      </div>
      <Pagination page={page} pages={pages} total={patients.length} size={PAGE} hrefFor={hrefFor} />
    </div>
  );
}
