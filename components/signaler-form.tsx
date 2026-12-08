"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import { textes } from "@/lib/textes";
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import * as L from "leaflet";
import type { LeafletMouseEvent } from "leaflet";

// Corrige les icônes Leaflet par défaut sous Next.js (client uniquement)
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface Position {
  lat: number;
  lon: number;
}

// Composant déplacé hors du render pour éviter la recréation
const MapClickHandler = ({ onClick }: { onClick: (lat: number, lng: number) => void }) => {
  useMapEvents({
    click: (e: LeafletMouseEvent) => onClick(e.latlng.lat, e.latlng.lng),
  });
  return null;
};

export default function SignalerForm() {
  const [position, setPosition] = useState<Position | null>(null);
  const [positionApprox, setPositionApprox] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [type, setType] = useState<"fumée" | "flammes" | "gros feu">("fumée");
  const [consentement, setConsentement] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ incidentId: string; statut: string } | null>(null);

  // Caméra
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Repli GPS manuel
  const [showManualMap, setShowManualMap] = useState(false);
  const [manualPosition, setManualPosition] = useState<Position | null>(null);

  // Démarrage de la caméra (arrière)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
        });
        if (mounted) {
          setMediaStream(mediaStream);
          setCameraError(null);
        }
      } catch {
        if (mounted) {
          setCameraError(textes.signaler.cameraRefusee);
        }
      }
    })();
    return () => {
      mounted = false;
      mediaStream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // Lie le flux à la balise vidéo et libère les tracks au démontage
  useEffect(() => {
    const video = videoRef.current;
    if (video && mediaStream) {
      video.srcObject = mediaStream;
    }
    return () => {
      if (video) {
        video.srcObject = null;
      }
      mediaStream?.getTracks().forEach((track) => track.stop());
    };
  }, [mediaStream]);

  const takePhoto = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !mediaStream) return;

    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > 1280) {
      height = (height * 1280) / width;
      width = 1280;
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], "photo.jpg", { type: "image/jpeg" });
          setPhoto(file);
          // Libère le flux après capture
          mediaStream.getTracks().forEach((track) => track.stop());
          setMediaStream(null);
        }
      },
      "image/jpeg",
      0.7
    );
  }, [mediaStream]);

  const handleGps = () => {
    if (!navigator.geolocation) {
      setError(textes.signaler.positionRefusee);
      setShowManualMap(true);
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setPositionApprox(false);
        setShowManualMap(false);
        setLoading(false);
      },
      () => {
        setError(textes.signaler.positionRefusee);
        setShowManualMap(true);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleMapClick = (lat: number, lng: number) => {
    const pos = { lat, lon: lng };
    setManualPosition(pos);
    setPosition(pos);
    setPositionApprox(true);
    setShowManualMap(false);
    setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);

    if (!position) {
      setError(textes.signaler.erreurPosition);
      return;
    }
    if (!photo) {
      setError(textes.signaler.erreurPhoto);
      return;
    }
    if (!consentement) {
      setError(textes.signaler.erreurConsentement);
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("latitude", String(position.lat));
    formData.append("longitude", String(position.lon));
    formData.append("type", type);
    formData.append("consentement", "true");
    formData.append("position_approx", String(positionApprox));
    formData.append("photo", photo);

    try {
      const res = await fetch("/api/reports", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur lors de l'envoi du signalement.");
        setLoading(false);
        return;
      }
      setSuccess({ incidentId: data.incident_id, statut: data.statut });
    } catch {
      setError(textes.signaler.erreurReseau);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{textes.signaler.titre}</h1>

      {/* Explication avant GPS */}
      <p className="text-sm text-gray-400 mb-3">
        {textes.signaler.positionPourquoi}
      </p>

      {/* Section position */}
      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <Button
          variant="secondary"
          onClick={handleGps}
          disabled={loading}
          className="w-full mb-3"
        >
          {loading ? "Recherche…" : textes.signaler.maPosition}
        </Button>
        {position && !positionApprox && (
          <p className="mt-2 text-sm text-green-400">
            {position.lat.toFixed(4)}, {position.lon.toFixed(4)}
          </p>
        )}
        {cameraError && <p className="mt-2 text-sm text-orange-400">{cameraError}</p>}
        {showManualMap && manualPosition && (
          <p className="mt-2 text-sm text-gray-300">
            {textes.signaler.pointPlace}
          </p>
        )}
        {showManualMap && !manualPosition && (
          <div className="h-48 w-full rounded-lg border border-gray-700 mt-3 relative">
            <MapContainer
              center={[36.7, 4.2]}
              zoom={13}
              className="h-full w-full"
            >
              <MapClickHandler onClick={handleMapClick} />
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
              />
              {manualPosition && (
                <Marker position={[(manualPosition as Position).lat, (manualPosition as Position).lon]}>
                  <Popup>{textes.signaler.pointPlace}</Popup>
                </Marker>
              )}
            </MapContainer>
            <p className="text-xs text-gray-400 text-center mt-2 absolute bottom-2 left-0 right-0">
              Cliquez sur la carte pour placer le point
            </p>
          </div>
        )}
      </div>

      {/* Section photo (caméra uniquement) */}
      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <label className="block text-sm text-gray-400 mb-2">
          {textes.signaler.photoTitre}
        </label>
        {mediaStream && (
          <div className="relative w-full h-64 bg-[#0f172a] rounded overflow-hidden mb-3">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            <button
              onClick={takePhoto}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-full font-semibold shadow-lg"
            >
              {textes.signaler.prendrePhoto}
            </button>
          </div>
        )}
        {photo && (
          <p className="mt-2 text-sm text-green-400">
            {photo.name} ({Math.round((photo.size / 1024) * 10) / 10} Ko)
          </p>
        )}
        {!photo && cameraError && (
          <p className="mt-2 text-sm text-orange-400">
            {textes.signaler.cameraRefusee}
          </p>
        )}
      </div>

      {/* Type de feu */}
      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <label className="block text-sm text-gray-400 mb-2">
          {textes.signaler.typeTitre}
        </label>
        <div className="flex gap-2">
          {["fumée", "flammes", "gros feu"].map((t) => (
            <button
              key={t}
              onClick={() => setType(t as "fumée" | "flammes" | "gros feu")}
              className={`px-3 py-2 rounded text-sm ${
                type === t
                  ? "bg-red-600 text-white"
                  : "bg-[#0f172a] text-gray-300 border border-gray-600"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Consentement */}
      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={consentement}
            onChange={(e) => setConsentement(e.target.checked)}
            className="mt-1 w-4 h-4 rounded border-gray-600 bg-[#0f172a] text-red-600 focus:ring-red-500"
          />
          <div>
            <p className="text-sm text-gray-300 leading-relaxed">
              {textes.signaler.consentement}
              {" "}
              <a
                href="/confidentialite"
                className="text-red-400 hover:underline"
              >
                {textes.signaler.confidentialiteLien}
              </a>
            </p>
          </div>
        </label>
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      <Button
        variant="primary"
        onClick={handleSubmit}
        disabled={loading || !position || !photo || !consentement}
        className="w-full"
      >
        {loading ? textes.signaler.envoi : textes.signaler.envoyer}
      </Button>

      {success && (
        <div className="bg-green-600/20 border border-green-600/30 rounded-lg p-4">
          <h3 className="text-green-400 font-bold mb-2">
            {textes.signaler.succesTitre}
          </h3>
          <p className="text-sm text-green-100">
            {textes.signaler.succesIncident}&nbsp;: {success.incidentId}&nbsp;—
            {textes.signaler.succesStatut}&nbsp;: {success.statut}
          </p>
        </div>
      )}
    </div>
  );
}
