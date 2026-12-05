// Radan — configuration. Everything comes from environment variables.
// No token, number or credential is ever hardcoded here.
// WhatsApp number is CONFIGURABLE: any number the user links in the Meta app
// works — set WHATSAPP_NUMBER (and the matching PHONE_NUMBER_ID) and restart.
function env(name, fallback = "") {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

module.exports = {
  port: parseInt(env("PORT", "3000"), 10),

  // WhatsApp Cloud API (Meta) — set after creating the Meta app.
  whatsappToken: env("WHATSAPP_TOKEN"),
  whatsappPhoneNumberId: env("WHATSAPP_PHONE_NUMBER_ID"),
  // The number Radan answers on. Any linked number works; change it here
  // (or in the hosting dashboard) whenever the user links a different one.
  whatsappNumber: env("WHATSAPP_NUMBER"),
  whatsappVerifyToken: env("WHATSAPP_VERIFY_TOKEN", "radan-verify"),

  // Telegram Bot API — set after creating the bot with @BotFather.
  telegramBotToken: env("TELEGRAM_BOT_TOKEN"),
  telegramBotUsername: env("TELEGRAM_BOT_USERNAME"),
  telegramWebhookSecret: env("TELEGRAM_WEBHOOK_SECRET"),

  // v2: order store — orders are appended to orders.json in this repo via
  // the GitHub Contents API. Token: fine-grained PAT, Contents read+write.
  githubOrdersToken: env("GITHUB_ORDERS_TOKEN"),
  githubRepo: env("GITHUB_REPO", "ramadan-harith-apps/radan"),
  githubBranch: env("GITHUB_BRANCH", "main"),

  // Public URL of this server (used only for display / webhook docs).
  publicUrl: env("PUBLIC_URL", ""),
};
