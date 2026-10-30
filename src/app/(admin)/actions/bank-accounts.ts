"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertPermission } from "@/lib/auth";
import { db } from "@/lib/data";

type Result = { ok: true } | { ok: false; error: string };

const accountSchema = z.object({
  id: z.uuid().optional(),
  bankName: z.string().trim().min(2, "Indica el banco").max(100),
  holderName: z.string().trim().min(2, "Indica el titular").max(150),
  idNumber: z.string().trim().min(5, "Indica la cédula o RNC").max(30),
  accountNumber: z.string().trim().min(5, "Indica el número de cuenta").max(40),
  accountType: z.enum(["AHORROS", "CORRIENTE"]),
  currency: z.enum(["DOP", "USD"]),
  notes: z.string().trim().max(300).nullable(),
  active: z.boolean(),
});

export type BankAccountFormInput = z.input<typeof accountSchema>;

export async function saveBankAccount(input: BankAccountFormInput): Promise<Result> {
  await assertPermission("settings:manage");
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const { notes, ...rest } = parsed.data;
  if (!(await db().saveBankAccount({ ...rest, notes: notes || null }))) return { ok: false, error: "No se pudo guardar la cuenta." };
  revalidatePath("/settings");
  return { ok: true };
}

export async function deleteBankAccount(id: string): Promise<Result> {
  await assertPermission("settings:manage");
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Cuenta inválida." };
  if (!(await db().deleteBankAccount(id))) return { ok: false, error: "No se pudo eliminar la cuenta." };
  revalidatePath("/settings");
  return { ok: true };
}
