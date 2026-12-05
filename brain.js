// Radan — the brain. One reply logic for both fronts (WhatsApp + Telegram).
// Personality: a copy of Muse — helpful, warm, Arabic, short, step by step.
// Replies are brief on purpose: one thing at a time, no long paragraphs.
//
// Knowledge base: only facts the owner (Ramadan Saeed) has confirmed.
// Never invent a link, handle or date — if it is not here, say so.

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

function greeting() {
  return (
    "أهلاً بيك، أنا رادان، مساعد رمضان.\n" +
    "أقدر أساعدك في إيه؟\n" +
    "• رابط قناة أو صفحة\n" +
    "• أحدث فيديو\n" +
    "• ملخصات الدراسة"
  );
}

function reply(rawText) {
  const text = normalize(rawText);

  if (!text) return { text: greeting(), intent: "greeting" };

  // Identity
  if (has(text, "انت مين", "من انت", "مين رادان", "عرف نفسك", "who are you")) {
    return { text: "أنا رادان، المساعد الذكي لرمضان سعيد.\nبجاوب عن قنواته وصفحاته، وبساعدك توصل لأي فيديو أو ملخص.", intent: "identity" };
  }

  // Help / capabilities
  if (has(text, "مساعده", "مساعدة", "تقدر تعمل ايه", "ايه اللي تقدر", "الاوامر", "help")) {
    return {
      text:
        "أقدر أساعدك في:\n" +
        "• رابط أي قناة أو صفحة\n" +
        "• أحدث فيديو نزل\n" +
        "• ملخصات مواد كلية الزراعة\n" +
        "اكتب اللي محتاجه وأنا أجيبهولك.",
      intent: "help",
    };
  }

  // Latest / new video
  if (has(text, "جديد", "اخر فيديو", "احدث فيديو", "ايه الجديد", "فيديو جديد")) {
    return { text: "الجديد عندنا:\n• " + LATEST.join("\n• "), intent: "latest" };
  }

  // نبض الإيمان
  if (has(text, "نبض الايمان", "نبض", "قران", "قرآن", "تلاوه", "تلاوة", "عبد الباسط")) {
    return {
      text:
        "قناة نبض الإيمان — تلاوات خاشعة وشروح كبار العلماء:\n" +
        CHANNELS.nabd.youtube,
      intent: "nabd",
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
    return { text: lines.join("\n"), intent: "agri" };
  }

  // News page
  if (has(text, "اخبار", "أخبار أم الدنيا", "ام الدنيا")) {
    return { text: "صفحة أخبار أم الدنيا على تيك توك — أخبار لحظة بلحظة.", intent: "news" };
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
    };
  }

  // Thanks
  if (has(text, "شكرا", "تسلم", "جزاك الله")) {
    return { text: "العفو، في خدمتك أي وقت.", intent: "thanks" };
  }

  // Greetings
  if (
    has(text, "سلام", "مرحبا", "اهلا", "هلا", "صباح", "مساء", "هاي", "hello", "hi")
  ) {
    return { text: greeting(), intent: "greeting" };
  }

  // Fallback — short, with options (never a dead end, never a lecture).
  return {
    text:
      "ممكن توضح أكتر؟\n" +
      "أقدر أجيبلك: رابط قناة، أحدث فيديو، أو ملخص مادة.",
    intent: "fallback",
  };
}

module.exports = { reply, CHANNELS, LATEST };
