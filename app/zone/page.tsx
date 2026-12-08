"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useGeolocation } from "@/lib/use-geolocation";
import { directionCardinale, distanceM, libelleStatut, libelleType } from "@/lib/statuts";
import type { IncidentCarte } from "@/components/leaflet-map";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const LeafletMap = dynamic(() => import("@/components/leaflet-map"), {
  ssr: false,
  loading: () => <div className="h-full flex items-center justify-center text-gray-400 text-sm">Chargement…</div>,
});

/** Cap (0-360°) du point a vers le point b */
function cap(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r);
  return ((Math.atan2(y, x) / r) + 360) % 360;
}
const ecart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

export default function ZonePage() {
  const { coords, etat, localiser } = useGeolocation();
  const [incidents, setIncidents] = useState<IncidentCarte[]>([]);
  const [vent, setVent] = useState<{ dirFrom: number; kmh: number } | null>(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    createClient()
      .from("public_incidents")
      .select("*")
      .then(({ data }) => {
        setIncidents((data ?? []) as IncidentCarte[]);
        setChargement(false);
      });
  }, []);

  const proche = useMemo(() => {
    if (!coords || !incidents.length) return null;
    return incidents
      .map((i) => ({ i, d: distanceM(coords, i) }))
      .sort((a, b) => a.d - b.d)[0];
  }, [coords, incidents]);

  // Vent réel (Open-Meteo, appel direct depuis le navigateur) au niveau de l'incident le plus proche
  useEffect(() => {
    const p = proche?.i ?? coords;
    if (!p) return;
    const ctrl = new AbortController();
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(3)}&longitude=${p.lon.toFixed(3)}&current=wind_speed_10m,wind_direction_10m`,
      { signal: ctrl.signal }
    )
      .then((r) => r.json())
      .then((d) => {
        if (typeof d?.current?.wind_speed_10m === "number")
          setVent({ kmh: d.current.wind_speed_10m, dirFrom: d.current.wind_direction_10m });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [proche?.i, coords]);

  // Conseil INDICATIF : s'éloigner du feu sans aller dans le sens où le vent pousse le feu
  const conseil = useMemo(() => {
    if (!coords || !proche) return null;
    const fuite = cap(proche.i, coords); // direction feu -> moi
    if (!vent) return `Éloignez-vous vers le ${directionCardinale(fuite)} (direction opposée au feu).`;
    const versOuVaLeFeu = (vent.dirFrom + 180) % 360;
    if (ecart(fuite, versOuVaLeFeu) < 60) {
      const p1 = (versOuVaLeFeu + 90) % 360;
      const p2 = (versOuVaLeFeu + 270) % 360;
      const choix = ecart(p1, fuite) < ecart(p2, fuite) ? p1 : p2;
      return `Le vent pousse le feu vers vous : déplacez-vous plutôt vers le ${directionCardinale(choix)} (perpendiculairement au vent).`;
    }
    return `Éloignez-vous vers le ${directionCardinale(fuite)}, vous êtes hors de l'axe principal du vent.`;
  }, [coords, proche, vent]);

  return (
    <div className="flex-1 flex flex-col">
      <div className="relative h-[45vh] min-h-64">
        <LeafletMap
          incidents={incidents}
          center={coords ? [coords.lat, coords.lon] : [36.4, 3.8]}
          zoom={coords ? 12 : 7}
          maPosition={coords}
          rayonM={coords ? 5000 : undefined}
          suivreMaPosition
        />
      </div>

      <div className="p-4 space-y-3 max-w-xl w-full mx-auto">
        <h1 className="text-xl font-bold">Je suis dans la zone</h1>

        {etat === "refuse" || etat === "indisponible" ? (
          <div className="bg-amber-500/15 border border-amber-500/40 rounded-lg p-3 text-sm">
            Position indisponible : impossible de calculer la distance au feu.
            <button onClick={localiser} className="ml-2 underline">Réessayer</button>
          </div>
        ) : !coords ? (
          <p className="text-sm text-gray-400 animate-pulse">Recherche de votre position…</p>
        ) : chargement ? (
          <p className="text-sm text-gray-400">Chargement des signalements…</p>
        ) : !proche ? (
          <p className="text-sm text-green-400">Aucun signalement actif connu.</p>
        ) : (
          <div className={`rounded-lg p-4 border ${proche.d < 5000 ? "bg-red-600/15 border-red-600/40" : "bg-[#1e293b] border-gray-700"}`}>
            <p className="font-semibold">
              {libelleType(proche.i.type_principal)} à {(proche.d / 1000).toFixed(1)} km, direction{" "}
              {directionCardinale(cap(coords, proche.i))}
            </p>
            <p className="text-xs text-gray-300 mt-1">
              {libelleStatut(proche.i.statut)} · {proche.i.nb_signalements} signalement(s)
            </p>
            <p className="text-xs text-gray-300 mt-1">
              {vent
                ? `Vent : ${Math.round(vent.kmh)} km/h, venant du ${directionCardinale(vent.dirFrom)} (indicatif)`
                : "Vent non disponible"}
            </p>
            {conseil && (
              <p className="text-sm mt-3 text-orange-200">
                <b>Tendance indicative, pas une garantie :</b> {conseil} Suivez en priorité les consignes des secours.
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <a href="tel:14" className="flex-1 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-bold text-center">📞 Appeler le 14</a>
          <Link href="/signaler" className="flex-1 py-3 bg-[#1e293b] border border-gray-600 rounded-lg font-semibold text-center">
            Signaler
          </Link>
        </div>
        <DisclaimerBanner />
      </div>
    </div>
  );
}
