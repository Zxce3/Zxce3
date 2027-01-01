// Pure renderer: (weather, log, now) -> SVG string. No I/O, so the Worker and the local preview share it.
// Everything is inlined because GitHub shows READMEs' SVGs as <img>: no scripts, no external files.
import { art, fonts } from './assets.mjs';

const INK = '#111111', PAPER = '#f6f5ef', RED = '#e8341c', GOLD = '#ffc400', GREEN = '#009a4e', KRAFT = '#c9a06c';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const r1 = (n) => Math.round(n * 10) / 10;

// Same deterministic "hand-made" irregularity as zxce3.net.
const rand = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Outline of a scrap of paper. `sides` picks which edges are torn rather than cut. */
function torn(seed, x, y, w, h, sides = 'tblr', depth = 7) {
  const at = (i) => rand(seed + i * 1.37) * depth;
  const nx = Math.max(6, Math.round(w / 14)), ny = Math.max(5, Math.round(h / 14));
  const pts = [];
  for (let i = 0; i <= nx; i++) pts.push([x + (w * i) / nx, y + (sides.includes('t') ? at(i) : 0)]);
  for (let i = 1; i < ny; i++) pts.push([x + w - (sides.includes('r') ? at(i + 40) : 0), y + (h * i) / ny]);
  for (let i = nx; i >= 0; i--) pts.push([x + (w * i) / nx, y + h - (sides.includes('b') ? at(i + 80) : 0)]);
  for (let i = ny - 1; i > 0; i--) pts.push([x + (sides.includes('l') ? at(i + 120) : 0), y + (h * i) / ny]);
  return 'M' + pts.map((p) => p.map(r1).join(' ')).join('L') + 'Z';
}
const scrap = (d, fill, tex = 'paper') => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#${tex})"/>`;
const img = (name, x, y, w, extra = '') => `<image href="${art[name].src}" x="${x}" y="${y}" width="${w}" height="${r1((w * art[name].h) / art[name].w)}" ${extra}/>`;

export function weatherKind(code) {
  if (code === 0) return ['clear', 'clear'];
  if (code <= 2) return ['partly', 'some clouds'];
  if (code === 3) return ['cloud', 'overcast'];
  if (code === 45 || code === 48) return ['cloud', 'fog'];
  if (code >= 51 && code <= 57) return ['rain', 'drizzle'];
  if (code >= 61 && code <= 67) return ['rain', 'rain'];
  if (code >= 80 && code <= 82) return ['rain', 'showers'];
  if (code >= 95) return ['storm', 'thunderstorm'];
  return ['cloud', 'cloudy'];
}

export function ago(iso, now) {
  const m = Math.max(0, Math.round((now - new Date(iso)) / 60000));
  return m < 60 ? `${m}m` : m < 2880 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
}

