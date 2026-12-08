"use client";

import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Header() {
  const supabase = createClient();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSignout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  return (
    <header className="bg-[#0f172a] border-b border-gray-700 p-4 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-red-500 font-bold text-lg">&#128294;</span>
        <span className="font-bold text-xl tracking-tight">AlerteFeu DZ</span>
      </div>

      <div className="flex items-center gap-3">
        <a
          href="tel:14"
          className="px-3 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-semibold flex items-center gap-1"
        >
          &#128222; 14
        </a>
        <button
          onClick={handleSignout}
          className="px-3 py-2 bg-[#1e293b] hover:bg-[#334155] rounded-lg text-sm font-semibold border border-gray-600"
        >
          Déconnexion
        </button>
      </div>
    </header>
  );
}
