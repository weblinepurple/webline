import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@/lib/supabase/admin";
import { secretDeRequete, secretValide } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Emprise de l'Algérie (ouest, sud, est, nord)
const BBOX = "-8.7,18.9,12.0,37.2";
const SOURCES = ["VIIRS_SNPP_NRT", "VIIRS_NOAA20_NRT"];

/**
 * Tâche périodique (toutes les 10-15 min, via un Cron Job Render ou pg_cron/pg_net) :
 *  1. Import des points chauds NASA FIRMS (source COMPLÉMENTAIRE, ne confirme jamais rien)
 *  2. Purge des photos de plus de 30 jours
 * Appel : GET /api/cron/tick avec `Authorization: Bearer <CRON_SECRET>` (ou ?secret=)
 */
export async function GET(request: Request) {
  if (!secretValide(secretDeRequete(request), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const admin = createAdminClient();
  const rapport: Record<string, unknown> = {};

  // 1. FIRMS
  const cle = process.env.FIRMS_MAP_KEY;
  if (!cle) {
    rapport.firms = "ignoré : FIRMS_MAP_KEY non définie";
  } else {
    let importes = 0;
    const erreurs: string[] = [];
    for (const source of SOURCES) {
      try {
        const res = await fetch(
          `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${cle}/${source}/${BBOX}/1`,
          { signal: AbortSignal.timeout(20000), cache: "no-store" }
        );
        const csv = await res.text();
        if (!res.ok || !csv.startsWith("latitude")) {
          erreurs.push(`${source}: ${csv.slice(0, 120)}`);
          continue;
        }
        const [entete, ...lignes] = csv.trim().split("\n");
        const col = entete.split(",");
        const iLat = col.indexOf("latitude");
        const iLon = col.indexOf("longitude");
        const iDate = col.indexOf("acq_date");
        const iHeure = col.indexOf("acq_time");
        const rows = lignes
          .map((l) => l.split(","))
          .filter((c) => c.length >= col.length)
          .map((c) => {
            const hhmm = c[iHeure].padStart(4, "0");
            return {
              latitude: Number(c[iLat]),
              longitude: Number(c[iLon]),
              detecte_le: `${c[iDate]}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00Z`,
              source,
            };
          })
          .filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude));
        if (rows.length) {
          const { error } = await admin
            .from("hotspots")
            .upsert(rows, { onConflict: "latitude,longitude,detecte_le", ignoreDuplicates: true });
          if (error) erreurs.push(`${source}: ${error.message}`);
          else importes += rows.length;
        }
      } catch (e) {
        erreurs.push(`${source}: ${(e as Error).message}`);
      }
    }
    const { data: maj } = await admin.rpc("refresh_firms_proche");
    rapport.firms = { lignes_recues: importes, incidents_reevalues: maj, erreurs };
  }

  // 2. Purge des photos > 30 jours
  try {
    const limite = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
    const { data: anciens } = await admin
      .from("reports")
      .select("id, photo_path")
      .lt("cree_le", limite)
      .not("photo_path", "is", null)
      .limit(500);
    const chemins = (anciens ?? []).map((r) => r.photo_path as string);
    if (chemins.length) {
      await admin.storage.from("report-photos").remove(chemins);
      await admin.from("reports").update({ photo_path: null }).in("id", (anciens ?? []).map((r) => r.id));
    }
    rapport.photos_purgees = chemins.length;
  } catch (e) {
    rapport.photos_purgees = `erreur : ${(e as Error).message}`;
  }

  return NextResponse.json({ ok: true, ...rapport });
}
