import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export type Profil = {
  id: string;
  role: "citoyen" | "entreprise" | "operateur";
  bloque: boolean | null;
  code_liaison: string | null;
  messagerie_id: string | null;
  nom: string | null;
  prenom: string | null;
  consent_geoloc: boolean | null;
  consent_photos: boolean | null;
};

export async function getUserAndProfile() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, bloque, code_liaison, messagerie_id, nom, prenom, consent_geoloc, consent_photos")
    .eq("id", user.id)
    .single<Profil>();

  return { user, profile };
}

/**
 * Garde de page côté serveur. `currentPath` permet de revenir à la page demandée après connexion.
 */
export async function requireRole(rolesAutorises: string[], currentPath = "/") {
  const { user, profile } = await getUserAndProfile();

  if (!user) {
    redirect(`/connexion?redirect=${encodeURIComponent(currentPath)}`);
  }

  if (profile?.bloque) {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/connexion?erreur=bloque");
  }

  if (!rolesAutorises.includes(profile?.role ?? "citoyen")) {
    redirect("/?erreur=acces");
  }

  return { user, profile: profile as Profil };
}
