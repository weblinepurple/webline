import Link from "next/link";
import CarteFeu from "@/components/CarteFeu";
import { textes } from "@/lib/textes";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { erreur } = await searchParams;

  if (erreur === "acces") {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-red-400 mb-2">{textes.accueil.accesRefuse}</h1>
        <p className="text-gray-400 mb-6">Vous n&apos;avez pas les droits nécessaires pour accéder à cette page.</p>
        <Link href="/" className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-white">
          Retour à la carte
        </Link>
      </div>
    );
  }

  return <CarteFeu />;
}
