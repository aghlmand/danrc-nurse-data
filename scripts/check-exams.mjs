// Weekly check of data/exams/exam-data.json (telc + Goethe dates in Türkiye for danrc.com; OSD is not included).
// Sends a short Persian report to the private review chat. Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, DRY_RUN=1 to only print.
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('data/exams/exam-data.json', 'utf8'));
const PD = '۰۱۲۳۴۵۶۷۸۹', fa = n => String(n).replace(/\d/g, d => PD[d]);
const today = new Date(Date.now() + 3.5 * 3600e3).toISOString().slice(0, 10);
const addDays = (s, n) => new Date(Date.parse(s + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const jd = s => new Date(s + 'T12:00:00Z').toLocaleDateString('fa-IR-u-ca-persian', { day: 'numeric', month: 'long' });
const problems = [], lines = [];
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(Date.parse(s));
const LN = { c1h: 'C1 Hochschule', pflege: 'Pflege B1-B2' };
for (const ex of ['telc', 'goethe']) {
  const name = ex === 'telc' ? 'telc' : 'گوته';
  let past = 0, last = '0000';
  const lv = [], U = l => LN[l] || l.toUpperCase();
  for (const [l, rows] of Object.entries(D[ex])) {
    let open = 0, next = null;
    for (const r of rows) {
      if (!isDate(r[0])) { problems.push(`${name} ${l}: تاریخ نامعتبر «${r[0]}»`); continue; }
      const dl = addDays(r[0], -D.deadline_days[ex]);
      if (r[0] < today) past++;
      if (dl >= today && r[6] !== 'full') { open++; if (!next || r[0] < next) next = r[0]; }
      if (r[0] > last) last = r[0];
      const fee = ex === 'telc' ? r[5] : r[4];
      if (!(fee > 0)) problems.push(`${name} ${LN[l] || l.toUpperCase()} ${r[0]}: هزینه ندارد`);
    }
    lv.push(`${U(l)} ${fa(open)}` + (next ? ` (بعدی ${jd(next)})` : ''));
    if (!open) problems.push(`${name} ${U(l)}: هیچ نوبت باز ندارد`);
  }
  lines.push(`<b>${name}</b>: ${lv.join(' | ')}`);
  if (last < addDays(today, 45)) problems.push(`${name}: آخرین تاریخ تقویم ${jd(last)} است؛ تاریخ‌های جدید را اضافه کنید`);
  if (past) lines.push(`${name}: ${fa(past)} نوبت گذشته در فایل (روی سایت خودکار پنهان می‌شود)`);
}
if (D.updated < addDays(today, -14)) problems.push(`فایل داده از ${jd(D.updated)} به‌روز نشده است`);
const msg = [
  `📅 <b>بررسی هفتگی تقویم telc و گوته</b> | ${jd(today)}`, '',
  ...lines, '',
  problems.length ? '⚠️ <b>نیاز به اقدام:</b>\n' + problems.map(p => '• ' + p).join('\n') : '✅ مشکلی دیده نشد.',
  '', 'تاریخ‌های جدید را از مراکز بگیرید و برای Claude بفرستید تا فایل داده و صفحه‌ها به‌روز شوند.',
  'صفحه‌ها: https://danrc.com/post/telc-tr | https://danrc.com/post/goethe-tr'
].join('\n');
console.log(msg);
if (process.env.DRY_RUN === '1') process.exit(0);
const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: msg, parse_mode: 'HTML', disable_web_page_preview: true })
});
if (!r.ok) { console.error(await r.text()); process.exit(1); }
