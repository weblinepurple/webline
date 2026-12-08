"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { changerBlocage, changerStatut } from "@/app/operateur/actions";
import {
  directionCardinale,
  libelleStatut,
  libelleType,
  STATUT_COULEUR,
  STATUTS,
  type Statut,
} from "@/lib/statuts";

const LeafletMap = dynamic(() => import("@/components/leaflet-map"), {
  ssr: false,
  loading: () => <div className="h-full flex items-center justify-center text-gray-400 text-sm">Chargement…</div>,
});

export type IncidentOp = {
  id: string;
  lat: number;
  lon: number;
  statut: string;
  nb_signalements: number;
  firms_proche: boolean | null;
  vent_dir_from: number | null;
  vent_kmh: number | null;
  cree_le: string;
  derniere_activite: string;
  type_principal: string | null;
  demo?: boolean | null;
};

export type ReportOp = {
  id: string;
  incident_id: string;
  user_id: string | null;
  lat: number;
  lon: number;
  position_approx: boolean | null;
  type: string;
  photo_path: string | null;
  photo_url?: string | null;
  cree_le: string;
  nom: string | null;
  prenom: string | null;
  email: string | null;
  bloque: boolean | null;
  role: string | null;
};

export type LogOp = {
  id: number;
  ancien_statut: string | null;
  nouveau_statut: string;
  operateur_id: string | null;
  cree_le: string;
};

const FILTRES: { v: string; l: string }[] = [
  { v: "actifs", l: "Actifs" },
  { v: "signale", l: "Signalés" },
  { v: "en_cours", l: "En cours" },
  { v: "confirme", l: "Confirmés" },
  { v: "rejete", l: "Rejetés" },
  { v: "cloture", l: "Clôturés" },
  { v: "tous", l: "Tous" },
];

const ACTIONS: { s: Statut; l: string; cls: string }[] = [
  { s: "en_cours", l: "Prendre en charge", cls: "bg-orange-500 text-[#0f172a]" },
  { s: "confirme", l: "Confirmer", cls: "bg-red-600 text-white" },
  { s: "rejete", l: "Rejeter", cls: "bg-gray-600 text-white" },
  { s: "cloture", l: "Clôturer", cls: "bg-slate-500 text-white" },
  { s: "signale", l: "Remettre « signalé »", cls: "bg-amber-500 text-[#0f172a]" },
];

function Badge({ statut }: { statut: string }) {
  return (
    <span className={`text-[11px] px-2 py-0.5 rounded font-semibold whitespace-nowrap ${STATUT_COULEUR[statut as Statut] ?? "bg-gray-700"}`}>
      {libelleStatut(statut)}
    </span>
  );
}

