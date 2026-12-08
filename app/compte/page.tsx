import { requireRole } from "@/lib/auth";
import CompteClient from "@/components/compte-client";
import { textes } from "@/lib/textes";

export const dynamic = "force-dynamic";

export default async function ComptePage() {
  const { user, profile } = await requireRole(["citoyen", "entreprise", "operateur"], "/compte");
  return (
    <CompteClient
      email={user.email ?? ""}
      nom={[profile?.prenom, profile?.nom].filter(Boolean).join(" ")}
      role={textes.roles[profile?.role ?? "citoyen"]}
      telegramLie={!!profile?.messagerie_id}
      codeInitial={profile?.code_liaison ?? null}
      botUsername={process.env.TELEGRAM_BOT_USERNAME ?? null}
      consentGeoloc={!!profile?.consent_geoloc}
      consentPhotos={!!profile?.consent_photos}
    />
  );
}
