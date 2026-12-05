// Radan — Telegram webhook as a Vercel Serverless Function.
//   POST /webhook/telegram → inbound updates.
// Serverless note: the reply is sent BEFORE the 200 response, because a
// function may freeze once it responds.
const config = require("../../config");
const brain = require("../../brain");
const { log } = require("../../logger");
const { sendTelegram } = require("../../senders");

function readJsonBody(req) {
  return new Promise((resolve) => {
    if (req.body !== undefined && req.body !== null) {
      if (typeof req.body === "object") return resolve(req.body);
      try {
        return resolve(JSON.parse(req.body));
      } catch {
        return resolve({});
      }
    }
    // Body stream already consumed (or empty): nothing to read.
    if (req.complete || req.readableEnded) return resolve({});
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        resolve({});
      }
    });
    req.on("error", () => resolve({}));
  });
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: false, error: "method_not_allowed" }));
  }

  const update = await readJsonBody(req);
  try {
    // Optional shared-secret check (set TELEGRAM_WEBHOOK_SECRET when registering).
    if (
      config.telegramWebhookSecret &&
      req.headers["x-telegram-bot-api-secret-token"] !== config.telegramWebhookSecret
    ) {
      // Ignore silently, still answer 200.
    } else {
      const message = update.message || update.edited_message;
      if (message && message.text) {
        const chatId = message.chat && message.chat.id;
        const text = message.text || "";
        const reply = brain.reply(text);
        const result = await sendTelegram(chatId, reply.text);
        log({
          front: "telegram",
          from: String(chatId || ""),
          text,
          intent: reply.intent,
          reply: reply.text,
          replySent: result.sent,
          error: result.sent ? "" : result.reason || "",
        });
      }
    }
  } catch (err) {
    log({ front: "telegram", text: "", reply: "", error: String(err) });
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  return res.end(JSON.stringify({ ok: true }));
};
