"use client";

import { useCallback, useEffect, useState } from "react";

export type Coords = { lat: number; lon: number; precision?: number };
export type EtatGeo = "inconnu" | "recherche" | "ok" | "refuse" | "indisponible" | "erreur";

const CLE = "af_derniere_position";
const CLE_ENVOI = "af_position_envoyee";

function lireCache(): Coords | null {
  try {
    const brut = sessionStorage.getItem(CLE);
    return brut ? (JSON.parse(brut) as Coords) : null;
  } catch {
    return null;
  }
}

/**
 * Position de l'utilisateur, demandée automatiquement à l'ouverture (pas de bouton à presser).
 * Une seule lecture par ouverture : aucun suivi permanent (pas de watchPosition).
 * La position est transmise une fois par session au serveur (si connecté et consentant)
 * pour les alertes de proximité.
 */
export function useGeolocation({ auto = true }: { auto?: boolean } = {}) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [etat, setEtat] = useState<EtatGeo>("inconnu");

  const localiser = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setEtat("indisponible");
      return;
    }
    setEtat("recherche");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = { lat: pos.coords.latitude, lon: pos.coords.longitude, precision: pos.coords.accuracy };
        setCoords(c);
        setEtat("ok");
        try {
          sessionStorage.setItem(CLE, JSON.stringify(c));
          if (!sessionStorage.getItem(CLE_ENVOI)) {
            sessionStorage.setItem(CLE_ENVOI, "1");
            fetch("/api/position", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lat: c.lat, lon: c.lon }),
            }).catch(() => sessionStorage.removeItem(CLE_ENVOI));
          }
        } catch {
          /* stockage indisponible : sans conséquence */
        }
      },
      (err) => setEtat(err.code === err.PERMISSION_DENIED ? "refuse" : "erreur"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    const cache = lireCache();
    if (cache) {
      setCoords(cache);
      setEtat("ok");
    }
    if (auto) localiser();
  }, [auto, localiser]);

  return { coords, etat, localiser, setCoords };
}
