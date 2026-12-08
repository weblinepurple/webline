"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useGeolocation } from "@/lib/use-geolocation";
import { distanceM, libelleStatut, libelleType, STATUT_COULEUR, type Statut } from "@/lib/statuts";
import type { HotspotCarte, IncidentCarte } from "@/components/leaflet-map";

const LeafletMap = dynamic(() => import("@/components/leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center text-gray-400">Chargement de la carte…</div>
  ),
});

const CENTRE_ALGERIE_NORD: [number, number] = [36.4, 3.8];

export default function CarteFeu() {
  const [incidents, setIncidents] = useState<IncidentCarte[]>([]);
  const [hotspots, setHotspots] = useState<HotspotCarte[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [liste, setListe] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const [direct, setDirect] = useState(false);
  const { coords, etat } = useGeolocation();
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);

  const charger = useCallback(async () => {
    const supabase = createClient();
    const [incRes, hsRes] = await Promise.all([
      supabase.from("public_incidents").select("*").order("derniere_activite", { ascending: false }),
      supabase.from("public_hotspots").select("*"),
    ]);
    if (incRes.error) {
      setErreur("Impossible de charger les signalements. Vérifiez votre connexion.");
    } else {
      setErreur(null);
      setIncidents((incRes.data ?? []) as IncidentCarte[]);
    }
    if (!hsRes.error) setHotspots((hsRes.data ?? []) as HotspotCarte[]);
    setChargement(false);
  }, []);

  useEffect(() => {
    charger();
    // Temps réel : tout changement sur incidents déclenche un rechargement (anti-rebond 500 ms)
    const supabase = createClient();
    const canal = supabase
      .channel("carte-incidents")
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, () => {
        if (minuterie.current) clearTimeout(minuterie.current);
        minuterie.current = setTimeout(charger, 500);
      })
      .subscribe((status) => setDirect(status === "SUBSCRIBED"));
    // Filet de sécurité si le temps réel est coupé
    const intervalle = setInterval(charger, 60000);
    return () => {
      supabase.removeChannel(canal);
      clearInterval(intervalle);
      if (minuterie.current) clearTimeout(minuterie.current);
    };
  }, [charger]);

  const proches = coords
    ? incidents.filter((i) => distanceM(coords, i) <= 5000).length
    : 0;

  return (
    <div className="relative flex-1 min-h-[60vh]">
      <div className="absolute inset-0">
        <LeafletMap
          incidents={incidents}
          hotspots={hotspots}
          center={CENTRE_ALGERIE_NORD}
          zoom={7}
          maPosition={coords}
          rayonM={coords ? 5000 : undefined}
          suivreMaPosition
          selectionId={selection}
          onSelect={setSelection}
        />
      </div>

      {/* Bandeau d'état */}
      <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-col gap-2 pointer-events-none">
        <div className="pointer-events-auto self-start bg-[#0f172a]/90 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-200 shadow">
          {chargement ? (
            "Chargement des signalements…"
          ) : erreur ? (
            <span className="text-red-400">{erreur}</span>
          ) : (
            <>
              <span className="font-semibold">{incidents.length}</span> signalement(s) actif(s)
              {coords && (
                <>
                  {" · "}
                  <span className={proches > 0 ? "text-orange-400 font-semibold" : ""}>{proches} à moins de 5 km</span>
                </>
              )}
              <span className={`ml-2 inline-block w-2 h-2 rounded-full ${direct ? "bg-green-500" : "bg-gray-500"}`} title={direct ? "Temps réel actif" : "Temps réel inactif"} />
            </>
          )}
        </div>
        {(etat === "refuse" || etat === "indisponible") && (
          <div className="pointer-events-auto self-start bg-amber-500/15 border border-amber-500/40 rounded-lg px-3 py-2 text-xs text-amber-100">
            Position non disponible : la carte n&apos;est pas centrée sur vous. Vous pourrez placer le point à la main pour signaler.
          </div>
        )}
      </div>

      {/* Légende */}
      <div className="absolute bottom-24 left-3 z-[1000] bg-[#0f172a]/90 border border-gray-700 rounded-lg p-2 text-[11px] text-gray-200 space-y-1 shadow">
        <Legende cls="af-marker-signale" texte="Signalé (non vérifié)" />
        <Legende cls="af-marker-en_cours" texte="En cours de traitement" />
        <Legende cls="af-marker-confirme" texte="Confirmé par opérateur" />
        <Legende cls="af-marker-hotspot" texte="Point chaud satellite" />
        <Legende cls="af-marker-moi" texte="Vous (rayon 5 km)" />
      </div>

      {/* Actions */}
      <div className="absolute bottom-4 left-3 right-3 z-[1000] flex gap-2">
        <Link
          href="/signaler"
          className="flex-1 py-4 rounded-xl bg-red-600 hover:bg-red-700 text-center font-bold text-lg shadow-lg shadow-red-900/40"
        >
          🔥 Signaler un feu
        </Link>
        <button
          onClick={() => setListe((v) => !v)}
          className="px-4 rounded-xl bg-[#1e293b] border border-gray-600 font-semibold"
          aria-expanded={liste}
        >
          {liste ? "Carte" : "Liste"}
        </button>
      </div>

      {liste && (
        <div className="absolute inset-x-0 bottom-0 top-1/3 z-[1050] bg-[#0f172a] border-t border-gray-700 rounded-t-2xl overflow-y-auto p-4 pb-24">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold">Signalements actifs</h2>
            <button onClick={() => setListe(false)} className="text-sm text-gray-400">Fermer ✕</button>
          </div>
          {incidents.length === 0 && <p className="text-sm text-gray-400">Aucun signalement actif pour le moment.</p>}
          <ul className="space-y-2">
            {incidents.map((i) => (
              <li key={i.id}>
                <button
                  className="w-full text-left bg-[#1e293b] border border-gray-700 rounded-lg p-3"
                  onClick={() => {
                    setSelection(i.id);
                    setListe(false);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {i.demo && <span className="text-violet-400">[DÉMO] </span>}
                      {libelleType(i.type_principal)}
                    </span>
                    <span className={`text-[11px] px-2 py-0.5 rounded ${STATUT_COULEUR[i.statut as Statut] ?? ""}`}>
                      {libelleStatut(i.statut)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    {i.nb_signalements} signalement(s) · {new Date(i.derniere_activite ?? i.cree_le).toLocaleString("fr-FR")}
                    {coords && ` · ${(distanceM(coords, i) / 1000).toFixed(1)} km`}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Legende({ cls, texte }: { cls: string; texte: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`af-marker ${cls} inline-block`} style={{ width: 10, height: 10, boxShadow: "none", borderWidth: 1 }} />
      <span>{texte}</span>
    </div>
  );
}
