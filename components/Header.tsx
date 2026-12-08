"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function Header() {
  const router = useRouter();
  const [connecte, setConnecte] = useState<boolean | null>(null);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const charger = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setConnecte(!!user);
      if (user) {
        const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
        setRole(data?.role ?? null);
      } else {
        setRole(null);
      }
    };
    charger();
    const { data: sub } = supabase.auth.onAuthStateChange(() => charger());
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSignout = async () => {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-[1100] bg-[#0f172a]/95 backdrop-blur border-b border-gray-800 px-4 py-3 flex items-center justify-between">
      <Link href="/" className="flex items-center gap-2">
        <span aria-hidden className="text-lg">🔥</span>
        <span className="font-bold text-lg tracking-tight">AlerteFeu DZ</span>
      </Link>

      <div className="flex items-center gap-2">
        {role === "operateur" && (
          <Link
            href="/operateur"
            className="px-3 py-2 rounded-lg text-sm font-semibold border border-gray-600 hover:bg-[#1e293b]"
          >
            Opérateur
          </Link>
        )}
        <a
          href="tel:14"
          className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold"
          aria-label="Appeler le 14 (Protection civile)"
        >
          📞 14
        </a>
        {connecte === true && (
          <button
            onClick={handleSignout}
            className="hidden sm:block px-3 py-2 bg-[#1e293b] hover:bg-[#334155] rounded-lg text-sm font-semibold border border-gray-600"
          >
            Déconnexion
          </button>
        )}
        {connecte === false && (
          <Link
            href="/connexion"
            className="px-3 py-2 bg-[#1e293b] hover:bg-[#334155] rounded-lg text-sm font-semibold border border-gray-600"
          >
            Connexion
          </Link>
        )}
      </div>
    </header>
  );
}
