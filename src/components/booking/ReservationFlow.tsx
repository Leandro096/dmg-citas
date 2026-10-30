"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitDetails, submitPayment } from "@/app/(public)/actions/reservation";
import { CopyButton } from "@/components/ui/CopyButton";
import { Icon } from "@/components/ui/Icon";
import { money } from "@/lib/booking";
import type { BankAccount, CardLinks } from "@/lib/data/types";

const field = "field";
const primary = "btn btn-primary w-full";
const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/heic";

function FilePicker({ name, multiple, title, hint, onNames }: { name: string; multiple?: boolean; title: string; hint: string; onNames: (n: string[]) => void }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-roseBrand-200 bg-white p-6 text-center text-sm text-roseBrand-800 transition-colors hover:border-roseBrand-600 focus-within:ring-2 focus-within:ring-roseBrand-600">
      <Icon icon="lucide:upload-cloud" className="text-3xl text-roseBrand-700" />
      <span className="font-medium">{title}</span>
      <span className="text-xs text-roseBrand-800/75">{hint}</span>
      <input name={name} type="file" multiple={multiple} accept={ACCEPT} className="sr-only" onChange={(e) => onNames([...(e.target.files ?? [])].map((f) => f.name))} />
    </label>
  );
}

const Names = ({ names }: { names: string[] }) =>
  names.length > 0 && (
    <ul className="space-y-1 text-xs text-roseBrand-800">
      {names.map((n) => <li key={n} className="flex items-center gap-1.5"><Icon icon="lucide:file" className="text-roseBrand-700" />{n}</li>)}
    </ul>
  );

/** Paso 1: motivo, objetivo y analíticas recientes (opcionales). */
export function DetailsForm({ token }: { token: string }) {
  const router = useRouter();
  const [names, setNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = await submitDetails(token, fd);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="r-reason" className="mb-1 block text-sm font-medium text-roseBrand-900">Motivo de la consulta</label>
        <textarea id="r-reason" name="mainReason" rows={3} required className={field} placeholder="¿Qué te gustaría trabajar o resolver?" />
      </div>
      <div>
        <label htmlFor="r-goals" className="mb-1 block text-sm font-medium text-roseBrand-900">Objetivo con el acompañamiento <span className="font-normal text-roseBrand-800/75">(opcional)</span></label>
        <textarea id="r-goals" name="goals" rows={2} className={field} placeholder="¿Qué esperas lograr?" />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium text-roseBrand-900">Analíticas recientes <span className="font-normal text-roseBrand-800/75">(si las tienes)</span></p>
        <FilePicker name="files" multiple title="Toca para elegir tus estudios" hint="PDF, JPG, PNG, WEBP o HEIC · máx. 3 archivos de 10 MB" onNames={setNames} />
        <Names names={names} />
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className={primary}>
        <Icon icon={pending ? "lucide:loader-2" : "lucide:arrow-right"} className={pending ? "animate-spin" : ""} />
        {pending ? "Guardando…" : "Continuar al pago"}
      </button>
    </form>
  );
}

/** Un dato de la cuenta: al tocarlo se copia al portapapeles. */
function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("Copia el texto:", value);
    }
  };
  return (
    <button type="button" onClick={copy} aria-label={`Copiar ${label}: ${value}`}
      className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-roseBrand-100 focus-visible:ring-2 focus-visible:ring-roseBrand-500 focus-visible:outline-none">
      <span>
        <span className="block text-xs text-roseBrand-800/75">{label}</span>
        <span className="block text-sm font-medium text-roseBrand-900">{value}</span>
      </span>
      <span className={`flex shrink-0 items-center gap-1 text-xs ${copied ? "text-teal" : "text-roseBrand-700"}`}>
        <Icon icon={copied ? "lucide:check" : "lucide:copy"} />{copied ? "Copiado" : "Copiar"}
      </span>
    </button>
  );
}

const TYPE_LABEL = { AHORROS: "Ahorros", CORRIENTE: "Corriente" } as const;
const CURRENCY_LABEL = { DOP: "Pesos dominicanos (DOP)", USD: "Dólares (USD)" } as const;

function CardLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="btn btn-secondary">
      <Icon icon="lucide:credit-card" className="text-roseBrand-700" />{label}
    </a>
  );
}

/** Paso 2: cuentas bancarias (cada dato se copia con un toque) + comprobante de la reserva. */
export function PaymentPanel({ token, amount, banks, cardLinks, rejected }: { token: string; amount: number; banks: BankAccount[]; cardLinks: CardLinks; rejected: { note: string | null } | null }) {
  const router = useRouter();
  const [names, setNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const res = await submitPayment(token, fd);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
  };

  return (
    <div className="space-y-5">
      {rejected && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="flex items-center gap-1.5 font-semibold"><Icon icon="lucide:circle-alert" /> No pudimos verificar tu comprobante</p>
          {rejected.note && <p className="mt-1">{rejected.note}</p>}
          <p className="mt-1">Revisa los datos de la transferencia y sube el comprobante correcto abajo.</p>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-roseBrand-100 p-4">
        <div>
          <p className="text-sm text-roseBrand-800/75">Reserva a pagar</p>
          <p className="text-2xl font-semibold text-roseBrand-900">{money(amount)}</p>
        </div>
        <CopyButton value={String(amount)} label="Copiar monto" />
      </div>

      <section className="space-y-3" aria-label="Cuentas bancarias">
        <h2 className="text-lg text-roseBrand-900">Transfiere a una de estas cuentas</h2>
        <p className="text-xs text-roseBrand-800/75">Toca cada dato para copiarlo.</p>
        {banks.length ? banks.map((b) => (
          <article key={b.id} className="rounded-2xl border border-roseBrand-200/60 bg-white p-3">
            <h3 className="mb-1 flex items-center gap-2 px-2 font-sans text-sm font-semibold text-roseBrand-900"><Icon icon="lucide:landmark" className="text-roseBrand-700" />{b.bankName}</h3>
            <CopyField label="Banco" value={b.bankName} />
            <CopyField label="Titular" value={b.holderName} />
            <CopyField label="Cédula / RNC" value={b.idNumber} />
            <CopyField label="Número de cuenta" value={b.accountNumber} />
            <CopyField label="Tipo de cuenta" value={TYPE_LABEL[b.accountType]} />
            <CopyField label="Moneda" value={CURRENCY_LABEL[b.currency]} />
            {b.notes && <p className="px-2 pt-1 text-xs text-roseBrand-800/80">{b.notes}</p>}
          </article>
        )) : <p className="text-sm text-red-700">Aún no hay cuentas disponibles. Escríbenos por WhatsApp para recibir los datos de pago.</p>}
      </section>

      {(cardLinks.reservation || cardLinks.full) && (
        <section className="space-y-3" aria-label="Pago con tarjeta">
          <h2 className="text-lg text-roseBrand-900">O paga con tarjeta</h2>
          <p className="text-xs text-roseBrand-800/75">Se abre en una página segura de pago (el enlace vence en 24 horas). Al terminar, vuelve aquí y sube la captura del pago.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {cardLinks.reservation && <CardLink href={cardLinks.reservation} label="Pagar la reserva" />}
            {cardLinks.full && <CardLink href={cardLinks.full} label="Pagar la consulta completa" />}
          </div>
        </section>
      )}

      <form onSubmit={submit} className="space-y-3">
        <h2 className="text-lg text-roseBrand-900">Sube tu comprobante</h2>
        <p className="text-xs text-roseBrand-800/75">Con el comprobante tu cita queda <strong>confirmada condicionalmente</strong> hasta que nuestro personal autorizado valide tu pago.</p>
        <FilePicker name="receipt" title="Toca para subir la captura del pago" hint="Imagen o PDF · máx. 10 MB" onNames={setNames} />
        <Names names={names} />
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={pending || !names.length} className={primary}>
          <Icon icon={pending ? "lucide:loader-2" : "lucide:badge-check"} className={pending ? "animate-spin" : ""} />
          {pending ? "Enviando…" : rejected ? "Enviar nuevo comprobante" : "Enviar comprobante"}
        </button>
      </form>
    </div>
  );
}
