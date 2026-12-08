"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
import Button from "@/components/ui/Button";

export default function QueFairePage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);

  const handleAppeler14 = async () => {
    setLoading(true);
    await supabase.auth.signOut();
    setLoading(false);
    window.location.href = "tel:14";
  };

  const consignes = [
    "Éloignez-vous du feu, à contre-vent.",
    "Appelez le 14 (Protection civile) immédiatement.",
    "Ne tentez pas d'éteindre un feu de forêt seul.",
    "Fermez portes et fenêtres si vous êtes à l'intérieur.",
    "Couvrez-vous le nez et la bouche avec un tissu humide.",
    "Ne retournez pas sur les lieux tant que le feu n'est pas maîtrisé.",
    "Suivez les instructions des services de secours.",
    "Signalez tout nouveau départ de feu via l'app.",
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold mb-2">Que faire en cas de feu ?</h1>
      <p className="text-gray-400 mb-6">
        Consignes de sécurité pour les citoyens.
      </p>

      <div className="space-y-3">
        {consignes.map((c, i) => (
          <div key={i} className="flex items-start gap-3 bg-[#1e293b] p-4 rounded-lg border border-gray-700">
            <span className="text-red-500 font-bold mt-0.5">{i + 1}</span>
            <p className="text-gray-300 text-sm leading-relaxed">{c}</p>
          </div>
        ))}
      </div>

      <Button
        variant="danger"
        onClick={handleAppeler14}
        disabled={loading}
        className="w-full"
      >
        {loading ? "Appel en cours..." : "Appeler le 14"}
      </Button>
    </div>
  );
}
