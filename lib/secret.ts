import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Comparaison à temps constant ; false si l'attendu est vide (secret non configuré). */
export function secretValide(recu: string | null | undefined, attendu: string | undefined): boolean {
  if (!attendu || !recu) return false;
  const a = Buffer.from(recu);
  const b = Buffer.from(attendu);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Lit un secret depuis `Authorization: Bearer …` ou `?secret=…` */
export function secretDeRequete(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  return new URL(request.url).searchParams.get("secret");
}
