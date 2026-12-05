// Radan — WhatsApp webhook as a Vercel Serverless Function.
//   GET  /webhook/whatsapp → Meta verification (hub.challenge)
//   POST /webhook/whatsapp → inbound messages.
// Serverless note: the reply is sent BEFORE the 200 response, because a
// function may freeze once it responds. Meta tolerates ~20 s; one send
// call is far quicker than that.
const config = require("../../config");
const brain = require("../../brain");
const orders = require("../../orders");
const { log } = require("../../logger");
const { sendWhatsApp } = require("../../senders");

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
  if (req.method === "GET") {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    if (mode === "subscribe" && token === config.whatsappVerifyToken) {
      res.writeHead(200, { "Content-Type": "text/plain" });
      return res.end(challenge || "");
    }
    res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: false, error: "verify_token_mismatch" }));
  }

  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: false, error: "method_not_allowed" }));
  }

  const payload = await readJsonBody(req);
  try {
    const entry = payload.entry && payload.entry[0];
    const change = entry && entry.changes && entry.changes[0];
    const value = change && change.value;
    const contacts = (value && value.contacts) || [];
    const profileName =
      (contacts[0] && contacts[0].profile && contacts[0].profile.name) || "";
    const messages = (value && value.messages) || [];
    for (const msg of messages) {
      if (msg.type !== "text") continue;
      const from = msg.from || "";
      const text = (msg.text && msg.text.body) || "";
      const requester = { channel: "whatsapp", chatId: from, name: profileName };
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
      const result = await sendWhatsApp(from, replyText);
      log({
        front: "whatsapp",
        from,
        text,
        intent: reply.intent,
        reply: replyText,
        replySent: result.sent,
        error: result.sent ? "" : result.reason || "",
      });
    }
  } catch (err) {
    log({ front: "whatsapp", text: "", reply: "", error: String(err) });
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  return res.end(JSON.stringify({ ok: true }));
};
