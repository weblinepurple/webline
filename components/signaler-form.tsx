"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";

export default function SignalerForm() {
  const [position, setPosition] = useState<{ lat: number; lon: number } | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [type, setType] = useState<"fumée" | "flammes" | "gros feu">("fumée");
  const [consentement, setConsentement] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ incidentId: string; statut: string } | null>(null);

  const handleMaPosition = () => {
    if (!navigator.geolocation) {
      setError("Géolocalisation non supportée par ce navigateur.");
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLoading(false);
      },
      () => {
        setError("Impossible d'obtenir votre position.");
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhoto(e.target.files?.[0] ?? null);
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);

    if (!position) {
      setError("Position requise. Cliquez sur 'Ma position'.");
      return;
    }
    if (!photo) {
      setError("Photo requise. Prenez une photo avec l'appareil.");
      return;
    }
    if (!consentement) {
      setError("Le consentement est obligatoire.");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("latitude", String(position.lat));
    formData.append("longitude", String(position.lon));
    formData.append("type", type);
    formData.append("consentement", "true");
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
      setError("Erreur réseau. Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Signaler un feu</h1>

      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <Button
          variant="secondary"
          onClick={handleMaPosition}
          disabled={loading}
          className="w-full"
        >
          {loading ? "Recherche…" : "Ma position"}
        </Button>
        {position && (
          <p className="mt-2 text-sm text-gray-300">
            {position.lat.toFixed(4)}, {position.lon.toFixed(4)}
          </p>
        )}
      </div>

      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <label className="block text-sm text-gray-400 mb-2">
          Photo (appareil photo)
        </label>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhoto}
          className="block w-full text-sm text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-red-600 file:text-white hover:file:bg-red-700"
        />
        {photo && <p className="mt-2 text-sm text-green-400">{photo.name}</p>}
      </div>

      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-4">
        <label className="block text-sm text-gray-400 mb-2">Type de feu</label>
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
              Je consens à la collecte de ma position et de ma photo pour le
              signalement.
              <a href="/confidentialite" className="text-red-400 hover:underline">
                Voir la politique de confidentialité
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
        {loading ? "Envoi…" : "Envoyer le signalement"}
      </Button>

      {success && (
        <div className="bg-green-600/20 border border-green-600/30 rounded-lg p-4">
          <h3 className="text-green-400 font-bold mb-2">Signalement envoyé</h3>
          <p className="text-sm text-green-100">
            Incident&nbsp;: {success.incidentId}&nbsp;—&nbsp;Statut&nbsp;:{" "}
            {success.statut}
          </p>
        </div>
      )}
    </div>
  );
}
