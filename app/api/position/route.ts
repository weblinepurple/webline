import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createClient as createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

/** Enregistre la dernière position (ouverture de l'app) si l'utilisateur y a consenti. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, raison: "non_connecte" });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Données invalides" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin.rpc("set_user_position", {
    p_user_id: user.id,
    p_lat: parsed.data.lat,
    p_lon: parsed.data.lon,
  });
  if (error) return NextResponse.json({ error: "Erreur enregistrement position" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
