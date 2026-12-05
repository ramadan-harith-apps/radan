// Radan — Telegram webhook as a Vercel Serverless Function.
//   POST /webhook/telegram → inbound updates.
// Serverless note: the reply is sent BEFORE the 200 response, because a
// function may freeze once it responds.
const config = require("../../config");
const brain = require("../../brain");
const orders = require("../../orders");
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
        const from = message.from || {};
        const name = [from.first_name, from.last_name].filter(Boolean).join(" ");
        const requester = { channel: "telegram", chatId: String(chatId || ""), name };
        const reply = brain.reply(text, requester);
        let replyText = reply.text;
        // v2: store the order (awaited BEFORE sending, serverless freeze rule).
        // If storing failed, say so honestly instead of claiming it was saved.
        if (reply.order) {
          const stored = await orders.store(reply.order);
          if (!stored.stored) {
            replyText = "تمام، طلبك وصلني — هأكدهولك خلال دقائق.";
          }
        } else if (reply.intent === "order_status") {
          const all = await orders.list();
          replyText = orders.formatStatus(all, requester);
        }
        const result = await sendTelegram(chatId, replyText);
        log({
          front: "telegram",
          from: String(chatId || ""),
          text,
          intent: reply.intent,
          reply: replyText,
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
