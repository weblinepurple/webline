"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { delierTelegram, genererCodeLiaison, modifierConsentements } from "@/app/compte/actions";

export default function CompteClient(props: {
  email: string;
  nom: string;
  role: string;
  telegramLie: boolean;
  codeInitial: string | null;
  botUsername: string | null;
  consentGeoloc: boolean;
  consentPhotos: boolean;
}) {
  const router = useRouter();
  const [enCours, start] = useTransition();
  const [code, setCode] = useState(props.codeInitial);
  const [geo, setGeo] = useState(props.consentGeoloc);
  const [photos, setPhotos] = useState(props.consentPhotos);
  const [message, setMessage] = useState<string | null>(null);

  const bot = props.botUsername?.replace(/^@/, "");
  const lien = bot && code ? `https://t.me/${bot}?start=${code}` : null;

  const deconnexion = async () => {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="space-y-4 max-w-xl mx-auto w-full p-4">
      <h1 className="text-2xl font-bold">Mon compte</h1>

      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-5 space-y-1">
        <p className="font-semibold text-lg">{props.nom || "Nom non renseigné"}</p>
        <p className="text-sm text-gray-400">{props.email}</p>
        <p className="text-xs inline-block mt-1 px-2 py-0.5 rounded bg-[#0f172a] border border-gray-600">{props.role}</p>
      </section>

      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold">Alertes Telegram</h2>
        {props.telegramLie ? (
          <>
            <p className="text-sm text-green-400">✅ Telegram est lié à votre compte.</p>
            <p className="text-xs text-gray-400">
              Vous êtes alerté pour tout signalement à moins de 5 km de votre dernière position (mise à jour à l&apos;ouverture de
              l&apos;app{geo ? "" : " — ⚠️ consentement géolocalisation désactivé : vous ne recevrez pas d'alerte de proximité"}).
            </p>
            <button
              disabled={enCours}
              onClick={() => start(async () => { await delierTelegram(); router.refresh(); })}
              className="text-sm px-3 py-2 rounded-lg border border-gray-600"
            >
              Délier Telegram
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-gray-300">
              Recevez sur votre téléphone les signalements proches de vous (5 km), même application fermée.
            </p>
            {code ? (
              <div className="space-y-2">
                <p className="text-sm">
                  Votre code : <span className="font-mono text-lg font-bold tracking-widest">{code}</span>
                </p>
                {lien ? (
                  <a href={lien} target="_blank" rel="noreferrer" className="block text-center py-3 rounded-lg bg-sky-600 font-semibold">
                    Ouvrir Telegram et lier mon compte
                  </a>
                ) : (
                  <p className="text-xs text-gray-400">Dans Telegram, ouvrez le bot AlerteFeu et envoyez : <span className="font-mono">/start {code}</span></p>
                )}
                <button onClick={() => router.refresh()} className="text-xs underline text-gray-400">
                  J&apos;ai envoyé le code, actualiser
                </button>
              </div>
            ) : null}
            <button
              disabled={enCours}
              onClick={() =>
                start(async () => {
                  const r = await genererCodeLiaison();
                  if (r.code) setCode(r.code);
                  else setMessage(r.error ?? "Impossible de générer un code.");
                })
              }
              className="w-full py-3 rounded-lg bg-[#0f172a] border border-gray-600 font-semibold"
            >
              {code ? "Générer un nouveau code" : "Lier Telegram"}
            </button>
          </>
        )}
      </section>

      <section className="bg-[#1e293b] border border-gray-700 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold">Consentements</h2>
        <label className="flex items-start gap-3 text-sm text-gray-300">
          <input type="checkbox" checked={geo} onChange={(e) => setGeo(e.target.checked)} className="mt-0.5 w-5 h-5 accent-red-600" />
          Utiliser ma position à l&apos;ouverture de l&apos;app pour les alertes de proximité (pas de suivi permanent).
        </label>
        <label className="flex items-start gap-3 text-sm text-gray-300">
          <input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} className="mt-0.5 w-5 h-5 accent-red-600" />
          Conserver mes photos de signalement (30 jours max, opérateurs uniquement).
        </label>
        <button
          disabled={enCours}
          onClick={() =>
            start(async () => {
              const r = await modifierConsentements(geo, photos);
              setMessage("error" in r && r.error ? r.error : "Consentements enregistrés.");
            })
          }
          className="text-sm px-3 py-2 rounded-lg border border-gray-600"
        >
          Enregistrer
        </button>
        <Link href="/confidentialite" className="block text-xs text-red-400 underline">Politique de confidentialité</Link>
      </section>

      {message && <p className="text-sm text-gray-200" role="status">{message}</p>}

      <button onClick={deconnexion} className="w-full py-3 bg-red-600 hover:bg-red-700 rounded-lg font-semibold">
        Déconnexion
      </button>
    </div>
  );
}
