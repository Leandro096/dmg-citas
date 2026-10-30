"use server";

import { assertPermission } from "@/lib/auth";
import { getSlots } from "@/lib/availability";
import type { Slot } from "@/lib/booking";

/** Horarios libres de un día (solo personal con permiso para crear citas). */
export async function getAvailability(date: string, excludeId?: string, override = false): Promise<Slot[]> {
  const user = await assertPermission("appointments:write");
  return getSlots(date, excludeId, override && user.permissions.has("appointments:override")); // excludeId: al reprogramar, la propia cita no bloquea su horario
}
