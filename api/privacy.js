// Radan — privacy policy page as a Vercel Serverless Function.
//   GET /privacy → the privacy policy (Arabic). Required by Meta to
//   publish the Radan app (the publish flow needs a Privacy Policy URL).
module.exports = (req, res) => {
  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>سياسة الخصوصية — رادان</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif; background: #0b3d2e; color: #fff; }
  .wrap { max-width: 640px; margin: 0 auto; padding: 48px 20px; }
  h1 { font-size: 32px; margin: 0 0 8px; }
  h2 { font-size: 20px; margin: 28px 0 8px; color: #d4af37; }
  p, li { font-size: 17px; line-height: 1.9; color: #e8f0ec; }
  small { display: block; margin-top: 28px; color: #9db8ac; font-size: 13px; line-height: 1.8; }
  a { color: #d4af37; }
</style>
</head>
<body>
<div class="wrap">
  <h1>سياسة الخصوصية — رادان</h1>
  <p>آخر تحديث: 5 ديسمبر 2026</p>
  <p>رادان مساعد ذكي يرد على رسائلك على واتساب وتيليجرام، ويجيب عن قنوات رمضان سعيد وصفحاته وملخصات مواد كلية الزراعة.</p>
  <h2>ما البيانات التي نعالجها؟</h2>
  <ul>
    <li>نص الرسائل التي ترسلها للبوت، واسمك ورقم هاتفك أو اسم المستخدم كما يوفّره واتساب أو تيليجرام — وذلك فقط للرد عليك.</li>
    <li>إذا طلبت فيديو أو تطبيقًا، نحفظ تفاصيل طلبك (الموضوع والمدة أو فكرة التطبيق) لتنفيذه.</li>
  </ul>
  <h2>كيف نستخدم بياناتك؟</h2>
  <p>نستخدمها فقط للرد على رسائلك وتنفيذ طلباتك. لا نبيع بياناتك ولا نشاركها مع أي طرف ثالث لأغراض إعلانية، ولا نستخدمها لغير الغرض الذي أرسلتها من أجله.</p>
  <h2>أين تُعالج بياناتك؟</h2>
  <p>تصل رسائلك عبر واتساب (Meta) وتيليجرام، ويخضع كلٌّ منهما لسياسة الخصوصية الخاصة به. يستضيف موقع رادان خدمة Vercel.</p>
  <h2>الاحتفاظ بالبيانات وحذفها</h2>
  <p>لا نحتفظ بنسخة من محادثاتك بعد انتهاء الرد، باستثناء تفاصيل الطلبات التي لم تُنفذ بعد. يمكنك في أي وقت أن تطلب حذف طلبك بمراسلة البوت أو مراسلتنا مباشرة.</p>
  <h2>تواصل معنا</h2>
  <p>لأي سؤال عن هذه السياسة، راسل البوت على <a href="https://t.me/Radan_AI_Bot">تيليجرام</a> أو على <a href="https://wa.me/15551692327">واتساب</a>.</p>
  <small>رادان — المساعد الذكي لرمضان سعيد.</small>
</div>
</body>
</html>`;
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
};
