// Radan — senders. One function per front; the brain decides the text,
// these only deliver it. If a token is not configured, sending is skipped
// (the reply is still logged) so the server works before accounts are linked.
const config = require("./config");

async function sendWhatsApp(to, text) {
  if (!config.whatsappToken || !config.whatsappPhoneNumberId) {
    return { sent: false, reason: "whatsapp_not_configured" };
  }
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${config.whatsappPhoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.whatsappToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: { preview_url: false, body: text },
        }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { sent: false, reason: "whatsapp_api_error", detail: data };
    return { sent: true, messageId: data.messages && data.messages[0] && data.messages[0].id };
  } catch (err) {
    return { sent: false, reason: "whatsapp_network_error", detail: String(err) };
  }
}

async function sendTelegram(chatId, text) {
  if (!config.telegramBotToken) {
    return { sent: false, reason: "telegram_not_configured" };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { sent: false, reason: "telegram_api_error", detail: data };
    return { sent: true, messageId: data.result && data.result.message_id };
  } catch (err) {
    return { sent: false, reason: "telegram_network_error", detail: String(err) };
  }
}

module.exports = { sendWhatsApp, sendTelegram };