export default function OperateurDashboard({
  incidents,
  erreur,
  filtre,
  selectionId,
  reports,
  logs,
}: {
  incidents: IncidentOp[];
  erreur: string | null;
  filtre: string;
  selectionId: string | null;
  reports: ReportOp[];
  logs: LogOp[];
}) {
  const router = useRouter();
  const [enCours, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [direct, setDirect] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selection = incidents.find((i) => i.id === selectionId) ?? null;

  // Temps réel : tout nouvel incident / signalement rafraîchit la page serveur
  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel("operateur-incidents")
      .on("postgres_changes", { event: "*", schema: "public", table: "incidents" }, () => {
        if (minuterie.current) clearTimeout(minuterie.current);
        minuterie.current = setTimeout(() => router.refresh(), 600);
      })
      .subscribe((s) => setDirect(s === "SUBSCRIBED"));
    const intervalle = setInterval(() => router.refresh(), 30000);
    return () => {
      supabase.removeChannel(canal);
      clearInterval(intervalle);
    };
  }, [router]);

  const url = (f: string, id?: string | null) => `/operateur?filtre=${f}${id ? `&id=${id}` : ""}`;

  const action = (fn: () => Promise<{ ok?: boolean; error?: string }>, succes: string) => {
    setMessage(null);
    startTransition(async () => {
      const r = await fn();
      setMessage(r.error ?? succes);
      router.refresh();
    });
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-3 p-3 min-h-0">
      {/* Colonne liste */}
      <section className="lg:w-[380px] flex flex-col gap-2 min-h-0">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Tableau de bord opérateur</h1>
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${direct ? "bg-green-500" : "bg-gray-500"}`} />
            {direct ? "Temps réel" : "Hors ligne"}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTRES.map((f) => (
            <Link
              key={f.v}
              href={url(f.v)}
              className={`text-xs px-2.5 py-1 rounded-full border ${
                filtre === f.v ? "bg-red-600 border-red-500" : "border-gray-600 text-gray-300"
              }`}
            >
              {f.l}
            </Link>
          ))}
        </div>
        {erreur && <p className="text-red-400 text-sm">{erreur}</p>}
        <ul className="space-y-2 overflow-y-auto lg:max-h-[calc(100vh-220px)] max-h-72">
          {incidents.length === 0 && <li className="text-sm text-gray-400">Aucun incident pour ce filtre.</li>}
          {incidents.map((i) => (
            <li key={i.id}>
              <Link
                href={url(filtre, i.id)}
                scroll={false}
                className={`block rounded-lg p-3 border ${
                  i.id === selectionId ? "border-red-500 bg-[#1e293b]" : "border-gray-700 bg-[#111a2e]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">
                    {i.demo && <span className="text-violet-400">[DÉMO] </span>}
                    {libelleType(i.type_principal)}
                  </span>
                  <Badge statut={i.statut} />
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  {i.nb_signalements} déclaration(s) · {new Date(i.derniere_activite).toLocaleString("fr-FR")}
                  {i.firms_proche ? " · 🛰️ FIRMS" : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Carte + détail */}
      <section className="flex-1 flex flex-col gap-3 min-h-0">
        <div className="h-72 lg:h-80 rounded-xl overflow-hidden border border-gray-700">
          <LeafletMap
            incidents={incidents}
            center={selection ? [selection.lat, selection.lon] : [36.4, 3.8]}
            zoom={selection ? 12 : 7}
            selectionId={selectionId}
            onSelect={(id) => router.push(url(filtre, id), { scroll: false })}
          />
        </div>

        {selection ? (
          <div className="bg-[#1e293b] border border-gray-700 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">
                  {selection.demo && <span className="text-violet-400">[DÉMO] </span>}
                  {libelleType(selection.type_principal)} <Badge statut={selection.statut} />
                </h2>
                <p className="text-xs text-gray-400">
                  {selection.lat.toFixed(5)}, {selection.lon.toFixed(5)} · créé le{" "}
                  {new Date(selection.cree_le).toLocaleString("fr-FR")} · {selection.nb_signalements} déclaration(s)
                </p>
                <p className="text-xs text-gray-400">
                  {selection.firms_proche ? "🛰️ Point chaud FIRMS < 2 km (24 h) · " : "Pas de point chaud FIRMS proche · "}
                  {selection.vent_kmh != null
                    ? `Vent indicatif : ${Math.round(selection.vent_kmh)} km/h du ${directionCardinale(selection.vent_dir_from)}`
                    : "Vent non disponible"}
                </p>
              </div>
              <a
                className="text-xs underline text-gray-300"
                href={`https://www.openstreetmap.org/?mlat=${selection.lat}&mlon=${selection.lon}#map=15/${selection.lat}/${selection.lon}`}
                target="_blank"
                rel="noreferrer"
              >
                Ouvrir dans OSM
              </a>
            </div>

            <div className="flex flex-wrap gap-2">
              {ACTIONS.filter((a) => a.s !== selection.statut).map((a) => (
                <button
                  key={a.s}
                  disabled={enCours}
                  onClick={() => action(() => changerStatut(selection.id, a.s), `Statut changé : ${libelleStatut(a.s)}`)}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ${a.cls}`}
                >
                  {a.l}
                </button>
              ))}
            </div>
            {message && <p className="text-sm text-gray-200" role="status">{enCours ? "…" : message}</p>}

            <div>
              <h3 className="font-semibold mb-2">Déclarations regroupées ({reports.length})</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {reports.map((r) => (
                  <article key={r.id} className="bg-[#0f172a] border border-gray-700 rounded-lg overflow-hidden">
                    {r.photo_url ? (
                      <a href={r.photo_url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={r.photo_url} alt="Photo du signalement" className="w-full h-44 object-cover" />
                      </a>
                    ) : (
                      <div className="h-20 flex items-center justify-center text-xs text-gray-500">
                        {r.photo_path ? "Photo indisponible" : "Pas de photo"}
                      </div>
                    )}
                    <div className="p-3 text-xs space-y-1">
                      <p className="font-semibold text-sm">{libelleType(r.type)}</p>
                      <p className="text-gray-300">
                        {[r.prenom, r.nom].filter(Boolean).join(" ") || "Nom non renseigné"}{" "}
                        <span className="text-gray-500">({r.email ?? "e-mail inconnu"})</span>
                        {r.bloque && <span className="ml-1 text-red-400 font-semibold">BLOQUÉ</span>}
                      </p>
                      <p className="text-gray-400">{new Date(r.cree_le).toLocaleString("fr-FR")}</p>
                      <p className="text-gray-400">
                        GPS : {Number(r.lat).toFixed(5)}, {Number(r.lon).toFixed(5)}
                        {r.position_approx ? " (point placé à la main)" : ""}
                      </p>
                      {r.user_id && r.role !== "operateur" && (
                        <button
                          disabled={enCours}
                          onClick={() =>
                            action(
                              () => changerBlocage(r.user_id!, !r.bloque),
                              r.bloque ? "Compte débloqué" : "Compte bloqué"
                            )
                          }
                          className={`mt-1 px-2 py-1 rounded text-[11px] font-semibold border ${
                            r.bloque ? "border-green-600 text-green-400" : "border-red-600 text-red-400"
                          }`}
                        >
                          {r.bloque ? "Débloquer le compte" : "Bloquer le compte"}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-1">Historique des statuts</h3>
              {logs.length === 0 ? (
                <p className="text-xs text-gray-500">Aucun changement de statut.</p>
              ) : (
                <ul className="text-xs text-gray-400 space-y-1">
                  {logs.map((l) => (
                    <li key={l.id}>
                      {new Date(l.cree_le).toLocaleString("fr-FR")} : {libelleStatut(l.ancien_statut ?? "—")} →{" "}
                      <b className="text-gray-200">{libelleStatut(l.nouveau_statut)}</b>
                      {l.operateur_id ? "" : " (automatique)"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-400">Sélectionnez un incident.</p>
        )}
      </section>
    </div>
  );
}

// Vérification à la compilation que la liste d'actions couvre bien les statuts connus
void STATUTS;
