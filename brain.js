// Radan — the brain. One reply logic for both fronts (WhatsApp + Telegram).
// Personality: a copy of Muse — helpful, warm, Arabic, short, step by step.
// Replies are brief on purpose: one thing at a time, no long paragraphs.
//
// Knowledge base: only facts the owner (Ramadan Saeed) has confirmed.
// Never invent a link, handle or date — if it is not here, say so.
//
// v2: order taking. "اعملي فيديو عن ..." / "اعملي تطبيق ..." are orders:
// reply() returns { text, intent, order } where order is null for
// non-orders, or an order object for video/app orders. Orders carry no
// conversational state — the serverless function has no memory across
// requests, so an order is accepted with whatever details were given and
// missing fields stay null. orders.js stores the order in the repo;
// the webhook handlers await that store before replying.

const CHANNELS = {
  nabd: {
    name: "نبض الإيمان",
    youtube: "https://www.youtube.com/@Ramooo-n9l",
    about: "تلاوات خاشعة لأجمل القرّاء وشروح مواضيع عظيمة لكبار العلماء.",
  },
  agri: {
    name: "Agri Study",
    youtube: "https://www.youtube.com/@agrystudy-u6x",
    about: "شرح ملخصات كلية الزراعة: رياضيات، كيمياء، جودة واعتماد، اقتصاد، إرشاد، أرصاد، نبات.",
    playlists: {
      "الرياضيات": "https://www.youtube.com/playlist?list=PLI5SNKoeZxYw",
      "الكيمياء": "https://www.youtube.com/playlist?list=PLdpqZrHbeZgo",
      "الجودة والاعتماد": "https://www.youtube.com/playlist?list=PLcCUOHWlGflQ",
      "الاقتصاد": "https://www.youtube.com/playlist?list=PLU16R_v5Puv4",
      "الإرشاد": "https://www.youtube.com/playlist?list=PLQuqYEjSVPmY",
      "الأرصاد": "https://www.youtube.com/playlist?list=PLOameD1EInn0",
      "النبات": "https://www.youtube.com/playlist?list=PLdHoKl5pL-2E",
    },
  },
  news: {
    name: "أخبار أم الدنيا",
    about: "صفحة أخبار على تيك توك.",
  },
};

// What is new right now — update this block when a new video goes live.
const LATEST = [
  "سلسلة الجودة والاعتماد على Agri Study اكتملت — 16 فيديو بالترتيب.",
  "سورة الملك بصوت عبد الباسط عبد الصمد على نبض الإيمان.",
];

