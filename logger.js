// Radan — conversation logger. Every conversation is logged so the owner
// can see what people ask. One JSON line per exchange, append-only.
const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
const LOG_FILE = path.join(DATA_DIR, "conversations.jsonl");

function ensureDir() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (_) {
    // Directory already exists or cannot be created; logging must not crash the server.
  }
}

function log(entry) {
  ensureDir();
  const record = {
    ts: new Date().toISOString(),
    front: entry.front || "unknown", // "whatsapp" | "telegram"
    from: entry.from || "",
    text: entry.text || "",
    intent: entry.intent || "",
    reply: entry.reply || "",
    replySent: entry.replySent === true,
    error: entry.error || "",
  };
  try {
    fs.appendFileSync(LOG_FILE, JSON.stringify(record) + "\n");
  } catch (_) {
    // Logging failure must never break replies.
  }
}

module.exports = { log, LOG_FILE };
