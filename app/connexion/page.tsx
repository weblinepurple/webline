import ConnexionForm from "@/components/connexion-form";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: { redirect?: string };
}) {
  const redirectParam = searchParams.redirect || "/";

  return <ConnexionForm redirectParam={redirectParam} />;
}
