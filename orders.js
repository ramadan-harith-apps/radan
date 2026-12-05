// Radan — order store (v2). Orders taken by the bot are appended to
// orders.json in the GitHub repo, so Muse (the builder) can read them.
// No dependencies: global fetch only. Nothing here ever throws — a store
// or list failure returns { stored: false } / [] and logs the full order
// JSON to the console, so the order can be recovered from Vercel logs.
// No token, number or credential is ever hardcoded here.
const config = require("./config");

const ORDERS_PATH = "orders.json";
const STATUS_LABELS = {
  new: "جديد",
  in_progress: "قيد التنفيذ",
  done: "تم",
  cancelled: "ملغي",
};

function apiUrl() {
  return `https://api.github.com/repos/${config.githubRepo}/contents/${ORDERS_PATH}`;
}

function rawUrl(repo, branch) {
  return `https://raw.githubusercontent.com/${repo}/${branch}/${ORDERS_PATH}`;
}

function ensureOrderFields(order) {
  const now = new Date().toISOString();
  return {
    ...order,
    id: order.id || "ORD-" + Date.now(),
    status: order.status || "new",
    createdAt: order.createdAt || now,
  };
}

// store(order) → { stored: true, id } | { stored: false, error }
// Appends via the GitHub Contents API: GET (sha + current array), PUT back.
// Retries once on a 409 (another write landed in between).
async function store(order) {
  const full = ensureOrderFields(order);
  if (!config.githubOrdersToken) {
    console.log("[radan-orders] no token, order NOT stored:", JSON.stringify(full));
    return { stored: false, error: "github_token_not_configured" };
  }
  try {
    const headers = {
      Authorization: `Bearer ${config.githubOrdersToken}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "Radan",
      "Content-Type": "application/json",
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const getRes = await fetch(`${apiUrl()}?ref=${encodeURIComponent(config.githubBranch)}`, { headers });
      let current = [];
      let sha = null;
      if (getRes.status === 200) {
        const data = await getRes.json();
        sha = data.sha || null;
        try {
          const parsed = JSON.parse(Buffer.from(data.content || "", "base64").toString("utf8"));
          current = Array.isArray(parsed) ? parsed : [];
        } catch {
          current = [];
        }
      } else if (getRes.status !== 404) {
        console.log("[radan-orders] GET failed, order NOT stored:", JSON.stringify(full));
        return { stored: false, error: `github_api_error_${getRes.status}` };
      }
      const next = [...current, full];
      const putRes = await fetch(apiUrl(), {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: `Radan: new order ${full.id}`,
          content: Buffer.from(JSON.stringify(next, null, 2), "utf8").toString("base64"),
          ...(sha ? { sha } : {}),
          branch: config.githubBranch,
        }),
      });
      if (putRes.status === 200 || putRes.status === 201) {
        return { stored: true, id: full.id };
      }
      if (putRes.status === 409 && attempt === 0) continue; // sha changed — re-read and retry once
      console.log("[radan-orders] PUT failed, order NOT stored:", JSON.stringify(full));
      return { stored: false, error: `github_api_error_${putRes.status}` };
    }
    console.log("[radan-orders] retry exhausted, order NOT stored:", JSON.stringify(full));
    return { stored: false, error: "github_api_error_409" };
  } catch (err) {
    console.log("[radan-orders] exception, order NOT stored:", JSON.stringify(full));
    return { stored: false, error: String(err) };
  }
}

// list(repo?, branch?) → array of orders, [] on any failure.
// Reads the public raw file — no token needed (the repo is public).
async function list(repo, branch) {
  try {
    const url = rawUrl(repo || config.githubRepo, branch || config.githubBranch);
    const res = await fetch(url, { headers: { "User-Agent": "Radan" } });
    if (!res.ok) return [];
    const parsed = await res.json();
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// formatStatus(orders, requester) → Arabic reply text about the sender's
// latest order, or a "no orders" message.
function formatStatus(orders, requester) {
  const mine = (orders || []).filter(
    (o) =>
      o &&
      o.requester &&
      o.requester.channel === (requester && requester.channel) &&
      String(o.requester.chatId || "") === String((requester && requester.chatId) || "")
  );
  if (mine.length === 0) {
    return (
      "مفيش طلبات مسجلة باسمك لسه.\n" +
      "لو عايز تطلب فيديو ابعت «فيديو عن ...»، ولو تطبيق ابعت «اعملي تطبيق ...»."
    );
  }
  mine.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const o = mine[0];
  const what =
    o.kind === "video"
      ? `فيديو${o.topic ? ` عن «${o.topic}»` : ""}`
      : `تطبيق${o.idea ? ` «${o.idea}»` : ""}`;
  const status = STATUS_LABELS[o.status] || o.status || "جديد";
  return `طلبك الأخير: ${what}\nرقم الطلب: ${o.id}\nالحالة: ${status}`;
}

module.exports = { store, list, formatStatus };
