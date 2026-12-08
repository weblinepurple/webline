"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient as createAdminClient } from "@/lib/supabase/admin";

const TOUS = ["citoyen", "entreprise", "operateur"];
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans caractères ambigus

export async function genererCodeLiaison() {
  const { user } = await requireRole(TOUS, "/compte");
  const admin = createAdminClient();
  for (let essai = 0; essai < 5; essai++) {
    const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    const { error } = await admin.from("profiles").update({ code_liaison: code }).eq("id", user.id);
    if (!error) {
      revalidatePath("/compte");
      return { code };
    }
  }
  return { error: "Impossible de générer un code. Réessayez." };
}

export async function delierTelegram() {
  const { user } = await requireRole(TOUS, "/compte");
  const admin = createAdminClient();
  await admin.from("profiles").update({ messagerie_id: null, code_liaison: null }).eq("id", user.id);
  revalidatePath("/compte");
  return { ok: true };
}

export async function modifierConsentements(geoloc: boolean, photos: boolean) {
  const { user } = await requireRole(TOUS, "/compte");
  const admin = createAdminClient();
  const maj: Record<string, unknown> = { consent_geoloc: geoloc, consent_photos: photos, consent_le: new Date().toISOString() };
  // Retrait du consentement géoloc : on efface la dernière position connue
  if (!geoloc) Object.assign(maj, { derniere_position: null, position_maj: null });
  const { error } = await admin.from("profiles").update(maj).eq("id", user.id);
  revalidatePath("/compte");
  return error ? { error: error.message } : { ok: true };
}
