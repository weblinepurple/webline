import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@/lib/supabase/admin";
import { escapeHtml, sendTelegramMessage } from "@/lib/telegram";
import { secretValide } from "@/lib/secret";

export const runtime = "nodejs";

type Update = {
  message?: { text?: string; chat?: { id: number }; from?: { first_name?: string } };
};

/**
 * Webhook du bot Telegram EXISTANT.
 * Sécurité : Telegram renvoie le secret fourni à setWebhook dans l'en-tête
 * X-Telegram-Bot-Api-Secret-Token ; toute requête sans ce secret est refusée.
 */
export async function POST(request: Request) {
  if (!secretValide(request.headers.get("x-telegram-bot-api-secret-token"), process.env.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const update = (await request.json().catch(() => null)) as Update | null;
  const texte = update?.message?.text?.trim() ?? "";
  const chatId = update?.message?.chat?.id;
  if (!chatId || !texte) return NextResponse.json({ ok: true });

  const admin = createAdminClient();
  const chat = String(chatId);
  const [commande, argument] = texte.split(/\s+/, 2);
  const cmd = commande.toLowerCase().replace(/@.*$/, "");

  if (cmd === "/start" && argument) {
    const code = argument.trim().toUpperCase();
    const { data: profil } = await admin
      .from("profiles")
      .select("id, prenom, bloque")
      .eq("code_liaison", code)
      .maybeSingle();

    if (!profil) {
      await sendTelegramMessage(chat, "❌ Code de liaison invalide ou déjà utilisé. Générez-en un nouveau dans AlerteFeu DZ › Compte.");
    } else if (profil.bloque) {
      await sendTelegramMessage(chat, "Ce compte est bloqué. Contactez l'opérateur.");
    } else {
      // Un chat Telegram ne peut être lié qu'à un seul compte
      await admin.from("profiles").update({ messagerie_id: null }).eq("messagerie_id", chat);
      await admin.from("profiles").update({ messagerie_id: chat, code_liaison: null }).eq("id", profil.id);
      await sendTelegramMessage(
        chat,
        `✅ Compte AlerteFeu DZ lié${profil.prenom ? `, ${escapeHtml(profil.prenom)}` : ""}.\n` +
          "Vous recevrez une alerte pour tout signalement à moins de 5 km de votre dernière position connue " +
          "(mise à jour à chaque ouverture de l'application).\nEnvoyez /stop pour ne plus recevoir d'alertes.\nUrgence : 14."
      );
    }
  } else if (cmd === "/start") {
    await sendTelegramMessage(
      chat,
      "Bienvenue sur AlerteFeu DZ 🔥\nPour recevoir les alertes, ouvrez l'application › Compte › « Lier Telegram », puis envoyez ici le code obtenu : /start VOTRECODE"
    );
  } else if (cmd === "/stop") {
    await admin.from("profiles").update({ messagerie_id: null }).eq("messagerie_id", chat);
    await sendTelegramMessage(chat, "🔕 Alertes désactivées. Vous pouvez relier votre compte à tout moment depuis l'application.");
  } else {
    await sendTelegramMessage(chat, "Commandes : /start CODE pour lier votre compte, /stop pour arrêter les alertes. Urgence : 14.");
  }

  return NextResponse.json({ ok: true });
}
