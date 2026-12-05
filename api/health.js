// Radan — health check as a Vercel Serverless Function.
//   GET /health → { ok: true, ... }
const config = require("../config");

module.exports = (req, res) => {
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(
    JSON.stringify({
      ok: true,
      whatsapp: Boolean(config.whatsappToken && config.whatsappPhoneNumberId),
      telegram: Boolean(config.telegramBotToken),
      whatsappNumber: config.whatsappNumber || null,
    })
  );
};
