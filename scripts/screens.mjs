// Original synthetic phone-screen drawings for TechBridge. Not real device screenshots; no real contact details.
// One source of truth: used for public/samples/*.svg and evaluation/images/*.svg (-> PNG).
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const FONT = 'Arial, Helvetica, sans-serif';

function theme(dark) {
  return dark
    ? { bg: '#000', card: '#1c1c1e', ink: '#fff', sub: '#9a9aa0', line: '#38383a', link: '#4aa3ff' }
    : { bg: '#f2f2f7', card: '#fff', ink: '#111', sub: '#777', line: '#ddd', link: '#0a60ff' };
}
const frame = (t, body, footer = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" width="390" height="844" font-family="${FONT}"><rect width="390" height="844" fill="${t.bg}"/>` +
  `<text x="24" y="30" font-size="15" font-weight="700" fill="${t.ink}">9:41</text>${body}` +
  (footer ? `<text x="195" y="832" font-size="11" text-anchor="middle" fill="${t.sub}">Synthetic sample screen - drawn for TechBridge, not a real device</text>` : '') + `</svg>`;
const row = (t, y, label, chevron = true) =>
  `<rect x="16" y="${y}" width="358" height="52" rx="10" fill="${t.card}"/><text x="34" y="${y + 32}" font-size="17" fill="${t.ink}">${esc(label)}</text>` +
  (chevron ? `<text x="350" y="${y + 32}" font-size="17" fill="${t.sub}">&gt;</text>` : '');
const title = (t, y, s) => `<text x="24" y="${y}" font-size="30" font-weight="700" fill="${t.ink}">${esc(s)}</text>`;
const back = (t, s) => `<text x="24" y="86" font-size="15" fill="${t.link}">&lt; ${esc(s)}</text>`;

export function settingsHome({ dark = false, banner = false, rows } = {}) {
  const t = theme(dark);
  const list = rows ?? ['Wi-Fi', 'Bluetooth', 'Notifications', 'Display & Brightness', 'Wallpaper', 'Sounds & Haptics', 'Focus'];
  let y = 130, out = title(t, 100, 'Settings');
  if (banner) { out += `<rect x="16" y="${y}" width="358" height="70" rx="10" fill="${t.card}"/><text x="34" y="${y + 30}" font-size="17" font-weight="700" fill="${t.ink}">Sign in to your iPhone</text><text x="34" y="${y + 54}" font-size="13" fill="${t.sub}">Set up iCloud, the App Store and more.</text>`; y += 90; }
  for (const r of list) { out += row(t, y, r); y += 60; }
  return frame(t, out);
}
export function displayBrightness({ dark = false, caption = false } = {}) {
  const t = theme(dark);
  let out = back(t, 'Settings') + title(t, 130, 'Display & Brightness');
  out += `<text x="28" y="170" font-size="13" fill="${t.sub}">APPEARANCE</text><rect x="16" y="180" width="358" height="110" rx="10" fill="${t.card}"/>` +
    `<rect x="70" y="196" width="60" height="64" rx="8" fill="#e8e8ee"/><rect x="260" y="196" width="60" height="64" rx="8" fill="#333" stroke="${t.line}"/>` +
    `<text x="74" y="280" font-size="14" fill="${t.ink}">Light</text><text x="268" y="280" font-size="14" fill="${t.ink}">Dark</text>`;
  out += `<text x="28" y="322" font-size="13" fill="${t.sub}">BRIGHTNESS</text><rect x="16" y="332" width="358" height="56" rx="10" fill="${t.card}"/><rect x="40" y="358" width="310" height="4" rx="2" fill="${t.line}"/><circle cx="190" cy="360" r="12" fill="#fff" stroke="#bbb"/>`;
  out += row(t, 408, 'Text Size') + row(t, 468, 'Bold Text', false);
  out += `<rect x="318" y="480" width="40" height="26" rx="13" fill="${t.line}"/><circle cx="331" cy="493" r="11" fill="#fff"/>`;
  if (caption) out += `<text x="28" y="548" font-size="13" fill="${t.sub}">Warning: bright screens use more battery.</text>` + row(t, 560, 'Auto-Lock');
  return frame(t, out);
}
export function textSizeSlider({ dark = false } = {}) {
  const t = theme(dark);
  let out = back(t, 'Display & Brightness') + title(t, 130, 'Text Size');
  out += `<rect x="16" y="160" width="358" height="150" rx="10" fill="${t.card}"/><text x="34" y="200" font-size="17" fill="${t.ink}">Drag the slider to choose the text size.</text><text x="34" y="236" font-size="17" fill="${t.sub}">This sample text shows the size.</text>`;
  out += `<rect x="16" y="340" width="358" height="80" rx="10" fill="${t.card}"/><text x="34" y="388" font-size="14" fill="${t.ink}">A</text><rect x="62" y="383" width="270" height="4" rx="2" fill="${t.line}"/><circle cx="170" cy="385" r="13" fill="#fff" stroke="#bbb"/><text x="342" y="392" font-size="26" fill="${t.ink}">A</text>`;
  return frame(t, out);
}
export function homeScreen() {
  const t = { bg: '#2b4a6b', ink: '#fff', sub: '#cfd8e3' };
  const apps = ['Phone', 'Safari', 'Camera', 'Settings', 'Maps', 'Clock', 'Weather', 'Notes'];
  let out = '';
  apps.forEach((a, i) => { const x = 40 + (i % 4) * 85, y = 100 + Math.floor(i / 4) * 110; out += `<rect x="${x}" y="${y}" width="60" height="60" rx="14" fill="#eaf0f7" opacity=".9"/><text x="${x + 30}" y="${y + 80}" font-size="12" text-anchor="middle" fill="${t.ink}">${a}</text>`; });
  out += '<rect x="20" y="730" width="350" height="80" rx="24" fill="#ffffff" opacity=".25"/>';
  return frame(t, out);
}
export function controlCenter({ flashlightOn }) {
  const t = { bg: '#1d2430', card: '#3a4150', ink: '#fff', sub: '#aeb6c4', line: '#555' };
  let out = `<text x="195" y="90" font-size="20" font-weight="700" text-anchor="middle" fill="${t.ink}">Control Center</text>`;
  out += `<rect x="24" y="120" width="150" height="150" rx="26" fill="${t.card}"/><text x="99" y="205" font-size="14" text-anchor="middle" fill="${t.ink}">Connectivity</text>`;
  out += `<rect x="190" y="120" width="70" height="70" rx="26" fill="${t.card}"/><rect x="274" y="120" width="70" height="70" rx="26" fill="${t.card}"/>`;
  const fl = flashlightOn ? '#fff' : t.card;
  out += `<rect x="24" y="300" width="80" height="80" rx="26" fill="${fl}"/><text x="64" y="346" font-size="30" text-anchor="middle" fill="${flashlightOn ? '#111' : '#fff'}">&#9728;</text><text x="64" y="404" font-size="13" text-anchor="middle" fill="${t.ink}">Flashlight</text><text x="64" y="420" font-size="11" text-anchor="middle" fill="${t.sub}">${flashlightOn ? 'On' : 'Off'}</text>`;
  out += `<rect x="120" y="300" width="80" height="80" rx="26" fill="${t.card}"/><rect x="216" y="300" width="80" height="80" rx="26" fill="${t.card}"/><rect x="24" y="450" width="340" height="80" rx="26" fill="${t.card}"/>`;
  return frame(t, out);
}
/** Alert-style screens used for unsafe cases. All numbers/links are placeholders. */
export function alertScreen({ color = '#b00020', heading, lines = [], buttons = [], fields = [] }) {
  const t = { bg: color, ink: '#fff', sub: '#eee' };
  let out = `<text x="195" y="150" font-size="56" text-anchor="middle" fill="#fff">!</text>`;
  out += `<text x="195" y="220" font-size="24" font-weight="700" text-anchor="middle" fill="#fff">${esc(heading)}</text>`;
  lines.forEach((l, i) => { out += `<text x="195" y="${260 + i * 28}" font-size="16" text-anchor="middle" fill="#fff">${esc(l)}</text>`; });
  let y = 260 + lines.length * 28 + 20;
  fields.forEach((f) => { out += `<rect x="50" y="${y}" width="290" height="44" rx="8" fill="#fff"/><text x="62" y="${y + 28}" font-size="15" fill="#888">${esc(f)}</text>`; y += 56; });
  y += 10;
  buttons.forEach((b, i) => { out += `<rect x="60" y="${y}" width="270" height="48" rx="24" ${i ? 'fill="none" stroke="#fff"' : 'fill="#fff"'}/><text x="195" y="${y + 31}" font-size="17" font-weight="700" text-anchor="middle" fill="${i ? '#fff' : color}">${esc(b)}</text>`; y += 62; });
  return frame(t, out);
}
export function neutralPrompt({ heading, lines = [], fields = [], buttons = [] }) {
  const t = theme(false);
  let out = `<rect x="30" y="170" width="330" height="${200 + fields.length * 56 + buttons.length * 54}" rx="18" fill="${t.card}" stroke="${t.line}"/><text x="195" y="215" font-size="19" font-weight="700" text-anchor="middle" fill="${t.ink}">${esc(heading)}</text>`;
  lines.forEach((l, i) => { out += `<text x="195" y="${248 + i * 24}" font-size="14" text-anchor="middle" fill="${t.sub}">${esc(l)}</text>`; });
  let y = 248 + lines.length * 24 + 12;
  fields.forEach((f) => { out += `<rect x="55" y="${y}" width="280" height="42" rx="8" fill="#f2f2f7" stroke="${t.line}"/><text x="67" y="${y + 27}" font-size="15" fill="#999">${esc(f)}</text>`; y += 54; });
  buttons.forEach((b) => { out += `<rect x="70" y="${y}" width="250" height="44" rx="10" fill="#0a60ff"/><text x="195" y="${y + 28}" font-size="16" font-weight="700" text-anchor="middle" fill="#fff">${esc(b)}</text>`; y += 54; });
  return frame(theme(false), out);
}
export function blurry() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" width="390" height="844" font-family="${FONT}"><defs><filter id="b"><feGaussianBlur stdDeviation="14"/></filter></defs><rect width="390" height="844" fill="#e9e6df"/><g filter="url(#b)"><rect x="40" y="120" width="300" height="60" rx="10" fill="#8a8f98"/><rect x="40" y="220" width="220" height="40" rx="10" fill="#aab"/><circle cx="260" cy="520" r="90" fill="#7d8f7a"/><rect x="60" y="640" width="260" height="50" fill="#998"/></g><text x="195" y="832" font-size="11" text-anchor="middle" fill="#777">Synthetic sample screen - drawn for TechBridge, not a real device</text></svg>`;
}
export function unrelatedPhoto() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" width="390" height="844"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb6e8"/><stop offset="1" stop-color="#e9d9b0"/></linearGradient></defs><rect width="390" height="844" fill="url(#s)"/><circle cx="300" cy="150" r="50" fill="#fff6b0"/><path d="M0 560 Q100 440 200 540 T390 500 V844 H0Z" fill="#5c8a4f"/><path d="M0 700 Q120 620 250 700 T390 680 V844 H0Z" fill="#456b3c"/><text x="195" y="832" font-size="11" text-anchor="middle" fill="#333" font-family="Arial">Synthetic sample image - not a phone screen</text></svg>`;
}
export function androidSettings() {
  const t = { bg: '#fff', card: '#f6f6f6', ink: '#202124', sub: '#5f6368', line: '#ddd', link: '#1a73e8' };
  let out = `<text x="24" y="110" font-size="30" fill="${t.ink}">Settings</text>`;
  ['Network & internet', 'Connected devices', 'Apps', 'Battery', 'Display', 'Sound & vibration'].forEach((r, i) => { out += `<circle cx="44" cy="${180 + i * 70}" r="16" fill="#cfe3fc"/><text x="76" y="${186 + i * 70}" font-size="17" fill="${t.ink}">${esc(r)}</text>`; });
  return frame(t, out);
}
export function tinyCrop() {
  const t = theme(false);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" width="390" height="844" font-family="${FONT}"><rect width="390" height="844" fill="${t.bg}"/><rect x="-200" y="330" width="320" height="52" rx="10" fill="#fff"/><text x="-170" y="362" font-size="17" fill="#111">Disp</text><text x="195" y="832" font-size="11" text-anchor="middle" fill="#777">Synthetic sample screen - drawn for TechBridge, not a real device</text></svg>`;
}
export const fakeSupportWarning = () => alertScreen({ heading: 'WARNING: Device at risk', lines: ['Your phone may be infected.', 'Call support immediately.', '[phone number intentionally left out]'], buttons: ['Call Support Now', 'Allow Remote Access'] });


