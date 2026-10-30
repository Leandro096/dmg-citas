import Link from "next/link";
import { redirect } from "next/navigation";
import { BottomNav, TopNav, type NavLink } from "@/components/admin/AdminNav";
import { Icon } from "@/components/ui/Icon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSessionUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";
import { DOCTOR } from "@/lib/booking";
import { isMock } from "@/lib/mode";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const links: (NavLink & { show: boolean })[] = [
    { href: "/dashboard", label: "Citas", short: "Citas", icon: "lucide:calendar-days", show: user.permissions.has("appointments:read") },
    { href: "/patients", label: "Pacientes", short: "Pacientes", icon: "lucide:users", show: user.permissions.has("patients:read") },
    { href: "/history", label: "Historial", short: "Historial", icon: "lucide:history", show: user.permissions.has("appointments:read") },
    { href: "/settings", label: "Configuración", short: "Ajustes", icon: "lucide:settings-2", show: user.permissions.has("settings:manage") },
  ];
  const mobile = links.filter((l) => l.show); // Citas · Pacientes · Historial · Ajustes
  const order = ["/dashboard", "/history", "/patients", "/settings"]; // escritorio: Citas · Historial · Pacientes · Configuración
  const desktop = [...mobile].sort((x, y) => order.indexOf(x.href) - order.indexOf(y.href));

  return (
    <div className="admin min-h-screen bg-cream text-ink">
      {isMock() && (
        <p className="bg-brand px-4 py-2 text-center text-[11px] text-white sm:text-xs">
          <span className="font-medium">Modo demo</span><span className="opacity-80"> · datos de ejemplo en memoria (se reinician al reiniciar el servidor)</span>
        </p>
      )}
      <header className="sticky top-0 z-40 border-b border-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex items-center gap-3 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-soft" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" className="-rotate-90">
                <circle cx="11" cy="11" r="8" stroke="var(--color-brand)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="30 50" />
                <circle cx="11" cy="11" r="8" stroke="var(--color-teal)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="12 50" strokeDashoffset="-34" />
              </svg>
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-semibold">{DOCTOR.name}</span>
              <span className="block text-[11px] text-muted">Gestión de consultas</span>
            </span>
          </Link>
          <TopNav links={desktop} />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <span className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs font-medium sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />{user.fullName} · {user.role}
            </span>
            <form action={logout}>
              <button title="Salir" aria-label="Salir" className="rounded-lg p-2 text-muted transition-colors hover:bg-blush hover:text-wine focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none">
                <Icon icon="lucide:log-out" className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-7 pb-28 sm:px-6 md:pb-10 lg:px-8 lg:py-9">{children}</main>
      <BottomNav links={mobile} />
    </div>
  );
}
