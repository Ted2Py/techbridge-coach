// Synthetic, non-personal "unfamiliar interface" screenshots for demos of adaptive coaching (NOT evaluation images).
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = 'font-family:Segoe UI,Arial,sans-serif;margin:0;width:1280px;height:720px;overflow:hidden;position:relative;';
const screens = {
  'email-compose': `<body style="${base}background:#f6f8fc"><div style="height:56px;background:#fff;border-bottom:1px solid #ddd;display:flex;align-items:center;padding:0 20px;gap:16px"><b style="color:#c5221f;font-size:22px">✉ WebMail</b><div style="flex:1;background:#eaf1fb;height:38px;border-radius:19px;padding:9px 16px;color:#666">Search mail</div></div>
<div style="position:absolute;left:0;top:56px;width:200px;bottom:0;background:#f6f8fc;padding:16px"><div style="background:#c2e7ff;padding:12px 16px;border-radius:14px;font-weight:700;margin-bottom:16px">✎ Compose</div><p>Inbox</p><p>Starred</p><p>Sent</p><p>Drafts</p></div>
<div style="position:absolute;right:80px;bottom:0;width:560px;height:520px;background:#fff;border-radius:12px 12px 0 0;box-shadow:0 4px 24px rgba(0,0,0,.3)"><div style="background:#404040;color:#fff;padding:10px 16px;border-radius:12px 12px 0 0">New Message</div>
<div style="padding:10px 16px;border-bottom:1px solid #eee;color:#777">To</div><div style="padding:10px 16px;border-bottom:1px solid #eee;color:#777">Subject</div><div style="height:280px;padding:16px;color:#aaa">Write your message here…</div>
<div style="position:absolute;bottom:0;left:0;right:0;padding:12px 16px;display:flex;gap:14px;align-items:center;border-top:1px solid #eee"><div style="background:#0b57d0;color:#fff;padding:9px 22px;border-radius:18px;font-weight:700">Send</div><span style="font-size:22px" title="">A</span><span style="font-size:22px">📎</span><span style="font-size:22px">🔗</span><span style="font-size:22px">☺</span><span style="font-size:22px">🖼</span><span style="font-size:22px">🗑</span></div></div></body>`,
  'wifi-flyout': `<body style="${base}background:linear-gradient(135deg,#2d6a9f,#8ec5e8)"><div style="position:absolute;right:16px;bottom:64px;width:380px;background:#f3f3f3ee;border-radius:12px;padding:20px;box-shadow:0 6px 30px rgba(0,0,0,.35)">
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px"><div style="background:#0067c0;color:#fff;border-radius:8px;padding:18px 8px;text-align:center">Wi-Fi<br><small>Not connected</small></div><div style="background:#fff;border-radius:8px;padding:18px 8px;text-align:center">Bluetooth<br><small>Off</small></div><div style="background:#fff;border-radius:8px;padding:18px 8px;text-align:center">Airplane mode</div></div>
<div style="margin-top:16px">☀ ———●———</div><div>🔊 ——●—————</div></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:48px;background:#1f1f1fee;display:flex;align-items:center;justify-content:center;gap:18px;color:#fff"><span>⊞</span><span>🔍</span><span>📁</span><span>🌐</span><span style="position:absolute;right:20px;font-size:13px">🌐 🔇 🔋 &nbsp;10:42 AM</span></div></body>`,
  'wifi-networks': `<body style="${base}background:linear-gradient(135deg,#2d6a9f,#8ec5e8)"><div style="position:absolute;right:16px;bottom:64px;width:380px;background:#f3f3f3ee;border-radius:12px;padding:16px;box-shadow:0 6px 30px rgba(0,0,0,.35)">
<div style="font-weight:700;padding:6px 8px">Wi-Fi</div><div style="background:#fff;border-radius:8px;padding:12px;margin:6px 0">📶 HomeNet-5G<br><small>Secured</small><div style="margin-top:8px;display:inline-block;background:#0067c0;color:#fff;padding:6px 18px;border-radius:6px">Connect</div></div><div style="background:#fff;border-radius:8px;padding:12px;margin:6px 0">📶 Neighbor-Guest<br><small>Secured</small></div><div style="background:#fff;border-radius:8px;padding:12px;margin:6px 0">📶 CoffeeShop-Free<br><small>Open</small></div></div>
<div style="position:absolute;left:0;right:0;bottom:0;height:48px;background:#1f1f1fee;display:flex;align-items:center;justify-content:center;gap:18px;color:#fff"><span>⊞</span><span>🔍</span><span>📁</span><span>🌐</span><span style="position:absolute;right:20px;font-size:13px">🌐 🔇 🔋 &nbsp;10:42 AM</span></div></body>`,
  'print-dialog': `<body style="${base}background:#e8e8e8"><div style="height:36px;background:#2b579a;color:#fff;padding:8px 16px">Letter to Grandson.docx - Word Processor</div>
<div style="position:absolute;left:0;top:36px;width:240px;bottom:0;background:#2b579a;color:#fff;padding:20px"><p>⟵ Back</p><p>Info</p><p>Save</p><p style="background:#fff3;padding:8px;border-radius:4px"><b>Print</b></p><p>Share</p><p>Close</p></div>
<div style="position:absolute;left:240px;top:36px;width:380px;bottom:0;background:#fff;padding:28px"><h2 style="margin:0 0 20px">Print</h2><div style="background:#2b579a;color:#fff;text-align:center;border-radius:4px;padding:18px;font-size:20px">🖶 Print</div><p style="margin-top:22px">Copies: <span style="border:1px solid #888;padding:3px 14px">1</span></p><p><b>Printer</b><br><span style="border:1px solid #bbb;display:block;padding:8px">Home Inkjet 4500 — Ready</span></p><p><b>Settings</b><br><span style="border:1px solid #bbb;display:block;padding:8px">Print All Pages</span></p><span style="border:1px solid #bbb;display:block;padding:8px">Print One Sided</span></div>
<div style="position:absolute;left:620px;top:36px;right:0;bottom:0;background:#d0d0d0;padding:30px"><div style="background:#fff;height:600px;width:440px;margin:auto;padding:30px;box-shadow:0 2px 10px #0004"><b>Dear Sam,</b><p>Thank you for the lovely card…</p></div></div></body>`,
};
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
for (const [name, html] of Object.entries(screens)) {
  await page.setContent(html);
  await page.screenshot({ path: `evaluation/demo/${name}.png` });
}
await browser.close();
writeFileSync('evaluation/demo/README.md', 'Synthetic, non-personal drawings of unfamiliar interfaces for demoing adaptive coaching. Not evaluation data.\n');
console.log('done');