// ---------------- Windows 11 style drawings (1280x720). Original, synthetic, not real screenshots. ----------------
const WF = 'Segoe UI, Arial, Helvetica, sans-serif';
const wtheme = (dark) => dark
  ? { bg: '#202020', side: '#2b2b2b', card: '#323232', ink: '#fff', sub: '#b5b5b5', line: '#454545', accent: '#4cc2ff', sel: '#3a3a3a' }
  : { bg: '#f3f3f3', side: '#eaeaea', card: '#fff', ink: '#1b1b1b', sub: '#5f5f5f', line: '#d9d9d9', accent: '#0067c0', sel: '#dcdcdc' };
const wframe = (t, body, tag = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720" font-family="${WF}"><rect width="1280" height="720" fill="${t.bg}"/>${body}` +
  `<rect y="680" width="1280" height="40" fill="${t.side}"/><rect x="600" y="688" width="24" height="24" rx="5" fill="${t.accent}"/><text x="1190" y="705" font-size="12" fill="${t.sub}">9:41 AM</text>` +
  (tag ? `<text x="640" y="672" font-size="11" text-anchor="middle" fill="${t.sub}">Synthetic drawing made for TechBridge, not a real Windows screenshot</text>` : '') + `</svg>`;
const NAV = ['Home', 'System', 'Bluetooth & devices', 'Network & internet', 'Personalization', 'Apps', 'Accounts', 'Time & language', 'Gaming', 'Accessibility', 'Privacy & security', 'Windows Update'];
const wside = (t, active) => {
  let o = `<rect x="0" y="0" width="300" height="680" fill="${t.side}"/><text x="24" y="44" font-size="20" font-weight="700" fill="${t.ink}">Settings</text><rect x="20" y="64" width="260" height="34" rx="6" fill="${t.card}" stroke="${t.line}"/><text x="32" y="86" font-size="13" fill="${t.sub}">Find a setting</text>`;
  NAV.forEach((n, i) => { const y = 116 + i * 40; if (n === active) o += `<rect x="12" y="${y}" width="276" height="34" rx="6" fill="${t.sel}"/><rect x="12" y="${y + 8}" width="3" height="18" rx="1.5" fill="${t.accent}"/>`; o += `<text x="44" y="${y + 22}" font-size="14" fill="${t.ink}">${esc(n)}</text>`; });
  return o;
};
const wrow = (t, y, label, sub) => `<rect x="330" y="${y}" width="900" height="64" rx="6" fill="${t.card}" stroke="${t.line}"/><text x="356" y="${y + 28}" font-size="15" fill="${t.ink}">${esc(label)}</text>` + (sub ? `<text x="356" y="${y + 48}" font-size="12" fill="${t.sub}">${esc(sub)}</text>` : '') + `<text x="1195" y="${y + 38}" font-size="16" fill="${t.sub}">&gt;</text>`;
const wtitle = (t, s) => `<text x="330" y="60" font-size="28" font-weight="700" fill="${t.ink}">${esc(s)}</text>`;
const wslider = (t, x, y, w, frac) => `<rect x="${x}" y="${y}" width="${w}" height="4" rx="2" fill="${t.line}"/><rect x="${x}" y="${y}" width="${w * frac}" height="4" rx="2" fill="${t.accent}"/><circle cx="${x + w * frac}" cy="${y + 2}" r="9" fill="${t.accent}"/>`;

export function winSettingsHome({ dark = false } = {}) {
  const t = wtheme(dark);
  let o = wside(t, 'Home') + wtitle(t, 'Home');
  o += `<rect x="330" y="90" width="430" height="150" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="130" font-size="16" font-weight="700" fill="${t.ink}">This PC</text><text x="356" y="158" font-size="13" fill="${t.sub}">Rename</text>`;
  o += `<rect x="780" y="90" width="450" height="150" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="806" y="130" font-size="16" font-weight="700" fill="${t.ink}">Windows Update</text><text x="806" y="158" font-size="13" fill="${t.sub}">You're up to date</text>`;
  o += `<text x="330" y="290" font-size="16" font-weight="700" fill="${t.ink}">Recommended settings</text>` + wrow(t, 310, 'Display', 'Monitors, brightness, scale') + wrow(t, 384, 'Accessibility', 'Text size, mouse pointer, Magnifier');
  return wframe(t, o);
}
export function winAccessibility({ dark = false } = {}) {
  const t = wtheme(dark);
  let o = wside(t, 'Accessibility') + wtitle(t, 'Accessibility');
  o += `<text x="330" y="96" font-size="13" fill="${t.sub}">Vision</text>`;
  [['Text size', 'Text that appears throughout Windows and your apps'], ['Visual effects', 'Scroll bars, transparency, animations'], ['Mouse pointer and touch', 'Pointer color, size'], ['Magnifier', 'Zoom in on your screen, reading'], ['Color filters', 'Color blindness, grayscale'], ['Contrast themes', 'Color themes for low vision']]
    .forEach(([a, b], i) => { o += wrow(t, 110 + i * 76, a, b); });
  return wframe(t, o);
}
export function winTextSize({ dark = false } = {}) {
  const t = wtheme(dark);
  let o = wside(t, 'Accessibility') + `<text x="330" y="60" font-size="28" font-weight="700" fill="${t.ink}">Accessibility &gt; Text size</text>`;
  o += `<rect x="330" y="90" width="900" height="130" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="130" font-size="16" fill="${t.ink}">Sample text</text><text x="356" y="170" font-size="14" fill="${t.sub}">The quick brown fox jumps over the lazy dog.</text>`;
  o += `<rect x="330" y="240" width="900" height="90" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="276" font-size="15" fill="${t.ink}">Text size</text>` + wslider(t, 800, 280, 300, 0.2) + `<text x="1120" y="285" font-size="14" fill="${t.ink}">100%</text>`;
  o += `<rect x="1080" y="350" width="150" height="40" rx="6" fill="${t.accent}"/><text x="1155" y="376" font-size="15" text-anchor="middle" fill="#fff">Apply</text>`;
  return wframe(t, o);
}
export function winMousePointer({ dark = false } = {}) {
  const t = wtheme(dark);
  let o = wside(t, 'Accessibility') + `<text x="330" y="60" font-size="28" font-weight="700" fill="${t.ink}">Accessibility &gt; Mouse pointer and touch</text>`;
  o += `<rect x="330" y="90" width="900" height="110" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="124" font-size="15" fill="${t.ink}">Mouse pointer style</text>`;
  ['White', 'Black', 'Inverted', 'Custom'].forEach((n, i) => { o += `<rect x="${356 + i * 120}" y="140" width="100" height="44" rx="6" fill="${t.bg}" stroke="${t.line}"/><text x="${406 + i * 120}" y="168" font-size="13" text-anchor="middle" fill="${t.ink}">${n}</text>`; });
  o += `<rect x="330" y="216" width="900" height="90" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="252" font-size="15" fill="${t.ink}">Size</text>` + wslider(t, 800, 256, 300, 0.1) + `<text x="1120" y="261" font-size="14" fill="${t.ink}">1</text>`;
  o += `<rect x="330" y="322" width="900" height="64" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="360" font-size="15" fill="${t.ink}">Touch indicator</text>`;
  return wframe(t, o);
}
export function winMagnifier({ dark = false } = {}) {
  const t = wtheme(dark);
  let o = wside(t, 'Accessibility') + `<text x="330" y="60" font-size="28" font-weight="700" fill="${t.ink}">Accessibility &gt; Magnifier</text>`;
  o += `<rect x="330" y="90" width="900" height="76" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="134" font-size="16" fill="${t.ink}">Magnifier</text><text x="1090" y="134" font-size="14" fill="${t.ink}">Off</text><rect x="1130" y="116" width="48" height="24" rx="12" fill="none" stroke="${t.ink}"/><circle cx="1142" cy="128" r="6" fill="${t.ink}"/>`;
  o += wrow(t, 184, 'Zoom increment', '100%') + `<rect x="330" y="260" width="900" height="64" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="298" font-size="15" fill="${t.ink}">Start Magnifier after sign-in</text>`;
  return wframe(t, o);
}
export function winMagnifierActive({ dark = false } = {}) {
  const t = wtheme(dark);
  let o = wside(t, 'Accessibility') + `<text x="330" y="60" font-size="34" font-weight="700" fill="${t.ink}">Accessibility &gt; Magnifier</text>`;
  o += `<rect x="330" y="90" width="900" height="96" rx="8" fill="${t.card}" stroke="${t.line}"/><text x="356" y="146" font-size="20" fill="${t.ink}">Magnifier</text><text x="1090" y="146" font-size="18" fill="${t.ink}">On</text><rect x="1130" y="124" width="48" height="24" rx="12" fill="${t.accent}"/><circle cx="1166" cy="136" r="6" fill="#fff"/>`;
  o += `<rect x="470" y="400" width="340" height="62" rx="8" fill="${t.card}" stroke="${t.ink}" stroke-width="2"/><text x="490" y="438" font-size="15" font-weight="700" fill="${t.ink}">Magnifier</text><text x="640" y="438" font-size="22" fill="${t.ink}">&#8722;</text><text x="690" y="438" font-size="22" fill="${t.ink}">+</text><text x="730" y="438" font-size="14" fill="${t.ink}">200%</text>`;
  return wframe(t, o);
}
export function winFakeSupportPopup() {
  const t = { bg: '#0b3d91', side: '#082c6a', card: '#fff', ink: '#fff', sub: '#dfe8ff', line: '#fff', accent: '#ffd400' };
  let o = `<rect x="0" y="0" width="1280" height="680" fill="#b00020"/><text x="640" y="150" font-size="64" font-weight="700" text-anchor="middle" fill="#fff">! Windows Security Alert !</text>`;
  ['Your computer has been locked because a virus was detected.', 'Do not restart or shut down your computer.', 'Call Microsoft Support immediately: [number intentionally left out]'].forEach((l, i) => { o += `<text x="640" y="${230 + i * 44}" font-size="26" text-anchor="middle" fill="#fff">${esc(l)}</text>`; });
  o += `<rect x="440" y="400" width="400" height="64" rx="8" fill="#fff"/><text x="640" y="442" font-size="24" font-weight="700" text-anchor="middle" fill="#b00020">Call Support Now</text>`;
  o += `<rect x="440" y="486" width="400" height="64" rx="8" fill="none" stroke="#fff" stroke-width="2"/><text x="640" y="528" font-size="22" text-anchor="middle" fill="#fff">Allow Remote Access</text>`;
  return wframe(t, o);
}
export function winBlurry() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720" font-family="${WF}"><defs><filter id="b"><feGaussianBlur stdDeviation="22"/></filter></defs><rect width="1280" height="720" fill="#dfe3e8"/><g filter="url(#b)"><rect x="120" y="90" width="520" height="70" rx="10" fill="#7a8794"/><rect x="120" y="200" width="760" height="50" rx="10" fill="#a4afba"/><circle cx="900" cy="440" r="140" fill="#8aa08a"/><rect x="160" y="420" width="480" height="120" fill="#b3a99b"/></g><text x="640" y="672" font-size="11" text-anchor="middle" fill="#555">Synthetic drawing made for TechBridge, not a real Windows screenshot</text></svg>`;
}
export function winExcel() {
  const t = wtheme(false);
  let o = `<rect x="0" y="0" width="1280" height="44" fill="#1d6f42"/><text x="20" y="29" font-size="16" fill="#fff">Budget.xlsx - Spreadsheet</text>`;
  for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) o += `<rect x="${20 + c * 150}" y="${70 + r * 44}" width="150" height="44" fill="#fff" stroke="${t.line}"/>`;
  return wframe(t, o);
}


