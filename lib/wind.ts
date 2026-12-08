import "server-only";

export type Vent = { dirFrom: number; kmh: number };

/**
 * Vent actuel à 10 m via Open-Meteo (gratuit, sans clé).
 * Valeur INDICATIVE uniquement. Retourne null en cas d'échec (ne bloque jamais un signalement).
 */
export async function getWind(lat: number, lon: number): Promise<Vent | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
      `&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: { wind_speed_10m?: number; wind_direction_10m?: number };
    };
    const kmh = data.current?.wind_speed_10m;
    const dirFrom = data.current?.wind_direction_10m;
    if (typeof kmh !== "number" || typeof dirFrom !== "number") return null;
    return { dirFrom, kmh };
  } catch {
    return null;
  }
}
