"use client";

// ⚠️ Ce module importe Leaflet (accès à `window`) : ne l'importer QUE via next/dynamic avec ssr:false.
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import * as L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { directionCardinale, libelleStatut, libelleType } from "@/lib/statuts";

export type IncidentCarte = {
  id: string;
  lat: number;
  lon: number;
  statut: string;
  nb_signalements: number;
  cree_le: string;
  derniere_activite?: string;
  type_principal?: string | null;
  firms_proche?: boolean | null;
  vent_dir_from?: number | null;
  vent_kmh?: number | null;
  demo?: boolean | null;
};

export type HotspotCarte = { id: number; lat: number; lon: number; detecte_le: string };

interface LeafletMapProps {
  incidents: IncidentCarte[];
  hotspots?: HotspotCarte[];
  center: [number, number];
  zoom: number;
  maPosition?: { lat: number; lon: number } | null;
  /** Rayon (m) dessiné autour de ma position */
  rayonM?: number;
  selectionId?: string | null;
  onSelect?: (id: string) => void;
  /** Recentrer la carte quand ma position arrive */
  suivreMaPosition?: boolean;
  onMapClick?: (lat: number, lon: number) => void;
  pointManuel?: { lat: number; lon: number } | null;
}

const icones: Record<string, L.DivIcon> = {};
function icone(cls: string, taille = 18): L.DivIcon {
  const cle = `${cls}-${taille}`;
  if (!icones[cle]) {
    icones[cle] = L.divIcon({
      className: "",
      html: `<div class="af-marker ${cls}" style="width:${taille}px;height:${taille}px"></div>`,
      iconSize: [taille, taille],
      iconAnchor: [taille / 2, taille / 2],
      popupAnchor: [0, -taille / 2],
    });
  }
  return icones[cle];
}

function iconeIncident(inc: IncidentCarte) {
  const taille = inc.type_principal === "gros_incendie" ? 26 : inc.type_principal === "flammes" ? 22 : 18;
  return icone(`af-marker-${inc.statut}`, taille);
}

function Recentrer({ pos, actif }: { pos?: { lat: number; lon: number } | null; actif?: boolean }) {
  const map = useMap();
  const fait = useRef(false);
  useEffect(() => {
    if (actif && pos && !fait.current) {
      fait.current = true;
      map.flyTo([pos.lat, pos.lon], Math.max(map.getZoom(), 11), { duration: 1 });
    }
  }, [actif, pos, map]);
  return null;
}

function Clic({ onMapClick }: { onMapClick?: (lat: number, lon: number) => void }) {
  const map = useMap();
  useEffect(() => {
    if (!onMapClick) return;
    const h = (e: L.LeafletMouseEvent) => onMapClick(e.latlng.lat, e.latlng.lng);
    map.on("click", h);
    return () => {
      map.off("click", h);
    };
  }, [map, onMapClick]);
  return null;
}

function AllerA({ id, incidents }: { id?: string | null; incidents: IncidentCarte[] }) {
  const map = useMap();
  useEffect(() => {
    const inc = incidents.find((i) => i.id === id);
    if (inc) map.flyTo([inc.lat, inc.lon], Math.max(map.getZoom(), 13), { duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return null;
}

export default function LeafletMap({
  incidents,
  hotspots = [],
  center,
  zoom,
  maPosition,
  rayonM,
  selectionId,
  onSelect,
  suivreMaPosition,
  onMapClick,
  pointManuel,
}: LeafletMapProps) {
  const tri = useMemo(
    // Les confirmés au-dessus
    () => [...incidents].sort((a, b) => (a.statut === "confirme" ? 1 : 0) - (b.statut === "confirme" ? 1 : 0)),
    [incidents]
  );

  return (
    <MapContainer center={center} zoom={zoom} className="h-full w-full" zoomControl={false}>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      <Recentrer pos={maPosition} actif={suivreMaPosition} />
      <AllerA id={selectionId} incidents={incidents} />
      <Clic onMapClick={onMapClick} />

      {maPosition && (
        <>
          <Marker position={[maPosition.lat, maPosition.lon]} icon={icone("af-marker-moi", 16)}>
            <Popup>Vous êtes ici (position approximative)</Popup>
          </Marker>
          {rayonM ? (
            <Circle
              center={[maPosition.lat, maPosition.lon]}
              radius={rayonM}
              pathOptions={{ color: "#3b82f6", weight: 1, fillOpacity: 0.05 }}
            />
          ) : null}
        </>
      )}

      {pointManuel && (
        <Marker position={[pointManuel.lat, pointManuel.lon]} icon={icone("af-marker-signale", 20)}>
          <Popup>Point placé manuellement</Popup>
        </Marker>
      )}

      {hotspots.map((hs) => (
        <Marker key={`hs-${hs.id}`} position={[hs.lat, hs.lon]} icon={icone("af-marker-hotspot", 12)}>
          <Popup>
            <strong>Point chaud satellite (NASA FIRMS)</strong>
            <br />
            Détecté le {new Date(hs.detecte_le).toLocaleString("fr-FR")}
            <br />
            <em>Source complémentaire, non confirmée au sol.</em>
          </Popup>
        </Marker>
      ))}

      {tri.map((inc) => (
        <Marker
          key={inc.id}
          position={[inc.lat, inc.lon]}
          icon={iconeIncident(inc)}
          eventHandlers={{ click: () => onSelect?.(inc.id) }}
        >
          <Popup>
            <div className="space-y-1">
              {inc.demo && <strong style={{ color: "#7c3aed" }}>[DÉMO] </strong>}
              <strong>{libelleType(inc.type_principal)}</strong> — {libelleStatut(inc.statut)}
              <br />
              {inc.statut === "signale" && (
                <>
                  <em>Signalement non vérifié par un opérateur.</em>
                  <br />
                </>
              )}
              Signalements : {inc.nb_signalements}
              <br />
              Premier signalement : {new Date(inc.cree_le).toLocaleString("fr-FR")}
              {inc.firms_proche ? (
                <>
                  <br />
                  🛰️ Point chaud satellite à proximité
                </>
              ) : null}
              {inc.vent_kmh != null && (
                <>
                  <br />
                  Vent (indicatif) : {Math.round(inc.vent_kmh)} km/h du {directionCardinale(inc.vent_dir_from)}
                </>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
