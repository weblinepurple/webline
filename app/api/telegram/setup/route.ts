import { NextResponse } from "next/server";
import { telegramApi } from "@/lib/telegram";
import { secretDeRequete, secretValide } from "@/lib/secret";

export const runtime = "nodejs";

/**
 * Enregistre le webhook du bot existant vers ${APP_URL}/api/telegram.
 * À appeler une fois après le déploiement :
 *   https://<app>.onrender.com/api/telegram/setup?secret=<CRON_SECRET>
 */
export async function GET(request: Request) {
  if (!secretValide(secretDeRequete(request), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!appUrl || !secret || !process.env.TELEGRAM_BOT_TOKEN) {
    return NextResponse.json(
      { error: "Variables manquantes : APP_URL, TELEGRAM_WEBHOOK_SECRET et TELEGRAM_BOT_TOKEN sont requises." },
      { status: 500 }
    );
  }
  const webhook = await telegramApi("setWebhook", {
    url: `${appUrl}/api/telegram`,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  const moi = await telegramApi("getMe", {});
  const info = await telegramApi("getWebhookInfo", {});
  return NextResponse.json({ webhook, bot: moi.result, info: info.result });
}
