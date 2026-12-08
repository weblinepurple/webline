import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SignalerPage() {
  await requireRole(["citoyen", "entreprise", "operateur"]);

  return (
    <div className="min-h-screen bg-[#0f172a] text-white p-4">
      <h1 className="text-2xl font-bold mb-4">Signaler un feu</h1>
      <p className="text-gray-400">
        Formulaire de signalement avec GPS et photo. Accès réservé aux utilisateurs connectés.
      </p>
    </div>
  );
}
