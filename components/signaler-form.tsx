"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import { textes } from "@/lib/textes";
import { useGeolocation } from "@/lib/use-geolocation";
import { TYPE_LIBELLE, TYPES_SIGNALEMENT, type TypeSignalement } from "@/lib/statuts";

// Leaflet uniquement côté client
const LeafletMap = dynamic(() => import("@/components/leaflet-map"), {
  ssr: false,
  loading: () => <div className="h-full flex items-center justify-center text-gray-400 text-sm">Chargement de la carte…</div>,
});

type Position = { lat: number; lon: number };

const ICONES_TYPE: Record<TypeSignalement, string> = { fumee: "💨", flammes: "🔥", gros_incendie: "🚨" };

/** Réduit l'image à 1280 px max (côté le plus long) et la ré-encode en JPEG. */
async function compresser(fichier: File): Promise<File> {
  try {
    const url = URL.createObjectURL(fichier);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const max = 1280;
    const ratio = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * ratio);
    canvas.height = Math.round(img.naturalHeight * ratio);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : fichier;
  } catch {
    return fichier; // format non décodable (ex. HEIC sur certains navigateurs) : envoi tel quel
  }
}

export default function SignalerForm() {
  const { coords, etat, localiser } = useGeolocation();
  const [manuel, setManuel] = useState<Position | null>(null);
  const [afficherCarte, setAfficherCarte] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [traitementPhoto, setTraitementPhoto] = useState(false);
  const [type, setType] = useState<TypeSignalement | null>(null);
  const [consentement, setConsentement] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ incidentId: string; statut: string; nb: number } | null>(null);
  const inputCamera = useRef<HTMLInputElement>(null);
  const inputGalerie = useRef<HTMLInputElement>(null);

  // Position retenue : point manuel s'il existe, sinon GPS
  const position: Position | null = manuel ?? coords;
  const positionApprox = !!manuel;

  // Si le GPS est refusé/indisponible : repli automatique sur la saisie manuelle
  useEffect(() => {
    if (etat === "refuse" || etat === "indisponible" || etat === "erreur") {
      setAfficherCarte(true);
    }
  }, [etat]);

  useEffect(() => () => {
    if (apercu) URL.revokeObjectURL(apercu);
  }, [apercu]);

  const surPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setTraitementPhoto(true);
    const reduite = await compresser(f);
    setPhoto(reduite);
    setApercu(URL.createObjectURL(reduite));
    setTraitementPhoto(false);
  };

  const surClicCarte = useCallback((lat: number, lon: number) => {
    setManuel({ lat, lon });
  }, []);

  const handleSubmit = async () => {
    setError(null);
    if (!position) return setError(textes.signaler.erreurPosition);
    if (!photo) return setError(textes.signaler.erreurPhoto);
    if (!type) return setError("Choisissez le type : fumée, flammes ou gros incendie.");
    if (!consentement) return setError(textes.signaler.erreurConsentement);

    setEnvoi(true);
    const formData = new FormData();
    formData.append("latitude", String(position.lat));
    formData.append("longitude", String(position.lon));
    formData.append("type", type);
    formData.append("consentement", "true");
    formData.append("position_approx", String(positionApprox));
    formData.append("photo", photo);

    try {
      const res = await fetch("/api/reports", { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Erreur lors de l'envoi du signalement.");
        return;
      }
      setSuccess({ incidentId: data.incident_id, statut: data.statut, nb: data.nb_signalements ?? 1 });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(textes.signaler.erreurReseau);
    } finally {
      setEnvoi(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-xl mx-auto w-full p-4 space-y-4">
        <div className="bg-green-600/15 border border-green-600/40 rounded-xl p-5">
          <h1 className="text-xl font-bold text-green-400 mb-2">✅ Signalement enregistré</h1>
          <p className="text-sm text-green-50">
            Il est <b>visible immédiatement sur la carte</b> avec le statut « Signalé (non vérifié) ». Un opérateur va le
            vérifier.
            {success.nb > 1 && ` Il a été regroupé avec ${success.nb - 1} autre(s) déclaration(s) proche(s).`}
          </p>
          <p className="text-xs text-gray-400 mt-2">Référence : {success.incidentId}</p>
        </div>
        <div className="bg-red-600/10 border border-red-600/30 rounded-xl p-4 text-sm">
          Si vous êtes en danger, éloignez-vous du feu et <a href="tel:14" className="font-bold underline">appelez le 14</a>.
        </div>
        <div className="flex gap-2">
          <Link href="/" className="flex-1 text-center py-3 rounded-lg bg-red-600 font-semibold">Voir la carte</Link>
          <Link href="/que-faire" className="flex-1 text-center py-3 rounded-lg bg-[#1e293b] border border-gray-600 font-semibold">Que faire ?</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-xl mx-auto w-full p-4">
      <h1 className="text-2xl font-bold">{textes.signaler.titre}</h1>

      {/* 1. Position */}
      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-4 space-y-3">
        <h2 className="font-semibold">1. Position</h2>
        {manuel ? (
          <p className="text-sm text-amber-300">
            📍 Point placé à la main : {manuel.lat.toFixed(4)}, {manuel.lon.toFixed(4)} (approximatif)
          </p>
        ) : etat === "ok" && coords ? (
          <p className="text-sm text-green-400">
            📍 Position détectée : {coords.lat.toFixed(4)}, {coords.lon.toFixed(4)}
            {coords.precision ? ` (± ${Math.round(coords.precision)} m)` : ""}
          </p>
        ) : etat === "recherche" || etat === "inconnu" ? (
          <p className="text-sm text-gray-300 animate-pulse">Recherche de votre position…</p>
        ) : (
          <p className="text-sm text-amber-300">
            {etat === "refuse"
              ? "Accès à la position refusé. Touchez la carte pour placer le feu."
              : "Position indisponible. Touchez la carte pour placer le feu."}
          </p>
        )}
        <p className="text-xs text-gray-500">{textes.signaler.positionPourquoi}</p>

        <div className="flex gap-2">
          {etat !== "ok" && etat !== "recherche" && (
            <Button variant="secondary" onClick={localiser} className="flex-1 text-sm">Réessayer le GPS</Button>
          )}
          <Button variant="secondary" onClick={() => setAfficherCarte((v) => !v)} className="flex-1 text-sm">
            {afficherCarte ? "Masquer la carte" : "Corriger sur la carte"}
          </Button>
          {manuel && (
            <Button variant="secondary" onClick={() => setManuel(null)} className="text-sm">Utiliser le GPS</Button>
          )}
        </div>

        {afficherCarte && (
          <div className="h-64 w-full rounded-lg overflow-hidden border border-gray-700 relative">
            <LeafletMap
              incidents={[]}
              center={coords ? [coords.lat, coords.lon] : [36.4, 3.8]}
              zoom={coords ? 14 : 7}
              maPosition={coords}
              pointManuel={manuel}
              onMapClick={surClicCarte}
            />
            <p className="absolute bottom-1 left-1 right-1 z-[1000] text-[11px] text-center bg-[#0f172a]/80 rounded py-1">
              Touchez la carte à l&apos;endroit du feu
            </p>
          </div>
        )}
      </section>

      {/* 2. Photo */}
      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-4 space-y-3">
        <h2 className="font-semibold">2. Photo</h2>
        <input ref={inputCamera} type="file" accept="image/*" capture="environment" className="hidden" onChange={surPhoto} />
        <input ref={inputGalerie} type="file" accept="image/*" className="hidden" onChange={surPhoto} />
        {apercu ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={apercu} alt="Aperçu de la photo" className="w-full max-h-72 object-cover rounded-lg" />
        ) : (
          <p className="text-sm text-gray-400">Prenez le feu ou la fumée en photo, sans vous mettre en danger.</p>
        )}
        <div className="flex gap-2">
          <Button variant={photo ? "secondary" : "primary"} onClick={() => inputCamera.current?.click()} className="flex-1" disabled={traitementPhoto}>
            {traitementPhoto ? "Traitement…" : photo ? "📷 Reprendre" : "📷 Prendre une photo"}
          </Button>
          <Button variant="secondary" onClick={() => inputGalerie.current?.click()} disabled={traitementPhoto}>
            Galerie
          </Button>
        </div>
        {photo && <p className="text-xs text-gray-500">Photo prête ({Math.round(photo.size / 1024)} Ko). Elle reste privée (opérateurs uniquement).</p>}
      </section>

      {/* 3. Type */}
      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-4 space-y-3">
        <h2 className="font-semibold">3. {textes.signaler.typeTitre}</h2>
        <div className="grid grid-cols-3 gap-2">
          {TYPES_SIGNALEMENT.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              aria-pressed={type === t}
              className={`py-3 rounded-lg text-sm font-semibold flex flex-col items-center gap-1 border ${
                type === t ? "bg-red-600 border-red-500 text-white" : "bg-[#0f172a] text-gray-300 border-gray-600"
              }`}
            >
              <span className="text-xl" aria-hidden>{ICONES_TYPE[t]}</span>
              {TYPE_LIBELLE[t]}
            </button>
          ))}
        </div>
      </section>

      {/* 4. Consentement */}
      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={consentement}
            onChange={(e) => setConsentement(e.target.checked)}
            className="mt-0.5 w-5 h-5 shrink-0 accent-red-600"
          />
          <span className="text-sm text-gray-300 leading-relaxed">
            {textes.signaler.consentement}{" "}
            <Link href="/confidentialite" className="text-red-400 hover:underline">
              {textes.signaler.confidentialiteLien}
            </Link>
          </span>
        </label>
      </section>

      {error && <p className="text-red-400 text-sm" role="alert">{error}</p>}

      <Button
        variant="primary"
        onClick={handleSubmit}
        disabled={envoi || traitementPhoto}
        className="w-full text-lg py-4"
      >
        {envoi ? textes.signaler.envoi : textes.signaler.envoyer}
      </Button>
      <p className="text-xs text-gray-500 text-center">
        Votre signalement apparaîtra immédiatement sur la carte comme « non vérifié ». En danger : appelez le 14.
      </p>
    </div>
  );
}
