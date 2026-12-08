"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { textes } from "@/lib/textes";

interface ConnexionFormProps {
  redirectParam: string;
  erreurInitiale?: string;
  modeInitial?: "connexion" | "inscription";
}

const champ =
  "w-full px-3 py-2.5 bg-[#0f172a] border border-gray-600 rounded-lg text-white focus:outline-none focus:border-red-500";

export default function ConnexionForm({ redirectParam, erreurInitiale = "", modeInitial = "connexion" }: ConnexionFormProps) {
  const router = useRouter();
  const safeRedirect = redirectParam.startsWith("/") && !redirectParam.startsWith("//") ? redirectParam : "/";

  const [mode, setMode] = useState<"connexion" | "inscription">(modeInitial);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consentGeoloc, setConsentGeoloc] = useState(false);
  const [consentPhotos, setConsentPhotos] = useState(false);
  const [conditions, setConditions] = useState(false);
  const [error, setError] = useState(erreurInitiale);
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (!email || !password) return setError("Veuillez remplir tous les champs.");
    if (password.length < 6) return setError(textes.connexion.erreurMotDePasseCourt);
    if (mode === "inscription") {
      if (!prenom.trim() || !nom.trim()) return setError("Le prénom et le nom sont obligatoires.");
      if (!conditions) return setError("Vous devez accepter les conditions d'utilisation et la politique de confidentialité.");
    }

    setLoading(true);
    const supabase = createClient();
    try {
      if (mode === "connexion") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) {
          setError(
            authError.message.includes("Invalid login")
              ? textes.connexion.erreurIdentifiants
              : authError.message.includes("Email not confirmed")
                ? "Adresse e-mail non confirmée : cliquez sur le lien reçu par e-mail."
                : authError.message
          );
          return;
        }
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              prenom: prenom.trim(),
              nom: nom.trim(),
              consent_geoloc: consentGeoloc,
              consent_photos: consentPhotos,
            },
            emailRedirectTo: `${window.location.origin}/connexion?redirect=${encodeURIComponent(safeRedirect)}`,
          },
        });
        if (authError) {
          setError(
            authError.message.includes("already registered")
              ? textes.connexion.erreurEmailDejaUtilise
              : authError.message
          );
          return;
        }
        if (!data.session) {
          // Confirmation e-mail activée dans Supabase : pas de session tant que l'adresse n'est pas confirmée
          setInfo("Compte créé. Confirmez votre adresse via le lien reçu par e-mail, puis connectez-vous.");
          setMode("connexion");
          return;
        }
      }

      router.push(safeRedirect);
      router.refresh();
    } catch {
      setError(textes.connexion.erreurInconnu);
    } finally {
      setLoading(false);
    }
  };

  const inscription = mode === "inscription";

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4">
      <h1 className="text-2xl font-bold mb-1">{inscription ? "Créer un compte" : textes.connexion.titre}</h1>
      <p className="text-gray-400 mb-6 text-sm text-center">
        Un compte est nécessaire pour signaler un feu (traçabilité et lutte contre les abus).
      </p>

      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 bg-[#1e293b] p-6 rounded-xl border border-gray-700">
        {inscription && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-400 mb-1" htmlFor="prenom">Prénom</label>
              <input id="prenom" autoComplete="given-name" value={prenom} onChange={(e) => setPrenom(e.target.value)} required className={champ} />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1" htmlFor="nom">Nom</label>
              <input id="nom" autoComplete="family-name" value={nom} onChange={(e) => setNom(e.target.value)} required className={champ} />
            </div>
          </div>
        )}
        <div>
          <label className="block text-sm text-gray-400 mb-1" htmlFor="email">{textes.connexion.email}</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className={champ} />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1" htmlFor="password">{textes.connexion.motDePasse}</label>
          <input
            id="password"
            type="password"
            autoComplete={inscription ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
            className={champ}
          />
        </div>

        {inscription && (
          <fieldset className="space-y-3 pt-2 border-t border-gray-700">
            <legend className="text-sm text-gray-300 font-semibold pt-3">Consentements</legend>
            <Case checked={consentGeoloc} onChange={setConsentGeoloc}>
              J&apos;accepte que ma position soit utilisée <b>à l&apos;ouverture de l&apos;application</b> pour localiser mes
              signalements et recevoir des alertes à moins de 5 km (pas de suivi permanent).
            </Case>
            <Case checked={consentPhotos} onChange={setConsentPhotos}>
              J&apos;accepte que les photos de mes signalements soient conservées (30 jours max) et consultées uniquement par les
              opérateurs.
            </Case>
            <Case checked={conditions} onChange={setConditions}>
              J&apos;ai lu et j&apos;accepte les conditions d&apos;utilisation et la{" "}
              <Link href="/confidentialite" className="text-red-400 underline" target="_blank">
                politique de confidentialité
              </Link>
              . <span className="text-red-400">*</span>
            </Case>
            <p className="text-xs text-gray-500">
              Prototype de hackathon : ne remplace pas les services d&apos;urgence. En danger, appelez le 14.
            </p>
          </fieldset>
        )}

        {error && <p className="text-red-400 text-sm" role="alert">{error}</p>}
        {info && <p className="text-green-400 text-sm" role="status">{info}</p>}

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3 rounded-lg font-semibold transition-colors ${
            loading ? "bg-gray-600 cursor-not-allowed" : "bg-red-600 hover:bg-red-700"
          }`}
        >
          {loading ? "Chargement…" : inscription ? textes.connexion.creerCompte : textes.connexion.seConnecter}
        </button>
      </form>

      <p className="mt-4 text-sm text-gray-400 text-center">
        {inscription ? textes.connexion.basculeInscription : textes.connexion.basculeConnexion}
        <button
          type="button"
          onClick={() => {
            setMode(inscription ? "connexion" : "inscription");
            setError("");
            setInfo("");
          }}
          className="ml-1 text-red-400 hover:underline"
        >
          {inscription ? "Se connecter" : "Créer un compte"}
        </button>
      </p>
    </div>
  );
}

function Case({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-start gap-3 cursor-pointer text-sm text-gray-300 leading-snug">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-5 h-5 shrink-0 accent-red-600"
      />
      <span>{children}</span>
    </label>
  );
}
