import Link from "next/link";
import { AppointmentCard } from "@/components/admin/AppointmentCard";
import { Pagination } from "@/components/ui/Pagination";
import { requirePermission } from "@/lib/auth";
import { STATUS_LABEL } from "@/lib/booking";
import { loadAppointments } from "@/lib/appointments-view";

const PAGE = 25;
const STATUSES = ["PENDING_INFO", "PENDING_PAYMENT", "CONFIRMED", "COMPLETED", "CANCELLED"] as const;

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const isDate = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const user = await requirePermission("appointments:read");
  const sp = await searchParams;
  const q = str(sp.q)?.slice(0, 80) || undefined;
  const status = STATUSES.find((s) => s === str(sp.status));
  const from = isDate(str(sp.from));
  const to = isDate(str(sp.to));
  const page = Math.max(1, Number(str(sp.page)) || 1);

  const { rows, total } = await loadAppointments({ q, statuses: status ? [status] : undefined, from, to, ascending: false, limit: PAGE, offset: (page - 1) * PAGE });
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q); if (status) u.set("status", status); if (from) u.set("from", from); if (to) u.set("to", to);
    u.set("page", String(p));
    return `/history?${u}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl sm:text-4xl">Historial</h1>

      <form className="grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-panel sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className="flex flex-col gap-1.5 text-sm font-medium">Paciente
          <input name="q" defaultValue={q} placeholder="Nombre" className="field" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Estado
          <select name="status" defaultValue={status ?? ""} className="field">
            <option value="">Todos</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Desde
          <input type="date" name="from" defaultValue={from} className="field" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Hasta
          <input type="date" name="to" defaultValue={to} className="field" /></label>
        <button className="btn btn-primary">Filtrar</button>
      </form>

      <p className="text-sm text-muted">{total} {total === 1 ? "cita" : "citas"}{q || status || from || to ? " con estos filtros" : ""}</p>
      <section className="space-y-3" aria-label="Resultados">
        {rows.map((a) => <AppointmentCard key={a.id} a={a} canWrite={user.permissions.has("appointments:write")} canDelete={user.permissions.has("appointments:delete")} />)}
        {!rows.length && (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
            <p className="text-sm text-muted">No hay citas con estos filtros.</p>
            <Link href="/history" className="btn btn-secondary btn-sm mt-3">Quitar filtros</Link>
          </div>
        )}
      </section>

      <Pagination page={page} pages={pages} total={total} size={PAGE} hrefFor={href} />
    </div>
  );
}
