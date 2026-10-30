"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";

export type NavLink = { href: string; label: string; short: string; icon: string };

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Navegación superior (escritorio). */
export function TopNav({ links }: { links: NavLink[] }) {
  const path = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Panel">
      {links.map((l) => {
        const on = isActive(path, l.href);
        return (
          <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${on ? "bg-brand-soft font-semibold text-brand-dark" : "text-muted hover:bg-blush hover:text-wine"}`}>
            <Icon icon={l.icon} className="h-4 w-4" />{l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Navegación inferior fija (móvil). */
export function BottomNav({ links }: { links: NavLink[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Panel (móvil)" className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface px-3 py-2 shadow-[0_-10px_30px_rgba(71,38,48,0.08)] md:hidden">
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
        {links.map((l) => {
          const on = isActive(path, l.href);
          return (
            <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined}
              className={`flex flex-col items-center gap-1 rounded-lg py-1 text-[10px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${on ? "font-semibold text-brand-dark" : "text-muted"}`}>
              <Icon icon={l.icon} className="h-5 w-5" />{l.short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
