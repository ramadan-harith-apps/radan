// Radan — one webhook server, two fronts (WhatsApp Cloud API + Telegram).
// Zero external dependencies: Node built-ins only, so it runs on any free host.
//   GET  /                    landing page (links filled from config when set)
//   GET  /health              { ok: true }
//   GET  //webhook/whatsapp    Meta webhook verification (hub.challenge)
//   POST /webhook/whatsapp    WhatsApp inbound messages
//   POST /webhook/telegram    Telegram inbound updates
// All secrets come from environment variables. Nothing is hardcoded.
const http = require("http");
const fs = require("fs");
const path = require("path");

const config = require("./config");
const brain = require("./brain");
const { log } = require("./logger");
const { sendWhatsApp, sendTelegram } = require("./senders");

const LANDING_TEMPLATE = fs.readFileSync(
  path.join(__dirname, "public", "index.html"),
  "utf8"
);

function landingPage() {
  const waDigits = (config.whatsappNumber || "").replace(/[^\d]/g, "");
  const waLink = waDigits ? `https://wa.me/${waDigits}` : "";
  const tgLink = config.telegramBotUsername
    ? `https://t.me/${config.telegramBotUsername.replace(/^@/, "")}`
    : "";
  return LANDING_TEMPLATE
    .replaceAll("{{WHATSAPP_LINK}}", waLink || "#")
    .replaceAll("{{TELEGRAM_LINK}}", tgLink || "#")
    .replaceAll("{{WHATSAPP_STATE}}", waLink ? "" : " (يُفعَّل بعد ربط الرقم)")
    .replaceAll("{{TELEGRAM_STATE}}", tgLink ? "" : " (يُفعَّل بعد إنشاء البوت)");
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) req.destroy(); // 1 MB cap
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  const payload = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(payload);
}

// ---- WhatsApp ----
async function handleWhatsAppPost(req, res) {
  const raw = await readBody(req);
  let payload;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    return sendJson(res, 400, { ok: false, error: "bad_json" });
  }
  // Meta requires a fast 200 even before we finish processing.
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true }));

  try {
    const entry = payload.entry && payload.entry[0];
    const change = entry && entry.changes && entry.changes[0];
    const value = change && change.value;
    const messages = (value && value.messages) || [];
    for (const msg of messages) {
      if (msg.type !== "text") continue;
      const from = msg.from || "";
      const text = (msg.text && msg.text.body) || "";
      const reply = brain.reply(text);
      const result = await sendWhatsApp(from, reply.text);
      log({
        front: "whatsapp",
        from,
        text,
        intent: reply.intent,
        reply: reply.text,
        replySent: result.sent,
        error: result.sent ? "" : result.reason || "",
      });
    }
  } catch (err) {
    log({ front: "whatsapp", text: "", reply: "", error: String(err) });
  }
}

// ---- Telegram ----
async function handleTelegramPost(req, res) {
  const raw = await readBody(req);
  let update;
  try {
    update = JSON.parse(raw || "{}");
  } catch {
    return sendJson(res, 400, { ok: false, error: "bad_json" });
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true }));

  try {
    // Optional shared-secret check (set TELEGRAM_WEBHOOK_SECRET when registering).
    if (
      config.telegramWebhookSecret &&
      req.headers["x-telegram-bot-api-secret-token"] !== config.telegramWebhookSecret
    ) {
      return;
    }
    const message = update.message || update.edited_message;
    if (!message || !message.text) return;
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
  } catch (err) {
    log({ front: "telegram", text: "", reply: "", error: String(err) });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(landingPage());
  }

  if (req.method === "GET" && url.pathname === "/health") {
    return sendJson(res, 200, {
      ok: true,
      whatsapp: Boolean(config.whatsappToken && config.whatsappPhoneNumberId),
      telegram: Boolean(config.telegramBotToken),
      whatsappNumber: config.whatsappNumber || null,
    });
  }

  if (url.pathname === "/webhook/whatsapp" && req.method === "GET") {
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode === "subscribe" && token === config.whatsappVerifyToken) {
      res.writeHead(200, { "Content-Type": "text/plain" });
      return res.end(challenge || "");
    }
    return sendJson(res, 403, { ok: false, error: "verify_token_mismatch" });
  }

  if (url.pathname === "/webhook/whatsapp" && req.method === "POST") {
    return handleWhatsAppPost(req, res);
  }

  if (url.pathname === "/webhook/telegram" && req.method === "POST") {
    return handleTelegramPost(req, res);
  }

  return sendJson(res, 404, { ok: false, error: "not_found" });
});

server.listen(config.port, () => {
  console.log(`Radan listening on port ${config.port}`);
  console.log(`WhatsApp configured: ${Boolean(config.whatsappToken && config.whatsappPhoneNumberId)}`);
  console.log(`Telegram configured: ${Boolean(config.telegramBotToken)}`);
  console.log(`WhatsApp number: ${config.whatsappNumber || "(not set — any linked number works once configured)"}`);
});
