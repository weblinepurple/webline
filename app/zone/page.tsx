"use client";

import dynamic from "next/dynamic";
import Button from "@/components/ui/Button";

const LeafletZoneMap = dynamic(
  () =>
    import("@/components/leaflet-zone-map").then((mod) => mod.default),
  { loading: () => <div className="h-full">Chargement...</div> }
);

export default function ZonePage() {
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
          <Button variant="danger" onClick={() => (window.location.href = "tel:14")}>
            Appeler le 14
          </Button>
          <Button
            variant="secondary"
            onClick={() => (window.location.href = "/signaler")}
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
