import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function OperateurPage() {
  await requireRole(["operateur"]);

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-4">
      <h1 className="text-2xl font-bold mb-4">Tableau de bord opérateur</h1>
      <p className="text-gray-400">
        Liste en temps réel des incidents. Accès réservé aux opérateurs.
      </p>
    </div>
  );
}
