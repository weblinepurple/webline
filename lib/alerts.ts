import "server-only";

import { createClient as createAdminClient } from "@/lib/supabase/admin";
import { sendTelegramMessage, telegramConfigure } from "@/lib/telegram";
import { directionCardinale, libelleType } from "@/lib/statuts";

type Cible = { profile_id: string; chat_id: string; distance_m: number; motif: string };

/**
 * Envoie une alerte Telegram aux comptes concernés par un incident :
 * proximité < 5 km (position récente + consentement) ou zone surveillée.
 * Les doublons sont empêchés par la contrainte unique (destinataire, incident_id) de `alerts` :
 * on « réserve » la ligne avant l'envoi.
 */
export async function sendAlerts(incidentId: string): Promise<{ envoyes: number; cibles: number }> {
  if (!telegramConfigure()) return { envoyes: 0, cibles: 0 };
  const admin = createAdminClient();

  const { data: incident } = await admin
    .from("public_incidents")
    .select("id, lat, lon, statut, nb_signalements, type_principal, vent_dir_from, vent_kmh")
    .eq("id", incidentId)
    .maybeSingle();
  if (!incident) return { envoyes: 0, cibles: 0 };

  const { data: cibles, error } = await admin.rpc("alert_targets", { p_incident_id: incidentId });
  if (error || !cibles || cibles.length === 0) return { envoyes: 0, cibles: 0 };

  const lignes = (cibles as Cible[]).map((c) => ({ destinataire: c.profile_id, incident_id: incidentId }));
  const { data: reserves } = await admin
    .from("alerts")
    .upsert(lignes, { onConflict: "destinataire,incident_id", ignoreDuplicates: true })
    .select("destinataire");
  const aEnvoyer = new Set((reserves ?? []).map((r: { destinataire: string }) => r.destinataire));

  const appUrl = (process.env.APP_URL ?? "").replace(/\/$/, "");
  let envoyes = 0;

  await Promise.all(
    (cibles as Cible[])
      .filter((c) => aEnvoyer.has(c.profile_id))
      .map(async (c) => {
        const verifie = incident.statut === "confirme";
        const entete = verifie ? "🔴 <b>Incendie confirmé</b>" : "🟠 <b>Signalement non vérifié</b>";
        const motif = c.motif.startsWith("zone:")
          ? `Dans votre zone surveillée « ${c.motif.slice(5)} »`
          : `À environ ${(c.distance_m / 1000).toFixed(1)} km de votre dernière position`;
        const vent =
          incident.vent_kmh != null
            ? `\nVent (indicatif) : ${Math.round(incident.vent_kmh)} km/h, venant du ${directionCardinale(incident.vent_dir_from)}`
            : "";
        const lien = appUrl ? `\n<a href="${appUrl}/zone">Ouvrir AlerteFeu DZ</a>` : "";
        const texte =
          `${entete}\n` +
          `${libelleType(incident.type_principal)} — ${incident.nb_signalements} signalement(s)\n` +
          `${motif}.${vent}\n` +
          `Position : ${Number(incident.lat).toFixed(4)}, ${Number(incident.lon).toFixed(4)}\n` +
          (verifie ? "" : "Signalement non vérifié : restez prudent, ne vous approchez pas.\n") +
          `En danger : appelez le 14.${lien}`;
        if (await sendTelegramMessage(c.chat_id, texte)) envoyes++;
      })
  );

  return { envoyes, cibles: cibles.length };
}

/** Quand un opérateur confirme un incident, prévient les personnes déjà alertées. */
export async function notifyConfirmation(incidentId: string): Promise<number> {
  if (!telegramConfigure()) return 0;
  const admin = createAdminClient();
  const { data: dest } = await admin.from("alerts").select("destinataire").eq("incident_id", incidentId);
  const ids = (dest ?? []).map((d: { destinataire: string }) => d.destinataire);
  if (!ids.length) return 0;
  const { data: profs } = await admin.from("profiles").select("messagerie_id, bloque").in("id", ids);
  const chats = (profs ?? [])
    .filter((p: { messagerie_id: string | null; bloque: boolean | null }) => p.messagerie_id && !p.bloque)
    .map((p: { messagerie_id: string | null }) => p.messagerie_id as string);
  let n = 0;
  for (const c of chats) {
    if (await sendTelegramMessage(c, "🔴 <b>Incendie confirmé par un opérateur</b> près de vous.\nÉloignez-vous de la zone et suivez les consignes officielles. Urgence : 14.")) n++;
  }
  return n;
}
