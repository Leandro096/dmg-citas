"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

type Mode = "light" | "dark" | "system";

const OPTIONS: { mode: Mode; label: string; icon: string }[] = [
  { mode: "light", label: "Claro", icon: "lucide:sun" },
  { mode: "system", label: "Automático (según tu dispositivo)", icon: "lucide:monitor" },
  { mode: "dark", label: "Oscuro", icon: "lucide:moon" },
];

const readMode = (): Mode => {
  try {
    const t = localStorage.getItem("theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch { return "system"; }
};

const apply = (mode: Mode) => {
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
};

/** Claro, oscuro o automático. "Automático" no guarda nada y sigue al dispositivo, también si este cambia. */
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("system");

  useEffect(() => { setMode(readMode()); }, []);

  useEffect(() => {
    if (mode !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const choose = (next: Mode) => {
    setMode(next);
    try { if (next === "system") localStorage.removeItem("theme"); else localStorage.setItem("theme", next); } catch { /* sin almacenamiento */ }
    apply(next);
  };

  return (
    <div role="group" aria-label="Tema" className="flex items-center rounded-full border border-line bg-surface p-0.5">
      {OPTIONS.map((o) => (
        <button key={o.mode} type="button" aria-pressed={mode === o.mode} aria-label={o.label} title={o.label} onClick={() => choose(o.mode)}
          className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${mode === o.mode ? "bg-brand-soft text-brand-dark" : "text-muted hover:text-wine"}`}>
          <Icon icon={o.icon} className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}
