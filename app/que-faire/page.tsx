import Link from "next/link";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const consignes = [
  "Éloignez-vous du feu, perpendiculairement au vent ou à contre-vent, jamais dans la direction où va la fumée.",
  "Appelez le 14 (Protection civile) dès que vous êtes en sécurité.",
  "Ne tentez pas d'éteindre un feu de forêt seul.",
  "En voiture : allumez les phares, roulez lentement, ne vous arrêtez pas dans la fumée.",
  "Si vous êtes à l'intérieur : fermez portes, fenêtres et volets, bouchez les aérations avec des linges mouillés.",
  "Couvrez-vous le nez et la bouche avec un tissu humide.",
  "Ne retournez pas sur les lieux tant que les secours ne l'ont pas autorisé.",
  "Suivez toujours les instructions des services de secours : elles priment sur cette application.",
];

export default function QueFairePage() {
  return (
    <div className="space-y-5 max-w-xl mx-auto w-full p-4">
      <h1 className="text-2xl font-bold">Que faire en cas de feu ?</h1>

      {/* Lien tel: direct : aucune action préalable, l'appel part immédiatement */}
      <a
        href="tel:14"
        className="block w-full text-center py-4 rounded-xl bg-red-600 hover:bg-red-700 text-xl font-bold shadow-lg shadow-red-900/40"
      >
        📞 Appeler le 14
      </a>

      <ol className="space-y-3">
        {consignes.map((c, i) => (
          <li key={i} className="flex items-start gap-3 bg-[#1e293b] p-4 rounded-lg border border-gray-700">
            <span className="text-red-500 font-bold">{i + 1}</span>
            <p className="text-gray-200 text-sm leading-relaxed">{c}</p>
          </li>
        ))}
      </ol>

      <div className="flex gap-2">
        <Link href="/signaler" className="flex-1 text-center py-3 rounded-lg bg-[#1e293b] border border-gray-600 font-semibold">
          Signaler un feu
        </Link>
        <Link href="/zone" className="flex-1 text-center py-3 rounded-lg bg-[#1e293b] border border-gray-600 font-semibold">
          Je suis dans la zone
        </Link>
      </div>

      <DisclaimerBanner />
    </div>
  );
}
