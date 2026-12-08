import { NextResponse, after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@/lib/supabase/admin";
import { TYPES_SIGNALEMENT } from "@/lib/statuts";
import { getWind } from "@/lib/wind";
import { sendAlerts } from "@/lib/alerts";

export const runtime = "nodejs";

const LIMITE_PAR_HEURE = 5;
const TAILLE_MAX_PHOTO = 8 * 1024 * 1024; // 8 Mo (la photo est réduite côté client à ~1280 px)

const schema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  type: z.enum(TYPES_SIGNALEMENT),
  consentement: z.literal("true"),
  position_approx: z.enum(["true", "false"]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Vous devez être connecté pour signaler un feu." }, { status: 401 });
  }

  // Toutes les opérations sensibles passent par la clé service, après vérification de l'identité
  const admin = createAdminClient();

  const { data: profile } = await admin.from("profiles").select("bloque").eq("id", user.id).single();
  if (profile?.bloque) {
    return NextResponse.json({ error: "Compte bloqué. Contactez l'opérateur." }, { status: 403 });
  }

  const { count, error: countError } = await admin
    .from("reports")
    .select("id", { head: true, count: "exact" })
    .eq("user_id", user.id)
    .gte("cree_le", new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (countError) {
    return NextResponse.json({ error: "Erreur lors de la vérification du quota." }, { status: 500 });
  }
  if ((count ?? 0) >= LIMITE_PAR_HEURE) {
    return NextResponse.json(
      { error: `Limite de ${LIMITE_PAR_HEURE} signalements par heure atteinte. Réessayez plus tard.` },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const parsed = schema.safeParse({
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
    type: formData.get("type"),
    consentement: formData.get("consentement"),
    position_approx: formData.get("position_approx"),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Données invalides : " + parsed.error.issues.map((i) => i.path.join(".")).join(", ") },
      { status: 400 }
    );
  }

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) {
    return NextResponse.json({ error: "Une photo est requise." }, { status: 400 });
  }
  if (!photo.type.startsWith("image/")) {
    return NextResponse.json({ error: "Le fichier doit être une image." }, { status: 400 });
  }
  if (photo.size > TAILLE_MAX_PHOTO) {
    return NextResponse.json({ error: "Photo trop volumineuse (8 Mo max)." }, { status: 413 });
  }

  // Upload dans le bucket PRIVÉ report-photos/<user_id>/<uuid>.<ext>
  const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
  const fileName = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await photo.arrayBuffer());
  const { error: uploadError } = await admin.storage
    .from("report-photos")
    .upload(fileName, buffer, { contentType: photo.type || "image/jpeg" });
  if (uploadError) {
    return NextResponse.json({ error: "Erreur lors de l'envoi de la photo." }, { status: 500 });
  }

  const { latitude, longitude, type } = parsed.data;
  const { data: incidentId, error: rpcError } = await admin.rpc("attach_report", {
    p_user_id: user.id,
    p_lat: latitude,
    p_lon: longitude,
    p_position_approx: parsed.data.position_approx === "true",
    p_type: type,
    p_photo_path: fileName,
    p_confiance: "normale",
    p_score_ia: null,
  });
  if (rpcError || !incidentId) {
    await admin.storage.from("report-photos").remove([fileName]);
    return NextResponse.json({ error: "Erreur d'enregistrement du signalement." }, { status: 500 });
  }

  const { data: incident } = await admin
    .from("incidents")
    .select("statut, nb_signalements, vent_kmh")
    .eq("id", incidentId)
    .single();

  // Après la réponse : vent indicatif (Open-Meteo) puis alertes Telegram.
  // Rien de tout cela ne peut faire échouer le signalement.
  after(async () => {
    try {
      if (incident && incident.vent_kmh == null) {
        const vent = await getWind(latitude, longitude);
        if (vent) {
          await admin.from("incidents").update({ vent_dir_from: vent.dirFrom, vent_kmh: vent.kmh }).eq("id", incidentId);
        }
      }
      // Position du signaleur = position récente (utile pour ses futures alertes)
      await admin.rpc("set_user_position", { p_user_id: user.id, p_lat: latitude, p_lon: longitude });
      await sendAlerts(incidentId as string);
    } catch (e) {
      console.error("[reports] post-traitement", e);
    }
  });

  return NextResponse.json({
    incident_id: incidentId,
    statut: incident?.statut ?? "signale",
    nb_signalements: incident?.nb_signalements ?? 1,
  });
}
