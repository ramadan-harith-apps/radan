// Radan — landing page as a Vercel Serverless Function.
//   GET / → the landing page, with wa.me / t.me links filled from config.
// The template is embedded here (same page as public/index.html) so the
// function does not depend on filesystem bundling of static files.
const config = require("../config");

const LANDING_TEMPLATE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>رادان — المساعد الذكي لرمضان سعيد</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; background: #0b3d2e; color: #fff; }
  .wrap { max-width: 640px; margin: 0 auto; padding: 48px 20px; text-align: center; }
  .logo { font-size: 64px; line-height: 1; }
  h1 { font-size: 44px; margin: 12px 0 4px; }
  .tag { color: #d4af37; font-size: 20px; margin: 0 0 24px; }
  p { font-size: 18px; line-height: 1.9; color: #e8f0ec; }
  .cards { display: grid; gap: 12px; margin: 28px 0; text-align: right; }
  .card { background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.18); border-radius: 14px; padding: 16px 18px; }
  .card b { display: block; font-size: 18px; margin-bottom: 4px; }
  .card span { color: #cfe0d8; font-size: 15px; line-height: 1.8; }
  .btns { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
  a.btn { display: block; padding: 16px; border-radius: 12px; font-size: 19px; font-weight: bold; text-decoration: none; color: #fff; }
  a.wa { background: #25d366; }
  a.tg { background: #229ed9; }
  a.off { opacity: .55; }
  small { display: block; margin-top: 26px; color: #9db8ac; font-size: 13px; line-height: 1.8; }
</style>
</head>
<body>
<div class="wrap">
  <div class="logo">🤖</div>
  <h1>رادان</h1>
  <p class="tag">المساعد الذكي لرمضان سعيد</p>
  <p>رادان بيجاوبك عن قنوات رمضان وصفحاته، ويجيبلك رابط أي قناة، وأحدث فيديو، وملخصات مواد كلية الزراعة — بالعربي، وباختصار، خطوة بخطوة.</p>
  <div class="cards">
    <div class="card"><b>📖 نبض الإيمان</b><span>تلاوات خاشعة لأجمل القرّاء، وشروح مواضيع عظيمة لكبار العلماء.</span></div>
    <div class="card"><b>🎓 Agri Study</b><span>شرح ملخصات كلية الزراعة: رياضيات، كيمياء، جودة واعتماد، اقتصاد، إرشاد، أرصاد، نبات.</span></div>
    <div class="card"><b>📰 أخبار أم الدنيا</b><span>صفحة أخبار على تيك توك — أخبار لحظة بلحظة.</span></div>
  </div>
  <div class="btns">
    <a class="btn wa" href="{{WHATSAPP_LINK}}">💬 كلّم رادان على واتساب{{WHATSAPP_STATE}}</a>
    <a class="btn tg" href="{{TELEGRAM_LINK}}">✈️ كلّم رادان على تيليجرام{{TELEGRAM_STATE}}</a>
  </div>
  <small>رادان بيرد على أي رقم واتساب يتربط بيه.<br>لا مكالمات صوتية في النسخة دي — قريبًا.</small>
</div>
</body>
</html>`;

module.exports = (req, res) => {
  const waDigits = (config.whatsappNumber || "").replace(/[^\d]/g, "");
  const waLink = waDigits ? `https://wa.me/${waDigits}` : "";
  const tgLink = config.telegramBotUsername
    ? `https://t.me/${config.telegramBotUsername.replace(/^@/, "")}`
    : "";
  const html = LANDING_TEMPLATE
    .replaceAll("{{WHATSAPP_LINK}}", waLink || "#")
    .replaceAll("{{TELEGRAM_LINK}}", tgLink || "#")
    .replaceAll("{{WHATSAPP_STATE}}", waLink ? "" : " (يُفعَّل بعد ربط الرقم)")
    .replaceAll("{{TELEGRAM_STATE}}", tgLink ? "" : " (يُفعَّل بعد إنشاء البوت)");
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
};
