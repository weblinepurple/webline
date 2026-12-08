"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Badge from "@/components/ui/Badge";

export default function ComptePage() {
  const supabase = createClient();
  const router = useRouter();
  const [profile, setProfile] = useState<{ email?: string; role?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();
        setProfile({ email: user.email, role: prof?.role ?? "citoyen" });
      }
      setLoading(false);
    };
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  if (loading) return <div className="flex items-center justify-center h-full">Chargement...</div>;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Mon compte</h1>

      <div className="bg-[#1e293b] border border-gray-700 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-gray-400 text-sm">E-mail</p>
            <p className="text-white font-medium">{profile?.email ?? "-"}</p>
          </div>
          <Badge variant={profile?.role === "operateur" ? "confirme" : "non_confirme"}>
            {profile?.role ?? "citoyen"}
          </Badge>
        </div>

        <div className="pt-4 border-t border-gray-700">
          <p className="text-gray-400 text-sm mb-3">
            La liaison Telegram sera disponible bientôt.
          </p>
          <button
            onClick={handleSignout}
            className="w-full py-3 bg-red-600 hover:bg-red-700 rounded-lg text-white font-semibold transition-colors"
          >
            Déconnexion
          </button>
        </div>
      </div>

      <Link href="/" className="text-red-400 text-sm hover:underline">
        &larr; Retour à l&#39;accueil
      </Link>
    </div>
  );
}
