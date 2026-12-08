"use client";

import dynamic from "next/dynamic";
import Button from "@/components/ui/Button";
import { useRouter } from "next/navigation";

const LeafletZoneMap = dynamic(
  () =>
    import("@/components/leaflet-zone-map").then((mod) => mod.default),
  { loading: () => <div className="h-full">Chargement...</div>, ssr: false }
);

export default function ZonePage() {
  const router = useRouter();
  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 relative">
        <LeafletZoneMap center={[36.45, 4.17]} zoom={14} />
      </div>

      <div className="p-4 bg-[#1e293b] border-t border-gray-700 space-y-3">
        <h2 className="text-lg font-bold text-white">Mode « dans la zone »</h2>
        <p className="text-xs text-orange-400">
          Tendance indicative, pas une prévision.
        </p>
        <div className="flex gap-2">
          <a
            href="tel:14"
            className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold text-center"
          >
            Appeler le 14
          </a>
          <Button
            variant="secondary"
            onClick={() => router.push("/signaler")}
          >
            Signaler
          </Button>
        </div>
        <p className="text-xs text-gray-400">
          Point de rassemblement fictif : 200 m au sud-est du feu.
        </p>
      </div>
    </div>
  );
}