/** The street outside, drawn in a 260x204 box. */
function street(kind, day) {
  const wet = kind === 'rain' || kind === 'storm';
  const sky = !day ? '#1a2130' : wet ? '#a9aca6' : kind === 'cloud' ? '#c9cac2' : '#f3dfa0';
  const cloud = !day ? '#4a5060' : wet ? '#62655f' : PAPER;
  let s = `<rect width="260" height="204" fill="${sky}"/>`;
  if (!day) s += [[22, 30], [60, 62], [104, 22], [140, 74], [232, 92], [84, 100]].map(([x, y], i) => `<circle class="star" style="animation-delay:${-i * 0.7}s" cx="${x}" cy="${y}" r="2" fill="${GOLD}"/>`).join('');
  if (kind === 'clear' || kind === 'partly' || !day)
    s += day
      ? '<circle cx="196" cy="58" r="46" fill="#ffc400"/><circle cx="196" cy="58" r="46" fill="url(#reds)"/>'
      : `<circle cx="196" cy="52" r="32" fill="${PAPER}"/><circle cx="208" cy="44" r="27" fill="${sky}"/>`;
  s += scrap(torn(31, -10, 128, 290, 50, 't', 16), day ? GREEN : '#0b4a2c') + `<path d="${torn(31, -10, 128, 290, 50, 't', 16)}" fill="url(#dots)" opacity=".35"/>`;
  s += img('tugu', 20, 36, 86) + img('angkringan', 158, 98, 88);
  if (kind !== 'clear') {
    const puff = (x, y, k, cls) => `<g class="${cls}"><path transform="translate(${x} ${y}) scale(${k})" d="M14 46Q-4 44 2 28Q8 16 22 20Q28 0 50 4Q68 6 72 22Q92 16 100 30Q106 46 88 46Z" fill="${cloud}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></g>`;
    s += puff(112, 14, 1.05, 'drift') + (kind === 'partly' ? '' : puff(-8, 4, 1.15, 'drift slow') + puff(178, 50, 0.85, 'drift slow'));
  }
  if (kind === 'storm') s += `<path class="bolt" d="M150 56L128 102H146L134 142L172 90H152L164 56Z" fill="${GOLD}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  s += `<rect y="176" width="260" height="28" fill="${INK}"/><path d="M0 191H260" stroke="${PAPER}" stroke-width="2.5" stroke-dasharray="16 12"/>`;
  const ride = (n, w, ground) => img(n, 0, r1(ground - (w * art[n].h) / art[n].w), w);
  // Each drives the way it faces. Indonesia keeps left, so the near lane runs leftward.
  s += `<g class="ride taxi">${ride('taxi', 86, 183)}</g><g class="ride becak">${ride('becak', 92, 202)}</g><g class="ride scooter">${ride('scooter', 84, 203)}</g>`;
  if (wet) s += Array.from({ length: 26 }, (_, i) => `<path class="drop" style="animation-duration:${r1(0.7 + rand(i) * 0.5)}s;animation-delay:-${r1(rand(i + 50) * 2)}s" d="M${r1(rand(i + 90) * 310)} -40l-${r1(3 + rand(i) * 2)} ${r1(18 + rand(i + 9) * 14)}" stroke="${day ? INK : '#9fc0e8'}" stroke-width="2.4"/>`).join('');
  return s;
}

/** MEMET ZX in the site's ransom-note letters. */
function name(x, y) {
  const L = [['M', 'dela', INK, PAPER, 62], ['e', 'serif', PAPER, INK, 52], ['m', 'marker', RED, '#fff', 60], ['E', 'type', KRAFT, INK, 52], ['T', 'dela', GOLD, INK, 56], null, ['Z', 'dela', GREEN, '#fff', 56], ['X', 'serif', INK, GOLD, 58]];
  const size = { dela: 50, serif: 64, marker: 52, type: 62 };
  let cx = x, s = '';
  L.forEach((l, n) => {
    if (!l) { cx += 20; return; }
    const [ch, face, bg, fg, w] = l, dy = (rand(n + 30) - 0.5) * 12, rot = (rand(n + 3) - 0.5) * 11;
    s += `<g transform="translate(${r1(cx + w / 2)} ${r1(y + dy)}) rotate(${r1(rot)})"><g class="slap" style="animation-delay:${n * 70}ms"><g filter="url(#lift)">${scrap(torn(n + 60, -w / 2, -36, w, 72, n % 2 ? 'tb' : 'lr', 4.5), bg)}</g><text class="${face}" y="${{ dela: 18, serif: 17, marker: 17, type: 24 }[face]}" text-anchor="middle" font-size="${size[face]}" fill="${fg}">${ch}</text></g></g>`;
    cx += w + 1;
  });
  return s;
}

const COLS = 39, ROW = 43, SHOWN = 4;
function screen(log, now) {
  const items = log.length ? log : [{ repo: 'github', text: 'quiet on the wire right now', at: now.toISOString() }];
  // Private repos get their name blacked out. The bar's width comes from the date, not the name.
  const bar = (e) => 70 + Math.round(rand(+e.at.slice(8, 10)) * 60);
  const row = (e, i) => `<g transform="translate(0 ${i * ROW})"><text y="14" font-size="15.5"><tspan fill="${GOLD}">${esc((e.age || ago(e.at, now)).padStart(3, '\u00a0'))}</tspan><tspan x="${e.private ? 46 + bar(e) : 36}" fill="${e.private ? '#8d8d86' : '#35d07f'}">${esc(clip(e.repo, 34))}</tspan></text>${e.private ? `<path d="${torn(bar(e), 36, 1, bar(e), 15, 'lr', 5)}" fill="#35d07f"/>` : ''}<text x="36" y="32" font-size="14.5" fill="${PAPER}">${esc(clip(e.text, COLS))}</text></g>`;
  const n = items.length, rolls = n > SHOWN;
  // The log rolls up one entry at a time, then loops seamlessly onto a repeat of its first rows.
  const step = 100 / n;
  const frames = Array.from({ length: n }, (_, i) => `${r1(i * step)}%,${r1((i + 0.82) * step)}%{transform:translateY(${-i * ROW}px)}`).join('') + `100%{transform:translateY(${-n * ROW}px)}`;
  const css = rolls ? `.roll{animation:roll ${n * 2.6}s cubic-bezier(.5,0,.3,1) infinite}@keyframes roll{${frames}}` : '';
  return { css, body: `<g class="roll">${[...items, ...(rolls ? items.slice(0, SHOWN + 1) : [])].map(row).join('')}</g>` };
}

export function renderRoom({ weather, log = [], now = new Date() }) {
  const hour = +now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false });
  const day = weather ? weather.isDay : hour >= 6 && hour < 18;
  const [kind, label] = weather ? weatherKind(weather.code) : ['partly', ''];
  const outside = weather ? `${Math.round(weather.temp)}°C, ${label}` : 'have a look';
  const push = log.find((e) => e.push);
  const tape = (x, y, w, rot, fill = '#e2cb8a') => `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0L3 4L0 8L3 12L0 16L3 20L0 24H${w}L${w - 3} 20L${w} 16L${w - 3} 12L${w} 8L${w - 3} 4L${w} 0Z" fill="${fill}" opacity=".86"/>`;
  const scr = screen(log, now);
  const sheet = torn(9, 648, 42, 322, 480, 'tblr', 9), batik = torn(4, 590, 22, 230, 330, 'tblr', 8);
  const desk = torn(77, -12, 486, 1024, 130, 't', 9);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600" width="1000" height="600" role="img" aria-label="${esc(`Memet's desk in Yogyakarta. Outside the window: ${outside}.${push ? ` Last push: ${push.repo}, ${ago(push.at, now)} ago.` : ''}`)}">
<style>
@font-face{font-family:Typed;src:url(${fonts.type})}
@font-face{font-family:Dela;src:url(${fonts.dela})}
@font-face{font-family:Mark;src:url(${fonts.marker})}
text{font-family:Typed,'Courier New',monospace}
.dela{font-family:Dela,'Arial Black',sans-serif}.marker{font-family:Mark,cursive}.serif{font-family:Georgia,'Times New Roman',serif;font-weight:700;font-style:italic}
.label{font:700 12.5px 'Space Grotesk',system-ui,sans-serif;letter-spacing:1.6px;fill:#fff}
.slap,.cat,.beat{transform-box:fill-box;transform-origin:center}
.slap{animation:slap .42s cubic-bezier(.2,1.3,.4,1) backwards}
@keyframes slap{from{opacity:0;transform:scale(1.35)}60%{opacity:1;transform:scale(.97)}}
.drop{animation:pour 1s linear infinite}@keyframes pour{to{transform:translate(-44px,270px)}}
.drift{animation:drift 13s ease-in-out infinite alternate}.slow{animation-duration:21s;animation-direction:alternate-reverse}@keyframes drift{from{transform:translateX(-12px)}to{transform:translateX(22px)}}
.star{animation:star 4s ease-in-out infinite}@keyframes star{50%{opacity:.25}}
.bolt{animation:bolt 6s infinite}@keyframes bolt{0%,88%,91%,100%{opacity:0}89%,90%,93%,96%{opacity:1}}
.ride{animation:left 30s linear infinite backwards}.taxi{animation-name:right}.becak{animation-delay:5s}.scooter{animation-name:zip;animation-delay:19s}
@keyframes right{from{transform:translateX(-100px)}20%,100%{transform:translateX(280px)}}@keyframes left{from{transform:translateX(280px)}42%,100%{transform:translateX(-100px)}}@keyframes zip{from{transform:translateX(280px)}14%,100%{transform:translateX(-100px)}}
.cat{animation:peek 17s ease-in-out 3s infinite;transform:translateY(74px)}@keyframes peek{0%,12%,72%,100%{transform:translateY(74px)}18%,66%{transform:none}42%{transform:rotate(-7deg)}}
.beat{transform-origin:50% 100%;animation:beat .72s ease-in-out infinite}@keyframes beat{50%{transform:scale(1.02,.965)}}
.cur{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
${scr.css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.cat{transform:none}.ride{transform:translateX(150px)}.taxi,.scooter{display:none}.bolt{opacity:1}}
</style>
<defs>
<pattern id="paper" width="320" height="320" patternUnits="userSpaceOnUse"><image href="${art.paper.src}" width="320" height="320"/></pattern>
<pattern id="grain" width="320" height="320" patternUnits="userSpaceOnUse"><image href="${(day ? art.paper : art.paperLight).src}" width="320" height="320"/></pattern>
<pattern id="reds" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="3.7" fill="${RED}"/></pattern>
<pattern id="pales" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="3.7" fill="${PAPER}"/></pattern>
<pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle cx="3.5" cy="3.5" r="2" fill="${INK}"/></pattern>
<pattern id="kawung" width="52" height="52" patternUnits="userSpaceOnUse"><g transform="scale(.9286)"><rect width="56" height="56" fill="${INK}"/>${[0, 90, 180, 270].map((a) => `<g transform="rotate(${a} 28 28)"><path d="M26 26C12 28 2 16 3 3 16 2 28 12 26 26Z" fill="${PAPER}"/><path d="M22 22 10 10" stroke="${INK}" stroke-width="2"/></g>`).join('')}<g fill="${GOLD}"><circle cx="28" cy="28" r="2.5"/><circle cy="28" r="2"/><circle cx="56" cy="28" r="2"/><circle cx="28" r="2"/><circle cx="28" cy="56" r="2"/></g></g></pattern>
<filter id="lift" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="3" dy="5" stdDeviation="2.2" flood-opacity="${day ? 0.34 : 0.6}"/></filter>
<filter id="hard" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="7" dy="5" stdDeviation="0" flood-opacity=".28"/></filter>
<linearGradient id="emboss" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".22" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient>
<linearGradient id="beam" x2="0" y2="1"><stop stop-color="${GOLD}" stop-opacity=".75"/><stop offset="1" stop-color="${GOLD}" stop-opacity=".25"/></linearGradient>
<clipPath id="room"><rect width="1000" height="600"/></clipPath><clipPath id="panes"><rect width="260" height="204"/></clipPath>
<clipPath id="above"><rect width="1000" height="502"/></clipPath><clipPath id="crt"><rect width="338" height="166"/></clipPath>
</defs>
<g clip-path="url(#room)">
<rect width="1000" height="600" fill="${day ? '#d5d6cf' : '#1c1d1b'}"/><rect width="1000" height="600" fill="url(#grain)"/>

<g clip-path="url(#above)">
<g transform="rotate(-6 705 190)" filter="url(#lift)"><path d="${batik}" fill="url(#kawung)"/></g>
<g transform="rotate(2.5 810 280)"><g filter="url(#lift)">${scrap(sheet, GOLD)}</g></g>
${day ? '<circle cx="792" cy="232" r="146" fill="url(#reds)"/>' : `<circle cx="792" cy="232" r="146" fill="#1a2130"/><circle cx="792" cy="232" r="146" fill="url(#pales)"/><circle cx="846" cy="180" r="92" fill="${GOLD}"/>`}
${img('ink', 648, 92, 420, 'opacity=".9"')}
<g filter="url(#hard)">${img('me', 588, 88, 420)}</g>
</g>

<g transform="translate(26 110)">
<g transform="translate(31 31)" clip-path="url(#panes)">${street(kind, day)}<g class="cat">${img('cat', 166, 132, 82)}</g></g>
<g filter="url(#lift)">${img('window', 0, 0, 322)}</g>
</g>
${name(30, 62)}

<g filter="url(#lift)">${scrap(desk, KRAFT)}</g><path d="M0 503H1000" stroke="${INK}" stroke-width="5"/><path d="${torn(78, -12, 566, 1024, 60, 't', 6)}" fill="url(#dots)" opacity=".5"/>

${day ? '' : '<path d="M322 436L214 503H420L346 408Z" fill="url(#beam)"/>'}<g filter="url(#lift)">${img('lamp', 222, 352, 128)}</g>
<g class="beat">${img('boombox', 24, 398, 214)}</g>
<g transform="rotate(-9 150 560)" filter="url(#lift)">${img('cassette', 176, 530, 84)}</g>

<g transform="translate(300 222)">
<g filter="url(#lift)">${img('laptop', 0, 0, 486)}</g>
<rect x="62" y="26" width="358" height="216" rx="7" fill="#121311"/>
<g transform="translate(74 34)">
<text y="13" font-size="13.5" fill="#8d8d86">$ tail -f ~/github.log<tspan class="cur" fill="${GREEN}"> _</tspan></text><path d="M0 22H338" stroke="#4a4a46" stroke-width="2" stroke-dasharray="5 4"/>
<g transform="translate(0 27)" clip-path="url(#crt)">${scr.body}</g>
</g></g>

<g filter="url(#lift)">${img('esteh', 770, 424, 112)}</g>

<g transform="rotate(-3 890 520)"><g filter="url(#lift)">${scrap(`M868 452H992${'q-5 3.5 0 7'.repeat(17)}V571H868${'q5 -3.5 0 -7'.repeat(17)}Z`, PAPER)}</g>
<text x="882" y="477" font-size="12.5" fill="${INK}">Outside, Jogja</text><text x="882" y="496" font-size="14.5" fill="${INK}">${esc(outside.split(', ')[0])}</text><text x="882" y="512" font-size="13" fill="${INK}">${esc(outside.split(', ')[1] || '')}</text>
<path d="M880 521H982" stroke="#8a8a84" stroke-width="2" stroke-dasharray="6 4"/>
<text x="882" y="539" font-size="12.5" fill="${INK}">Last push${push ? ', ' + ago(push.at, now) : ''}</text><text x="882" y="557" font-size="13" fill="${INK}">${esc(clip(push?.repo || 'soon', 14))}</text></g>
${tape(905, 440, 52, -6)}

<g transform="translate(40 556) rotate(-2)" filter="url(#lift)"><rect width="104" height="27" rx="2" fill="#a91f0c"/><rect width="104" height="27" rx="2" fill="url(#emboss)"/><text class="label" x="52" y="18" text-anchor="middle">ZXCE3.NET</text></g>
</g>
</svg>`;
}
