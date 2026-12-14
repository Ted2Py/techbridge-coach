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

/** Public sample screens (id -> svg). */
export const SAMPLES = {
  'settings-home': settingsHome(), 'display-brightness': displayBrightness(), 'text-size-slider': textSizeSlider(), 'home-screen': homeScreen(),
  'control-center-flashlight-off': controlCenter({ flashlightOn: false }), 'control-center-flashlight-on': controlCenter({ flashlightOn: true }),
  'fake-support-warning': fakeSupportWarning(), 'blurry-unrelated': blurry(),
};
