import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function getUserAndProfile() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, bloque, code_liaison")
    .eq("id", user.id)
    .single();

  return { user, profile };
}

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
}
