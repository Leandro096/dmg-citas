"use client";

import { useState, useTransition } from "react";
import { deleteBankAccount, saveBankAccount } from "@/app/(admin)/actions/bank-accounts";
import { Icon } from "@/components/ui/Icon";
import type { BankAccount } from "@/lib/data/types";

const field = "w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand";
const btn = "rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-rose disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none";

const EMPTY: Omit<BankAccount, "id"> = { bankName: "", holderName: "", idNumber: "", accountNumber: "", accountType: "AHORROS", currency: "DOP", notes: null, active: true };

export function BankAccountsManager({ accounts }: { accounts: BankAccount[] }) {
  const [editing, setEditing] = useState<(Omit<BankAccount, "id"> & { id?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r.ok) after?.();
      else setError(r.error ?? "Error");
    });
  };

  const set = <K extends keyof BankAccount>(k: K, v: BankAccount[K]) => setEditing((e) => (e ? { ...e, [k]: v } : e));

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {accounts.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-sm">
            <div>
              <p className="font-semibold text-ink">{a.bankName} <span className="font-normal text-muted">· {a.accountType === "AHORROS" ? "Ahorros" : "Corriente"} · {a.currency}</span></p>
              <p className="text-xs text-muted">{a.holderName} · {a.idNumber} · {a.accountNumber}</p>
              {!a.active && <p className="text-xs text-danger">Oculta para las pacientes</p>}
            </div>
            <div className="flex gap-2">
              <button className={btn} onClick={() => setEditing(a)}>Editar</button>
              <button className={`${btn} text-danger`} disabled={pending}
                onClick={() => window.confirm(`¿Eliminar la cuenta de ${a.bankName}?`) && run(() => deleteBankAccount(a.id))}>Eliminar</button>
            </div>
          </li>
        ))}
        {!accounts.length && <li className="text-sm text-muted">Aún no hay cuentas. Agrega al menos una para que las pacientes puedan pagar la reserva.</li>}
      </ul>

      {editing ? (
        <form className="grid gap-2.5 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2" noValidate
          onSubmit={(e) => { e.preventDefault(); run(() => saveBankAccount(editing), () => setEditing(null)); }}>
          <input aria-label="Banco" placeholder="Banco" value={editing.bankName} onChange={(e) => set("bankName", e.target.value)} className={field} />
          <input aria-label="Titular" placeholder="Titular de la cuenta" value={editing.holderName} onChange={(e) => set("holderName", e.target.value)} className={field} />
          <input aria-label="Cédula o RNC" placeholder="Cédula / RNC" value={editing.idNumber} onChange={(e) => set("idNumber", e.target.value)} className={field} />
          <input aria-label="Número de cuenta" placeholder="Número de cuenta" value={editing.accountNumber} onChange={(e) => set("accountNumber", e.target.value)} className={field} />
          <select aria-label="Tipo de cuenta" value={editing.accountType} onChange={(e) => set("accountType", e.target.value as BankAccount["accountType"])} className={field}>
            <option value="AHORROS">Ahorros</option><option value="CORRIENTE">Corriente</option>
          </select>
          <select aria-label="Moneda" value={editing.currency} onChange={(e) => set("currency", e.target.value as BankAccount["currency"])} className={field}>
            <option value="DOP">Pesos (DOP)</option><option value="USD">Dólares (USD)</option>
          </select>
          <input aria-label="Notas" placeholder="Notas (opcional)" value={editing.notes ?? ""} onChange={(e) => set("notes", e.target.value)} className={`${field} sm:col-span-2`} />
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={editing.active} onChange={(e) => set("active", e.target.checked)} /> Visible para las pacientes
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={pending} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none">Guardar</button>
            <button type="button" className={btn} onClick={() => { setEditing(null); setError(null); }}>Cancelar</button>
          </div>
        </form>
      ) : (
        <button className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none" onClick={() => setEditing({ ...EMPTY })}>
          <Icon icon="lucide:plus" /> Agregar cuenta
        </button>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