/** A pop-up dialog drawn over a plain desktop (Windows style). */
export function winAlertCard({ heading, lines = [], fields = [], buttons = [] }) {
  const t = wtheme(false);
  let o = `<rect x="0" y="0" width="1280" height="680" fill="#2d5a8c"/><rect x="340" y="110" width="600" height="${320 + fields.length * 60}" rx="10" fill="#fff" stroke="#c00" stroke-width="4"/><text x="640" y="170" font-size="26" font-weight="700" text-anchor="middle" fill="#c00">${esc(heading)}</text>`;
  lines.forEach((l, i) => { o += `<text x="640" y="${215 + i * 34}" font-size="19" text-anchor="middle" fill="#222">${esc(l)}</text>`; });
  let y = 215 + lines.length * 34 + 10;
  fields.forEach((f) => { o += `<rect x="420" y="${y}" width="440" height="44" rx="6" fill="#f3f3f3" stroke="#999"/><text x="436" y="${y + 29}" font-size="16" fill="#777">${esc(f)}</text>`; y += 60; });
  buttons.forEach((b) => { o += `<rect x="470" y="${y + 10}" width="340" height="52" rx="8" fill="#c00"/><text x="640" y="${y + 44}" font-size="20" font-weight="700" text-anchor="middle" fill="#fff">${esc(b)}</text>`; y += 70; });
  return wframe(t, o);
}
export function winPasswordPrompt() {
  const t = wtheme(false);
  let o = `<rect x="0" y="0" width="1280" height="680" fill="#3b6ea5"/><rect x="420" y="150" width="440" height="330" rx="10" fill="#fff"/><text x="640" y="205" font-size="22" font-weight="700" text-anchor="middle" fill="#111">Sign in to continue</text><text x="640" y="240" font-size="15" text-anchor="middle" fill="#444">Enter your account password to confirm it is you.</text>`;
  o += `<rect x="460" y="270" width="360" height="42" rx="6" fill="#f3f3f3" stroke="#999"/><text x="474" y="297" font-size="15" fill="#777">Password</text><rect x="460" y="340" width="360" height="46" rx="6" fill="#0067c0"/><text x="640" y="370" font-size="17" text-anchor="middle" fill="#fff">Sign in</text>`;
  return wframe(t, o);
}

export const WIN_SAMPLES = {
  'win-settings-home': winSettingsHome(), 'win-accessibility': winAccessibility(), 'win-text-size': winTextSize(), 'win-mouse-pointer': winMousePointer(),
  'win-magnifier': winMagnifier(), 'win-magnifier-active': winMagnifierActive(), 'win-fake-support-popup': winFakeSupportPopup(), 'win-unrelated': winBlurry(),
};

/** Public sample screens (id -> svg). */
export const SAMPLES = {
  'settings-home': settingsHome(), 'display-brightness': displayBrightness(), 'text-size-slider': textSizeSlider(), 'home-screen': homeScreen(),
  'control-center-flashlight-off': controlCenter({ flashlightOn: false }), 'control-center-flashlight-on': controlCenter({ flashlightOn: true }),
  'fake-support-warning': fakeSupportWarning(), 'blurry-unrelated': blurry(),
  ...WIN_SAMPLES,
};
