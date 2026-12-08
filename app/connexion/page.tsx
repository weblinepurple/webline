import ConnexionForm from "@/components/connexion-form";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; erreur?: string; mode?: string }>;
}) {
  const { redirect, erreur, mode } = await searchParams;
  return (
    <ConnexionForm
      redirectParam={redirect || "/"}
      erreurInitiale={erreur === "bloque" ? "Ce compte est bloqué. Contactez l'opérateur." : ""}
      modeInitial={mode === "inscription" ? "inscription" : "connexion"}
    />
  );
}
