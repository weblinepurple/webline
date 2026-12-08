"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { textes } from "@/lib/textes";

interface ConnexionFormProps {
  redirectParam: string;
}

export default function ConnexionForm({ redirectParam }: ConnexionFormProps) {
  const supabase = createClient();
  const router = useRouter();

  const isSafeRedirect = (path: string) => {
    return path.startsWith("/") && !path.startsWith("//");
  };

  const safeRedirect = isSafeRedirect(redirectParam) ? redirectParam : "/";

  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }

    if (password.length < 6) {
      setError(textes.connexion.erreurMotDePasseCourt);
      return;
    }

    setLoading(true);

    try {
      if (mode === "connexion") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authError) {
          if (authError.message.includes("Invalid login")) {
            setError(textes.connexion.erreurIdentifiants);
          } else {
            setError(authError.message);
          }
          setLoading(false);
          return;
        }
      } else {
        const { error: authError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (authError) {
          if (
            authError.message.includes("already registered") ||
            authError.message.includes("déjà utilisé")
          ) {
            setError(textes.connexion.erreurEmailDejaUtilise);
          } else {
            setError(authError.message);
          }
          setLoading(false);
          return;
        }
      }

      router.push(safeRedirect);
    } catch {
      setError(textes.connexion.erreurInconnu);
      setLoading(false);
    }
  };

  const bascule =
    mode === "connexion"
      ? textes.connexion.basculeConnexion
      : textes.connexion.basculeInscription;
  const bouton = mode === "connexion" ? textes.connexion.seConnecter : textes.connexion.creerCompte;

  return (
    <div className="min-h-screen bg-[#0f172a] text-white flex flex-col items-center justify-center p-4">
      <h1 className="text-2xl font-bold mb-2">{textes.connexion.titre}</h1>
      <p className="text-gray-300 mb-8">{textes.connexion.sousTitre}</p>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 bg-[#1e293b] p-6 rounded-lg"
      >
        <div>
          <label className="block text-sm text-gray-400 mb-1">
            {textes.connexion.email}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full px-3 py-2 bg-[#0f172a] border border-gray-600 rounded text-white focus:outline-none focus:border-red-500"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">
            {textes.connexion.motDePasse}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full px-3 py-2 bg-[#0f172a] border border-gray-600 rounded text-white focus:outline-none focus:border-red-500"
          />
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3 rounded font-semibold transition-colors ${
            loading
              ? "bg-gray-600 cursor-not-allowed"
              : "bg-red-600 hover:bg-red-700"
          }`}
        >
          {loading ? "Chargement..." : bouton}
        </button>
      </form>

      <p className="mt-4 text-sm text-gray-400 text-center">
        {bascule}
        <button
          onClick={() =>
            setMode(mode === "connexion" ? "inscription" : "connexion")
          }
          className="ml-1 text-red-400 hover:underline"
        >
          {mode === "connexion" ? "Créer un compte" : "Se connecter"}
        </button>
      </p>
    </div>
  );
}
