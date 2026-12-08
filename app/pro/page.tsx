import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProPage() {
  await requireRole(["entreprise", "operateur"]);

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-4">
      <h1 className="text-2xl font-bold mb-4">Zones surveillées</h1>
      <p className="text-gray-400">
        Dessin des zones surveillées. Accès réservé aux entreprises et opérateurs.
      </p>
    </div>
  );
}
