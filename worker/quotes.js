// Cloudflare Worker: returns a random quote as an animated SVG in the profile's style.
// The same programming-quote list the old quotes-github-readme widget used.
const SOURCE = "https://raw.githubusercontent.com/mudroljub/programming-quotes-api/master/data/quotes.json";
const FALLBACK = [{ q: "Small things, built well.", a: "zxce3" }];

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function wrap(text, width = 56) {
  const lines = [""];
  for (const word of text.trim().split(/\s+/)) {
    const line = lines[lines.length - 1];
    if (line && line.length + word.length + 1 > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

export function render({ q, a }) {
  let n = 0;
  const lines = wrap(q);
  const text = lines.map((line, row) => {
    let x = 430 - (line.length * 12) / 2;
    return line.split(" ").map((word) => {
      const centre = x + word.length * 6;
      x += (word.length + 1) * 12;
      return `<text class="w" x="${centre}" y="${28 + row * 30}" style="animation-delay:${(n++ * 0.12).toFixed(2)}s">${escape(word)}</text>`;
    }).join("");
  }).join("");
  const y = 28 + lines.length * 30;
  const bars = ["#2e9e4f", "#fbc02d", "#e53935"].map((c, i) =>
    `<rect class="bar" x="${370 + i * 42}" y="${y + 18}" width="36" height="4" rx="2" fill="${c}" style="animation-delay:-${i * 0.25}s"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 ${y + 30}" width="860" height="${y + 30}">` +
    `<style>text{font:600 20px ui-monospace,Menlo,Consolas,monospace;fill:#8b949e;text-anchor:middle}` +
    `.by{font-size:14px}.w{opacity:0;transform-box:fill-box;animation:w .6s ease-out forwards}` +
    `@keyframes w{0%{opacity:0;transform:translateY(14px)}60%{opacity:1;transform:translateY(-4px)}100%{opacity:1;transform:translateY(0)}}` +
    `.bar{transform-box:fill-box;transform-origin:center;animation:beat .8s ease-in-out infinite alternate}@keyframes beat{to{transform:scaleX(.55)}}` +
    `@media (prefers-reduced-motion:reduce){.w{opacity:1;animation:none}.bar{animation:none}}</style>` +
    `${text}<text class="by" x="430" y="${y}">${escape(a)}</text>${bars}</svg>`;
}

export default {
  async fetch() {
    let quotes = FALLBACK;
    try {
      const res = await fetch(SOURCE, { cf: { cacheTtl: 3600, cacheEverything: true } });
      const list = (await res.json()).filter((x) => x?.text && x.text.length <= 220).map((x) => ({ q: x.text, a: x.author }));
      if (res.ok && list.length) quotes = list;
    } catch {}
    return new Response(render(quotes[Math.floor(Math.random() * quotes.length)]), {
      headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "no-cache, no-store, max-age=0" },
    });
  },
};
