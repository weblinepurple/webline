"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function DeconnexionButton() {
  const supabase = createClient();
  const router = useRouter();

  const handleSignout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  return (
    <button
      onClick={handleSignout}
      className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-white text-sm"
    >
      Se déconnecter
    </button>
  );
}
