"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

/** Copia `value` al portapapeles y muestra una confirmación breve. */
export function CopyButton({ value, label = "Copiar", className = "" }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copia el texto:", value);
    }
  };

  return (
    <button type="button" onClick={copy} aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-lg border border-roseBrand-200 bg-surface px-2.5 py-1.5 text-xs font-medium text-roseBrand-800 transition-colors hover:border-roseBrand-500 focus-visible:ring-2 focus-visible:ring-roseBrand-500 focus-visible:outline-none ${className}`}>
      <Icon icon={copied ? "lucide:check" : "lucide:copy"} className={copied ? "text-teal" : "text-roseBrand-700"} />
      {copied ? "¡Copiado!" : label}
    </button>
  );
}