function normalize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[ًٌٍَُِّْ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function has(text, ...words) {
  return words.some((w) => text.includes(w));
}

// Arabic-Indic digits → Western digits.
function toWesternDigits(s) {
  return (s || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function greeting() {
  return (
    "أهلاً بيك، أنا رادان، مساعد رمضان.\n" +
    "أقدر أساعدك في إيه؟\n" +
    "• رابط قناة أو صفحة\n" +
    "• أحدث فيديو\n" +
    "• ملخصات الدراسة\n" +
    "• طلب فيديو أو تطبيق — اكتب «فيديو عن ...»"
  );
}

// ---- v2: order parsing (works on the NORMALIZED text for matching,
// on the RAW text for extraction, so the topic keeps the user's wording) ----

const VIDEO_TRIGGERS = [
  "اعملي فيديو", "اعمل فيديو", "اعمل لي فيديو", "اعملي فديو", "اعمل فديو",
  "عايز فيديو", "عايزه فيديو", "عاوز فيديو", "عايز فديو", "عاوز فديو",
  "تعملي فيديو", "تعمل فيديو", "تعمللي فيديو",
  "صمم فيديو", "صمملي فيديو", "صمم فديو",
  "سوي فيديو", "انشئ فيديو", "ابغي فيديو", "ابغى فيديو",
  "ممكن فيديو", "فيديو عن", "فديو عن",
];

const APP_TRIGGERS = [
  "اعملي تطبيق", "اعمل تطبيق", "اعمل لي تطبيق", "اعملي برنامج", "اعمل برنامج",
  "عايز تطبيق", "عايزه تطبيق", "عاوز تطبيق", "عايز برنامج", "عاوز برنامج",
  "تعملي تطبيق", "تعمل تطبيق",
  "ابني تطبيق", "ابني برنامج", "صمم تطبيق", "صمملي تطبيق", "صمم برنامج",
  "سوي تطبيق", "انشئ تطبيق", "ابغي تطبيق", "ابغى تطبيق",
  "تطبيق يعمل", "برنامج يعمل",
];

const STATUS_TRIGGERS = [
  "طلبي", "طلباتي", "حاله طلبي", "حالة طلبي", "حاله الطلب", "فين طلبي",
  "طلب الفيديو وصل", "طلب التطبيق وصل", "وصل طلبي", "ايه اخبار طلبي",
  "ايه اخبار الطلب", "طلب وصل لفين", "الطلب وصل لفين",
];

function extractDuration(normalizedText) {
  const withNumber = normalizedText.match(
    /([0-9٠-٩]+)\s*(دقيقه|دقائق|دقيقتين|دقايق|ثانيه|ثواني|ثانيتين)/
  );
  if (withNumber) {
    const n = toWesternDigits(withNumber[1]);
    const unit = withNumber[2];
    const isSeconds = unit === "ثانيه" || unit === "ثواني" || unit === "ثانيتين";
    return isSeconds ? `${n} ثواني` : `${n} دقائق`;
  }
  if (normalizedText.includes("دقيقتين")) return "2 دقائق";
  if (normalizedText.includes("ثانيتين")) return "2 ثواني";
  if (/\bدقيقه\b/.test(normalizedText)) return "1 دقيقة";
  return null;
}

function extractVideoType(normalizedText) {
  if (has(normalizedText, "قران", "قرآن")) return "قرآن";
  if (has(normalizedText, "تلاوه", "تلاوة")) return "تلاوة";
  if (has(normalizedText, "شرح")) return "شرح";
  if (has(normalizedText, "ملخص")) return "ملخص";
  return null;
}

// Topic = everything after "عن" in the RAW text, minus a trailing duration clause.
function extractTopic(rawText) {
  const m = rawText.match(/(?:^|\s)عن\s+(.+)$/s);
  if (!m) return null;
  let topic = m[1].trim();
  topic = topic
    .replace(/\s*(لمده|لمدة|مدته|مدتها)?\s*[0-9٠-٩]+\s*(دقيقه|دقيقة|دقائق|دقايق|ثانيه|ثانية|ثواني)\s*$/u, "")
    .replace(/\s*(دقيقتين|ثانيتين)\s*$/u, "")
    .trim();
  if (!topic) return null;
  return topic.length > 200 ? topic.slice(0, 200) : topic;
}

function extractAppPlatform(normalizedText) {
  if (has(normalizedText, "اندرويد")) return "أندرويد";
  if (has(normalizedText, "ايفون")) return "آيفون";
  if (has(normalizedText, "كمبيوتر", "ويندوز", "حاسوب")) return "كمبيوتر";
  if (has(normalizedText, "ويب", "موقع")) return "ويب";
  return null;
}

// Idea = everything after "تطبيق"/"برنامج" in the RAW text.
function extractAppIdea(rawText) {
  const m = rawText.match(/(?:تطبيق|برنامج)\s*(.+)$/s);
  if (!m) return null;
  let idea = m[1].trim();
  idea = idea
    .replace(/^(يعمل|بيعمل|بيساعد|ل|عن|اسمه|اسم)\s+/u, "")
    .replace(/^(أندرويد|اندرويد|آيفون|ايفون|كمبيوتر|ويندوز|ويب)\s+/u, "")
    .trim();
  if (!idea) return null;
  return idea.length > 200 ? idea.slice(0, 200) : idea;
}

function makeOrder(kind, fields, requester) {
  return {
    id: "ORD-" + Date.now(),
    kind,
    topic: kind === "video" ? fields.topic || null : null,
    idea: kind === "app" ? fields.idea || null : null,
    duration: kind === "video" ? fields.duration || null : null,
    type: kind === "video" ? fields.type || null : null,
    platform: kind === "app" ? fields.platform || null : null,
    details: fields.details || "",
    requester: {
      channel: (requester && requester.channel) || "unknown",
      chatId: (requester && requester.chatId) || "",
      name: (requester && requester.name) || "",
    },
    status: "new",
    createdAt: new Date().toISOString(),
  };
}

function orderConfirmation(order) {
  const idLine = "رقم الطلب: " + order.id;
  if (order.kind === "video") {
    const what = order.topic ? `فيديو عن «${order.topic}»` : "فيديو";
    const dur = order.duration ? `\nالمدة: ${order.duration}.` : "";
    const ask = order.topic
      ? ""
      : "\nقولي موضوع الفيديو إيه — ابعت «فيديو عن ...»";
    return (
      `تمام، طلب ${what} اتسجل.\n${idLine}${dur}\n` +
      `هبعتلك الفيديو أول ما يخلص.${ask}`
    );
  }
  const what = order.idea ? `تطبيق «${order.idea}»` : "تطبيق";
  const ask = order.idea
    ? ""
    : "\nقولي التطبيق يعمل إيه — ابعت «اعملي تطبيق ...»";
  return (
    `تمام، طلب ${what} اتسجل.\n${idLine}\n` +
    `هبعتلك التطبيق أول ما يخلص.${ask}`
  );
}

// reply(rawText, requester?) → { text, intent, order }
// requester: { channel: "whatsapp"|"telegram", chatId, name } — optional;
// callers that do not know it (local server) may omit it.
function reply(rawText, requester) {
  const text = normalize(rawText);

  if (!text) return { text: greeting(), intent: "greeting", order: null };

  // ---- v2: orders FIRST — an order message may contain channel words
  // ("اعملي فيديو عن القرآن") that would otherwise match a channel intent.
  if (has(text, ...VIDEO_TRIGGERS)) {
    const order = makeOrder(
      "video",
      {
        topic: extractTopic(rawText),
        duration: extractDuration(text),
        type: extractVideoType(text),
        details: (rawText || "").trim(),
      },
      requester
    );
    return { text: orderConfirmation(order), intent: "order_video", order };
  }

  if (has(text, ...APP_TRIGGERS)) {
    const order = makeOrder(
      "app",
      {
        idea: extractAppIdea(rawText),
        platform: extractAppPlatform(text),
        details: (rawText || "").trim(),
      },
      requester
    );
    return { text: orderConfirmation(order), intent: "order_app", order };
  }

  // Order status — the handler enriches the text from orders.list().
  if (has(text, ...STATUS_TRIGGERS)) {
    return { text: "", intent: "order_status", order: null };
  }

  // Identity
  if (has(text, "انت مين", "من انت", "مين رادان", "عرف نفسك", "who are you")) {
    return { text: "أنا رادان، المساعد الذكي لرمضان سعيد.\nبجاوب عن قنواته وصفحاته، وبساعدك توصل لأي فيديو أو ملخص.", intent: "identity", order: null };
  }

  // Help / capabilities
  if (has(text, "مساعده", "مساعدة", "تقدر تعمل ايه", "ايه اللي تقدر", "الاوامر", "help")) {
    return {
      text:
        "أقدر أساعدك في:\n" +
        "• رابط أي قناة أو صفحة\n" +
        "• أحدث فيديو نزل\n" +
        "• ملخصات مواد كلية الزراعة\n" +
        "• طلب فيديو — اكتب «فيديو عن ...»\n" +
        "• طلب تطبيق — اكتب «اعملي تطبيق ...»\n" +
        "اكتب اللي محتاجه وأنا أجيبهولك.",
      intent: "help",
      order: null,
    };
  }

  // Latest / new video
  if (has(text, "جديد", "اخر فيديو", "احدث فيديو", "ايه الجديد", "فيديو جديد")) {
    return { text: "الجديد عندنا:\n• " + LATEST.join("\n• "), intent: "latest", order: null };
  }

  // نبض الإيمان
  if (has(text, "نبض الايمان", "نبض", "قران", "قرآن", "تلاوه", "تلاوة", "عبد الباسط")) {
    return {
      text:
        "قناة نبض الإيمان — تلاوات خاشعة وشروح كبار العلماء:\n" +
        CHANNELS.nabd.youtube,
      intent: "nabd",
      order: null,
    };
  }

  // Agri Study / study summaries
  if (
    has(
      text, "agri", "اجري", "زراعه", "زراعة", "مذاكره", "مذاكرة", "ملخص",
      "رياضيات", "كيمياء", "جوده", "جودة", "اقتصاد", "ارشاد", "ارصاد", "نبات"
    )
  ) {
    const lines = [
      "قناة Agri Study — شرح ملخصات كلية الزراعة:",
      CHANNELS.agri.youtube,
      "القوائم:",
    ];
    for (const [name, url] of Object.entries(CHANNELS.agri.playlists)) {
      lines.push("• " + name + ": " + url);
    }
    return { text: lines.join("\n"), intent: "agri", order: null };
  }

  // News page
  if (has(text, "اخبار", "أخبار أم الدنيا", "ام الدنيا")) {
    return { text: "صفحة أخبار أم الدنيا على تيك توك — أخبار لحظة بلحظة.", intent: "news", order: null };
  }

  // Channel / page links (generic)
  if (has(text, "رابط", "لينك", "قناه", "قناة", "صفحه", "صفحة", "تيك توك", "يوتيوب")) {
    return {
      text:
        "قنواتنا:\n" +
        "• نبض الإيمان: " + CHANNELS.nabd.youtube + "\n" +
        "• Agri Study: " + CHANNELS.agri.youtube + "\n" +
        "• أخبار أم الدنيا: على تيك توك.",
      intent: "links",
      order: null,
    };
  }

  // Thanks
  if (has(text, "شكرا", "تسلم", "جزاك الله")) {
    return { text: "العفو، في خدمتك أي وقت.", intent: "thanks", order: null };
  }

  // Greetings
  if (
    has(text, "سلام", "مرحبا", "اهلا", "هلا", "صباح", "مساء", "هاي", "hello", "hi")
  ) {
    return { text: greeting(), intent: "greeting", order: null };
  }

  // Fallback — short, with options (never a dead end, never a lecture).
  return {
    text:
      "ممكن توضح أكتر؟\n" +
      "أقدر أجيبلك: رابط قناة، أحدث فيديو، ملخص مادة — أو تطلب فيديو/تطبيق.",
    intent: "fallback",
    order: null,
  };
}

module.exports = { reply, CHANNELS, LATEST };
