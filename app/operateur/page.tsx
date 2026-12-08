import { requireRole } from "@/lib/auth";
import { createClient as createAdminClient } from "@/lib/supabase/admin";
import OperateurDashboard, { type IncidentOp, type ReportOp, type LogOp } from "@/components/operateur-dashboard";

export const dynamic = "force-dynamic";

const FILTRES = ["actifs", "signale", "en_cours", "confirme", "rejete", "cloture", "tous"] as const;
type Filtre = (typeof FILTRES)[number];

export default async function OperateurPage({
  searchParams,
}: {
  searchParams: Promise<{ filtre?: string; id?: string }>;
}) {
  await requireRole(["operateur"], "/operateur");
  const sp = await searchParams;
  const filtre: Filtre = (FILTRES as readonly string[]).includes(sp.filtre ?? "") ? (sp.filtre as Filtre) : "actifs";

  const admin = createAdminClient();
  let q = admin.from("operator_incidents").select("*").order("derniere_activite", { ascending: false }).limit(200);
  if (filtre === "actifs") q = q.in("statut", ["signale", "en_cours", "confirme"]);
  else if (filtre !== "tous") q = q.eq("statut", filtre);
  const { data: incidents, error } = await q;

  const selectionId = sp.id ?? (incidents?.[0]?.id as string | undefined) ?? null;

  let reports: ReportOp[] = [];
  let logs: LogOp[] = [];
  if (selectionId) {
    const [{ data: reps }, { data: lg }] = await Promise.all([
      admin.from("operator_reports").select("*").eq("incident_id", selectionId).order("cree_le", { ascending: true }),
      admin
        .from("incident_status_log")
        .select("id, ancien_statut, nouveau_statut, operateur_id, cree_le")
        .eq("incident_id", selectionId)
        .order("cree_le", { ascending: false }),
    ]);
    reports = (reps ?? []) as ReportOp[];
    logs = (lg ?? []) as LogOp[];

    // Photos privées : URL signées valables 10 minutes, générées pour l'opérateur uniquement
    const chemins = reports.map((r) => r.photo_path).filter((p): p is string => !!p);
    if (chemins.length) {
      const { data: signees } = await admin.storage.from("report-photos").createSignedUrls(chemins, 600);
      const parChemin = new Map<string, string>();
      for (const s of (signees ?? []) as { path: string | null; signedUrl: string }[]) {
        if (s.path && s.signedUrl) parChemin.set(s.path, s.signedUrl);
      }
      reports = reports.map((r) => ({ ...r, photo_url: r.photo_path ? parChemin.get(r.photo_path) ?? null : null }));
    }
  }

  return (
    <OperateurDashboard
      incidents={(incidents ?? []) as IncidentOp[]}
      erreur={error ? "Impossible de charger les incidents : " + error.message : null}
      filtre={filtre}
      selectionId={selectionId}
      reports={reports}
      logs={logs}
    />
  );
}
