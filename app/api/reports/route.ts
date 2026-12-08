import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";
import { NextResponse } from "next/server";

const schema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  type: z.enum(["fumée", "flammes", "gros feu"]),
  consentement: z.literal("true"),
  position_approx: z.enum(["true", "false"]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("bloque")
    .eq("id", user.id)
    .single();

  if (profile?.bloque) {
    return NextResponse.json({ error: "Compte bloqué" }, { status: 403 });
  }

  // Limite : 5 signalements par heure et par compte
  const { count, error: countError } = await supabase
    .from("reports")
    .select("*", { head: true, count: "exact" })
    .eq("user_id", user.id)
    .gte("cree_le", new Date(Date.now() - 60 * 60 * 1000).toISOString());

  if (countError) {
    return NextResponse.json({ error: "Erreur vérification limite" }, { status: 500 });
  }

  if ((count ?? 0) >= 5) {
    return NextResponse.json(
      { error: "Limite de 5 signalements par heure atteinte. Réessayez plus tard." },
      { status: 429 }
    );
  }

  const formData = await request.formData();
  const latitude = formData.get("latitude");
  const longitude = formData.get("longitude");
  const type = formData.get("type");
  const consentement = formData.get("consentement");
  const positionApprox = formData.get("position_approx");
  const photo = formData.get("photo") as File | null;

  const parsed = schema.safeParse({
    latitude,
    longitude,
    type,
    consentement,
    position_approx: positionApprox,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Données invalides" }, { status: 400 });
  }

  if (!photo) {
    return NextResponse.json({ error: "Photo requise" }, { status: 400 });
  }

  const arrayBuffer = await photo.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const fileName = `${user.id}/${crypto.randomUUID()}.jpg`;

  const { error: uploadError } = await admin.storage
    .from("report-photos")
    .upload(fileName, buffer, { contentType: "image/jpeg" });

  if (uploadError) {
    return NextResponse.json({ error: "Erreur upload photo" }, { status: 500 });
  }

  const { data: incidentId, error: rpcError } = await supabase.rpc("attach_report", {
    p_user_id: user.id,
    p_lat: parsed.data.latitude,
    p_lon: parsed.data.longitude,
    p_position_approx: parsed.data.position_approx === "true",
    p_type: parsed.data.type,
    p_photo_path: fileName,
    p_confiance: "normale",
    p_score_ia: null,
  });

  if (rpcError) {
    return NextResponse.json({ error: rpcError.message }, { status: 500 });
  }

  const { data: incident } = await supabase
    .from("incidents")
    .select("statut")
    .eq("id", incidentId)
    .single();

  return NextResponse.json({
    incident_id: incidentId,
    statut: incident?.statut ?? "non_confirme",
  });
}
