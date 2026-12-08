import { requireRole } from "@/lib/auth";
import { createClient as createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function ProPage() {
  const { user } = await requireRole(["entreprise", "operateur"], "/pro");
  const admin = createAdminClient();
  const { data: zones } = await admin.from("watch_zones").select("id, nom, tampon_km").eq("proprietaire", user.id);

  return (
    <div className="max-w-xl mx-auto w-full p-4 space-y-4">
      <h1 className="text-2xl font-bold">Zones surveillées</h1>
      <p className="text-sm text-amber-300">
        Fonctionnalité secondaire, non finalisée : le dessin des zones sur la carte n&apos;est pas encore disponible dans
        l&apos;interface. Les zones existantes (créées par un opérateur dans Supabase) sont déjà prises en compte pour les alertes
        Telegram.
      </p>
      <div className="bg-[#1e293b] border border-gray-700 rounded-xl p-4">
        <h2 className="font-semibold mb-2">Vos zones</h2>
        {zones && zones.length ? (
          <ul className="text-sm space-y-1">
            {zones.map((z) => (
              <li key={z.id}>
                {z.nom ?? "Sans nom"} — tampon {z.tampon_km ?? 10} km
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-400">Aucune zone enregistrée.</p>
        )}
      </div>
    </div>
  );
}
