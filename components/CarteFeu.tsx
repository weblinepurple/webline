"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const LeafletMap = dynamic(
  () =>
    import("@/components/leaflet-map").then((mod) => mod.default),
  { loading: () => <div className="h-full">Chargement de la carte...</div> }
);

interface Incident {
  id: string;
  centre: { lat: number; lng: number };
  statut: string;
  nb_signalements: number;
  cree_le: string;
}

interface Hotspot {
  id: number;
  latitude: number;
  longitude: number;
  detecte_le: string;
}

export default function CarteFeu() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    const loadData = async () => {
      try {
        const [incRes, hsRes] = await Promise.all([
          supabase.from("public_incidents").select("*"),
          supabase.from("hotspots").select("*"),
        ]);

        if (incRes.error) throw incRes.error;
        if (hsRes.error) throw hsRes.error;

        setIncidents((incRes.data || []) as Incident[]);
        setHotspots((hsRes.data || []) as Hotspot[]);
      } catch {
        setError("Impossible de charger les données de la carte.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  if (loading) return <div className="h-full flex items-center justify-center">Chargement...</div>;
  if (error) return <div className="h-full flex items-center justify-center p-4 text-red-400">{error}</div>;
  if (incidents.length === 0 && hotspots.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400">
        Aucun feu confirmé pour le moment.
      </div>
    );
  }

  return (
    <div className="h-full w-full">
      <LeafletMap
        incidents={incidents}
        hotspots={hotspots}
        center={[36.7, 4.2]}
        zoom={7}
      />
    </div>
  );
}
