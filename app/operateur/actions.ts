"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireRole } from "@/lib/auth";
import { createClient as createAdminClient } from "@/lib/supabase/admin";
import { STATUTS, type Statut } from "@/lib/statuts";
import { notifyConfirmation, sendAlerts } from "@/lib/alerts";

export async function changerStatut(incidentId: string, statut: Statut) {
  const { user } = await requireRole(["operateur"], "/operateur");
  if (!STATUTS.includes(statut)) return { error: "Statut invalide" };

  const admin = createAdminClient();
  const { error } = await admin.rpc("set_incident_statut", {
    p_incident_id: incidentId,
    p_statut: statut,
    p_operateur_id: user.id,
  });
  if (error) return { error: "Échec du changement de statut : " + error.message };

  if (statut === "confirme") {
    after(async () => {
      await notifyConfirmation(incidentId);
      await sendAlerts(incidentId); // personnes proches pas encore alertées
    });
  }
  revalidatePath("/operateur");
  return { ok: true };
}

export async function changerBlocage(userId: string, bloque: boolean) {
  const { user } = await requireRole(["operateur"], "/operateur");
  if (userId === user.id) return { error: "Vous ne pouvez pas bloquer votre propre compte." };

  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ bloque }).eq("id", userId);
  if (error) return { error: "Échec : " + error.message };
  revalidatePath("/operateur");
  return { ok: true };
}
