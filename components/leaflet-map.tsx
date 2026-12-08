"use client";

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import * as L from "leaflet";
import { useEffect } from "react";

interface LeafletMapProps {
  incidents: { id: string; centre: { lat: number; lng: number }; statut: string; nb_signalements: number; cree_le: string }[];
  hotspots: { id: number; latitude: number; longitude: number; detecte_le: string }[];
  center: [number, number];
  zoom: number;
}

export default function LeafletMap({
  incidents,
  hotspots,
  center,
  zoom,
}: LeafletMapProps) {
  useEffect(() => {
    delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });
  }, []);

  return (
    <MapContainer center={center} zoom={zoom} className="h-full w-full">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
      />
      {incidents.map((inc) => (
        <Marker key={inc.id} position={[inc.centre.lat, inc.centre.lng]}>
          <Popup>
            <div>
              <strong>Incident confirmé</strong><br />
              Signalements&nbsp;: {inc.nb_signalements}<br />
              Date&nbsp;: {new Date(inc.cree_le).toLocaleString("fr-FR")}
            </div>
          </Popup>
        </Marker>
      ))}
      {hotspots.map((hs) => (
        <Marker key={hs.id} position={[hs.latitude, hs.longitude]}>
          <Popup>
            <div>
              <strong>Point chaud satellite</strong><br />
              Date&nbsp;: {new Date(hs.detecte_le).toLocaleString("fr-FR")}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
