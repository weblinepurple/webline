// Statuts et types de signalement partagés (client + serveur)

export const STATUTS = ["signale", "en_cours", "confirme", "rejete", "cloture"] as const;
export type Statut = (typeof STATUTS)[number];

export const STATUT_LIBELLE: Record<Statut, string> = {
  signale: "Signalé (non vérifié)",
  en_cours: "En cours de traitement",
  confirme: "Confirmé",
  rejete: "Rejeté",
  cloture: "Clôturé",
};

export const STATUT_COULEUR: Record<Statut, string> = {
  signale: "bg-amber-500 text-[#0f172a]",
  en_cours: "bg-orange-500 text-[#0f172a]",
  confirme: "bg-red-600 text-white",
  rejete: "bg-gray-600 text-white",
  cloture: "bg-slate-500 text-white",
};

export const TYPES_SIGNALEMENT = ["fumee", "flammes", "gros_incendie"] as const;
export type TypeSignalement = (typeof TYPES_SIGNALEMENT)[number];

export const TYPE_LIBELLE: Record<TypeSignalement, string> = {
  fumee: "Fumée",
  flammes: "Flammes",
  gros_incendie: "Gros incendie",
};

export function libelleStatut(s: string): string {
  return STATUT_LIBELLE[s as Statut] ?? s;
}

export function libelleType(t: string | null | undefined): string {
  if (!t) return "—";
  return TYPE_LIBELLE[t as TypeSignalement] ?? t;
}

/** Direction (degrés, d'où vient le vent) -> libellé cardinal */
export function directionCardinale(deg: number | null | undefined): string {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return "—";
  const d = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  return d[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Distance haversine en mètres */
export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
