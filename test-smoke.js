// Radan — smoke test. Runs the server on a test port and exercises every
// route with plain HTTP, no accounts needed. Exit 0 = all checks passed.
const { spawn } = require("child_process");
const path = require("path");

const PORT = 3457;
const BASE = `http://127.0.0.1:${PORT}`;
let failures = 0;

function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
}

function get(p) {
  return fetch(BASE + p).then(async (r) => ({ status: r.status, text: await r.text() }));
}
function post(p, body) {
  return fetch(BASE + p, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, text: await r.text() }));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // The v2 order tests must run with no GitHub token configured.
  const childEnv = { ...process.env, PORT: String(PORT), WHATSAPP_VERIFY_TOKEN: "radan-verify" };
  delete childEnv.GITHUB_ORDERS_TOKEN;
  const child = spawn("node", [path.join(__dirname, "server-render.js")], {
    env: childEnv,
    stdio: "ignore",
  });
  await sleep(1200);
  try {
    // Landing page
    let r = await get("/");
    check("landing page 200 + contains Radan", r.status === 200 && r.text.includes("رادان"));

    // Health (the local server is server-render.js — the Render path, which
    // has no orders field; api/health.js is tested directly below instead)
    r = await get("/health");
    check("health 200 + ok", r.status === 200 && JSON.parse(r.text).ok === true);

    // WhatsApp verification — good token
    r = await get("/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=radan-verify&hub.challenge=CHALLENGE123");
    check("whatsapp verify good token echoes challenge", r.status === 200 && r.text === "CHALLENGE123");

    // WhatsApp verification — bad token
    r = await get("/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=x");
    check("whatsapp verify bad token 403", r.status === 403);

    // WhatsApp inbound (no token configured -> logged, not sent, still 200)
    r = await post("/webhook/whatsapp", {
      entry: [{ changes: [{ value: { messages: [{ from: "201000000000", type: "text", text: { body: "رابط قناة نبض الإيمان" } }] } }] }],
    });
    check("whatsapp inbound 200", r.status === 200);

    // Telegram inbound (no token configured -> logged, not sent, still 200)
    r = await post("/webhook/telegram", {
      message: { chat: { id: 12345 }, text: "ايه الجديد؟" },
    });
    check("telegram inbound 200", r.status === 200);

    // Bad JSON
    const bad = await fetch(BASE + "/webhook/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    check("bad json 400", bad.status === 400);

    // 404
    r = await get("/nope");
    check("unknown route 404", r.status === 404);

    // Brain checks (direct)
    const brain = require("./brain");
    const t1 = brain.reply("السلام عليكم").text;
    check("brain greeting Arabic", t1.includes("رادان"));
    const t2 = brain.reply("رابط قناة نبض الإيمان").text;
    check("brain nabd link", t2.includes("https://www.youtube.com/@Ramooo-n9l"));
    const t3 = brain.reply("ايه الجديد؟").text;
    check("brain latest", t3.includes("الجودة"));
    const t4 = brain.reply("ملخصات الرياضيات").text;
    check("brain agri playlists", t4.includes("https://www.youtube.com/@agrystudy-u6x") && t4.includes("PLI5SNKoeZxYw"));
    const t5 = brain.reply("كلام مش مفهوم خالص").text;
    check("brain fallback short", t5.length < 200 && t5.includes("ممكن توضح"));
    check("brain non-order returns order null", brain.reply("السلام عليكم").order === null);

    // v2 — order intents (direct, no network, no token)
    const req = { channel: "telegram", chatId: "123", name: "اختبار" };
    const o1 = brain.reply("اعملي فيديو عن سورة الملك", req);
    check("brain video order with topic", o1.intent === "order_video" && o1.order && o1.order.kind === "video" && o1.order.topic === "سورة الملك", o1.order ? o1.order.topic : "no order");
    check("brain video order id + text", o1.order && o1.order.id.startsWith("ORD-") && o1.text.includes(o1.order.id) && o1.text.includes("سورة الملك"));
    check("brain video order requester", o1.order && o1.order.requester.channel === "telegram" && o1.order.requester.chatId === "123");
    const o2 = brain.reply("اعملي فيديو");
    check("brain video order no topic", o2.intent === "order_video" && o2.order && o2.order.topic === null && o2.text.includes("موضوع الفيديو"));
    const o3 = brain.reply("اعملي فيديو عن الرياضيات مدته 5 دقائق");
    check("brain video order duration", o3.order && o3.order.duration === "5 دقائق" && o3.order.topic === "الرياضيات", o3.order ? `${o3.order.topic} / ${o3.order.duration}` : "no order");
    const o4 = brain.reply("عايز فيديو عن القرآن");
    check("brain video order beats nabd intent", o4.intent === "order_video" && o4.order && o4.order.type === "قرآن");
    const o5 = brain.reply("عايز فيديو عن الرياضيات");
    check("brain video order beats agri intent", o5.intent === "order_video" && o5.order && o5.order.topic === "الرياضيات");
    const a1 = brain.reply("اعملي تطبيق يحسب الزكاة", req);
    check("brain app order", a1.intent === "order_app" && a1.order && a1.order.kind === "app" && a1.order.idea.includes("الزكاة") && a1.order.platform === null, a1.order ? a1.order.idea : "no order");
    const a2 = brain.reply("عايز تطبيق أندرويد للمذاكرة");
    check("brain app order platform", a2.order && a2.order.platform === "أندرويد" && a2.order.idea.includes("مذاكرة"), a2.order ? `${a2.order.idea} / ${a2.order.platform}` : "no order");
    const a3 = brain.reply("اعملي تطبيق");
    check("brain app order no idea", a3.intent === "order_app" && a3.order && a3.order.idea === null && a3.text.includes("التطبيق يعمل إيه"));
    const s1 = brain.reply("حالة طلبي");
    check("brain order status intent", s1.intent === "order_status" && s1.order === null);

    // v2 — orders module (no token, no network to GitHub)
    delete process.env.GITHUB_ORDERS_TOKEN;
    const orders = require("./orders");
    const stored = await orders.store({ kind: "video", topic: "اختبار", details: "test" });
    check("orders.store no token returns stored:false", stored.stored === false && typeof stored.error === "string");
    const realFetch = global.fetch;
    try {
      global.fetch = async () => { throw new Error("offline"); };
      const listed = await orders.list();
      check("orders.list returns [] on failure", Array.isArray(listed) && listed.length === 0);
    } finally {
      global.fetch = realFetch;
    }
    const fakeOrders = [
      { id: "ORD-1", kind: "video", topic: "سورة الملك", status: "new", createdAt: "2026-12-05T10:00:00.000Z", requester: { channel: "telegram", chatId: "123" } },
      { id: "ORD-2", kind: "app", idea: "حاسبة زكاة", status: "done", createdAt: "2026-12-05T11:00:00.000Z", requester: { channel: "whatsapp", chatId: "999" } },
    ];
    const st1 = orders.formatStatus(fakeOrders, { channel: "telegram", chatId: "123" });
    check("orders.formatStatus latest for sender", st1.includes("سورة الملك") && st1.includes("ORD-1") && st1.includes("جديد"), st1.replace(/\n/g, " | "));
    const st2 = orders.formatStatus(fakeOrders, { channel: "telegram", chatId: "000" });
    check("orders.formatStatus no orders", st2.includes("مفيش طلبات"));

    // v2 — api/health.js directly (the Vercel handler): orders flag follows
    // the token, never exposes its value.
    function callHealth() {
      delete require.cache[require.resolve("./config")];
      delete require.cache[require.resolve("./api/health")];
      const health = require("./api/health");
      let body = "";
      const res = { writeHead() {}, end(chunk) { body = chunk; } };
      health({}, res);
      return JSON.parse(body);
    }
    delete process.env.GITHUB_ORDERS_TOKEN;
    check("health orders false without token", callHealth().orders === false);
    process.env.GITHUB_ORDERS_TOKEN = "dummy-token-for-test";
    const hTrue = callHealth();
    check("health orders true with token", hTrue.orders === true && !JSON.stringify(hTrue).includes("dummy-token-for-test"));
    delete process.env.GITHUB_ORDERS_TOKEN;

    // Log file got entries
    await sleep(300);
    const fs = require("fs");
    const logPath = path.join(__dirname, "data", "conversations.jsonl");
    const lines = fs.existsSync(logPath) ? fs.readFileSync(logPath, "utf8").trim().split("\n") : [];
    check("conversations logged (>=2)", lines.length >= 2, `${lines.length} lines`);
    const last = JSON.parse(lines[lines.length - 1]);
    check("log entry has front+reply", last.front === "telegram" && last.reply.length > 0);
  } finally {
    child.kill();
  }
  console.log(failures === 0 ? "\nALL SMOKE TESTS PASSED" : `\n${failures} FAILURES`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("smoke test crashed:", e);
  process.exit(1);
});
