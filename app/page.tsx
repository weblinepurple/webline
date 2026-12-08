import Link from "next/link";
import { getUserAndProfile } from "@/lib/auth";
import { textes } from "@/lib/textes";
import DeconnexionButton from "@/components/deconnexion-button";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: { erreur?: string } }) {
  const { user } = await getUserAndProfile();
  const erreur = searchParams.erreur;

  if (erreur === "acces") {
    return (
      <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4">
        <h1 className="text-2xl font-bold text-red-400 mb-2">
          {textes.accueil.accesRefuse}
        </h1>
        <p className="text-gray-400 mb-6">
          Vous n&apos;avez pas les droits n&eacute;cessaires pour acc&eacute;der &agrave; cette page.
        </p>
        <Link
          href="/"
          className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-white"
        >
          Retour &agrave; l&apos;accueil
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4">
      <h1 className="text-3xl font-bold mb-2">AlerteFeu DZ</h1>
      <p className="text-lg text-gray-300 mb-8">
        Signalement de feux de for&ecirc;t, alertes en temps r&eacute;el
      </p>

      {user ? (
        <div className="space-y-3">
          <p className="text-gray-400">
            {textes.accueil.connecteComme} {user.email}
          </p>
          <DeconnexionButton />
        </div>
      ) : (
        <Link
          href="/connexion"
          className="px-6 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-semibold mb-6 transition-colors"
        >
          {textes.accueil.seConnecter}
        </Link>
      )}

      <p className="text-sm text-gray-400 mb-4">
        Tendance du vent et itin&eacute;raires : indicatifs. Les consignes officielles priment.
      </p>
      <p className="text-sm text-gray-500">
        Application en construction
      </p>
    </div>
  );
}
