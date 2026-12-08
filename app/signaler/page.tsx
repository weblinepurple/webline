import { requireRole } from "@/lib/auth";
import SignalerForm from "@/components/signaler-form";

export const dynamic = "force-dynamic";

export default async function SignalerPage() {
  await requireRole(["citoyen", "entreprise", "operateur"], "/signaler");
  return <SignalerForm />;
}
