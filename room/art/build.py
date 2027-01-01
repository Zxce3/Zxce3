"""Bundles the room's artwork into ../assets.mjs.
New props are drawn here, then printed with the same treatment as the zxce3.net stickers.
Usage (site repo checked out next door, or set SITE):
  uv run --no-project --with playwright,opencv-python-headless,numpy,pillow,fonttools,brotli python room/art/build.py"""
import asyncio, base64, io, json, os, re, subprocess, sys, tempfile, urllib.request, zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2
from PIL import Image

HERE = Path(__file__).resolve().parent
SITE = Path(os.environ.get('SITE', HERE.parents[2] / 'personal-websites'))
ART = SITE / 'static/art'
K, W, R, Y, G, C = '#111111', '#f6f5ef', '#e8341c', '#ffc400', '#009a4e', '#c9a06c'
DEFS = f'''<defs><pattern id="d" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle cx="4.5" cy="4.5" r="2.7" fill="{K}"/></pattern></defs>'''

def svg(w, h, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{DEFS}'
            f'<g stroke="{K}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" fill="none">{body}</g></svg>')

def rect(x, y, w, h, f='none', rx=0, x2=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" {x2}/>'

def path(d, f='none', x2=''):
    return f'<path d="{d}" fill="{f}" {x2}/>'

NS = 'stroke="none"'
CDN = 'https://cdn.jsdelivr.net/npm/@fontsource/{name}/files/{name}-latin-400-normal.woff2'

def laptop():
    b = rect(70, 10, 660, 420, C, 24) + path('M70 380h660v26q0 24-24 24H94q-24 0-24-24z', 'url(#d)', NS) + rect(70, 10, 660, 420, 'none', 24)
    b += rect(98, 36, 604, 362, K, 12) + f'<circle cx="400" cy="23" r="4" fill="{K}" {NS}/>'
    b += path('M70 438H730L788 524H12Z', W) + path('M560 438H730L788 524H600Z', 'url(#d)', NS) + path('M70 438H730L788 524H12Z')
    for r in range(3):                                   # keys
        y, inset = 450 + r * 15, 92 - r * 9
        n = 15; span = 800 - inset * 2; kw = span / n
        b += ''.join(rect(round(inset + i * kw, 1), y, round(kw - 7, 1), 9, R if (r, i) == (1, 14) else Y if (r, i) == (0, 0) else K, 2, NS) for i in range(n))
    b += path('M330 498H470L478 518H322Z', C, 'stroke-width="5"') + path('M12 524H788V536Q788 548 772 548H28Q12 548 12 536Z', K)
    return svg(800, 560, b)

def window():
    b = path('M20 20H620V500H20ZM52 52V468H304V52ZM336 52V468H588V52Z', G, 'fill-rule="evenodd"')
    b += path('M588 20H620V500H588Z', 'url(#d)', NS) + path('M20 20H620V500H20Z')
    b += rect(308, 250, 24, 50, Y, 8, 'stroke-width="6"')
    b += rect(4, 500, 632, 40, C, 4) + path('M330 500H636V540H330Z', 'url(#d)', NS) + rect(4, 500, 632, 40, 'none', 4)
    return svg(640, 548, b)

def lamp():
    b = path('M60 392 L44 232 L150 110', 'none', 'stroke-width="24"') + path('M60 392 L44 232 L150 110', 'none', f'stroke="{W}" stroke-width="8"')
    b += f'<circle cx="44" cy="232" r="15" fill="{Y}"/>' + rect(8, 388, 124, 28, R, 10)
    b += f'<circle cx="214" cy="158" r="26" fill="{Y}"/>'
    b += path('M128 96L176 44Q196 26 214 48L282 148Q226 150 178 214L122 128Q112 112 128 96Z', R) + path('M214 48L282 148Q250 150 218 172Z', 'url(#d)', NS)
    b += path('M128 96L176 44Q196 26 214 48L282 148Q226 150 178 214L122 128Q112 112 128 96Z')
    return svg(300, 424, b)

def limb(d, colour, w=24):
    """A thick limb with an ink outline."""
    return path(d, 'none', f'stroke-width="{w + 14}"') + path(d, 'none', f'stroke="{colour}" stroke-width="{w}"')

def circ(x, y, r, f='none', x2=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {x2}/>'

def ridden(name, behind='', front='', headroom=0):
    """One of the site's vehicle drawings with people added behind and in front of it."""
    s = (SITE / f'art/stickers/{name}.svg').read_text()
    w, h = map(int, re.search(r'viewBox="0 0 (\d+) (\d+)"', s).groups())
    body = s[s.index('<g stroke='):s.rindex('</g>')]
    tag = body[:body.index('>') + 1]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {-headroom} {w} {h + headroom}" width="{w}" height="{h + headroom}">'
            f'{DEFS}{s[s.index("<defs>"):s.index("</defs>") + 7]}{tag}{behind}{body[len(tag):]}{front}</g></svg>')

def becak():
    # passenger under the hood; driver in a caping, pedalling from the saddle behind
    guest = path('M104 200Q104 168 146 168Q188 168 190 200Z', W) + circ(146, 148, 25, C) + path('M126 138Q134 118 152 122Q176 126 170 160Q160 156 158 140Q142 142 126 138Z', K) + circ(133, 149, 3.5, K, NS) + path('M128 161q8 5 15 0', 'none', 'stroke-width="5"')
    far = limb('M312 108L292 190L292 264', K, 20)
    man = limb('M312 108L256 168L254 236', W, 22) + path('M268 240H240', 'none', 'stroke-width="16"')
    man += path('M338 112H288L262 38Q262 12 290 10Q322 12 332 46Z', Y) + path('M338 112H312L306 14Q326 20 332 46Z', 'url(#d)', NS) + path('M338 112H288L262 38Q262 12 290 10Q322 12 332 46Z')
    man += limb('M286 36L262 84L230 96', C, 16)
    man += circ(272, -18, 27, C) + circ(258, -14, 3.5, K, NS) + path('M252 0q8 6 16 1', 'none', 'stroke-width="5"')
    man += path('M214 -28L276 -76L332 -24Q272 -12 214 -28Z', W) + path('M276 -76L332 -24Q306 -18 282 -18Z', 'url(#d)', NS) + path('M214 -28L276 -76L332 -24Q272 -12 214 -28Z')
    return ridden('becak', guest + far, man, 92)

def scooter():
    # Memet: black jacket, white tee, locs flying out from under the helmet
    locs = ''.join(path(d, 'none', 'stroke-width="15"') for d in ('M262 -14Q306 -14 334 -2', 'M262 0Q304 6 326 28', 'M258 10Q292 24 304 52', 'M264 -26Q310 -34 344 -28'))
    man = path('M326 128H256L226 40Q232 14 262 14Q300 18 314 58Z', K) + path('M232 44Q238 30 246 26L266 110L256 124Z', W, 'stroke-width="5"') + path('M298 50L308 112', 'none', f'stroke="{W}" stroke-width="5"')
    man += limb('M302 126L204 140L196 214', R, 28) + path('M206 222H168', 'none', 'stroke-width="24"') + path('M210 234H164', 'none', f'stroke="{W}" stroke-width="5"')
    man += path('M270 46L214 92L154 66', 'none', 'stroke-width="32"') + path('M264 56L214 92L176 76', 'none', f'stroke="{W}" stroke-width="4"') + circ(150, 64, 12, C, 'stroke-width="6"')
    man += circ(236, -14, 30, C) + circ(218, -8, 3.5, K, NS) + path('M212 6q10 10 20 2', W, 'stroke-width="5"')
    man += path('M204 -20Q200 -66 244 -68Q288 -66 282 -8L256 -6L250 -24Z', Y) + path('M250 -68Q288 -66 282 -8L256 -6Z', 'url(#d)', NS) + path('M206 -40Q244 -54 284 -34', 'none', f'stroke="{R}" stroke-width="9"') + path('M204 -20Q200 -66 244 -68Q288 -66 282 -8L256 -6L250 -24Z')
    return ridden('scooter', '', locs + man, 84)

def taxi():
    clip = '<clipPath id="w1"><path d="M228 82h58l40 52h-98z"/></clipPath><clipPath id="w2"><path d="M128 134 166 82h46v52z"/></clipPath>'
    driver = path('M234 150Q236 126 262 126Q290 126 294 150Z', G) + circ(266, 110, 19, C) + path('M246 104V92H282V102Z', K) + circ(276, 112, 3, K, NS)
    fare = path('M160 150Q162 128 184 128Q206 128 208 150Z', R) + circ(186, 112, 18, C) + path('M168 112Q166 92 186 91Q204 92 204 104Q186 100 180 122Z', K) + circ(197, 113, 3, K, NS)
    return ridden('taxi', '', clip + f'<g clip-path="url(#w1)" stroke-width="5">{driver}</g><g clip-path="url(#w2)" stroke-width="5">{fare}</g>' + path('M128 134 166 82h46v52zM228 82h58l40 52h-98z'))

def webp(im, width, q=76):
    im = im.convert('RGBA')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    o = io.BytesIO(); im.save(o, 'WEBP', quality=q, method=6)
    return uri(o.getvalue(), 'image/webp'), im.width, im.height

def uri(data, mime):
    return f'data:{mime};base64,' + base64.b64encode(data).decode()

def subset(name, text):
    url = CDN.format(name=name)
    with tempfile.TemporaryDirectory() as t:
        src, out = Path(t, 'a.woff2'), Path(t, 'b.woff2')
        src.write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'room-build'})).read())
        subprocess.run([sys.executable, '-m', 'fontTools.subset', str(src), f'--text={text}', '--flavor=woff2', f'--output-file={out}'], check=True)
        return uri(out.read_bytes(), 'font/woff2')

def main():
    code = (SITE / 'art/build.py').read_text().rstrip().removesuffix('main()')
    site = {'__file__': str(SITE / 'art/build.py'), '__name__': 'site_build'}
    exec(compile(code, 'site_build', 'exec'), site)      # reuse render() and print_sticker()
    display = uri(urllib.request.urlopen(urllib.request.Request(CDN.format(name='dela-gothic-one'), headers={'User-Agent': 'room-build'})).read(), 'font/woff2')
    async def draw(items):
        from playwright.async_api import async_playwright
        import numpy as np
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
            pg = await b.new_page(device_scale_factor=1.5, viewport={'width': 1000, 'height': 800}); res = {}
            for n, s in items.items():
                await pg.set_content(f'<style>@font-face{{font-family:"Dela Gothic One";src:url({display})}}body{{margin:0}}svg{{display:block}}</style>{s}')
                await pg.evaluate('document.fonts.load("20px Dela Gothic One").then(() => document.fonts.ready)')
                res[n] = cv2.imdecode(np.frombuffer(await pg.locator('svg').first.screenshot(omit_background=True), np.uint8), cv2.IMREAD_UNCHANGED)
            await b.close(); return res
    out = {}
    props = {'laptop': (laptop(), 860), 'window': (window(), 620), 'lamp': (lamp(), 240), 'becak': (becak(), 240), 'scooter': (scooter(), 220), 'taxi': (taxi(), 220)}
    drawn = asyncio.run(draw({n: s for n, (s, _) in props.items()}))
    def finish(n):
        im = Image.fromarray(cv2.cvtColor(site['print_sticker'](drawn[n], zlib.crc32(n.encode())), cv2.COLOR_BGRA2RGBA))
        if os.environ.get('PROOF'): im.save(Path(os.environ['PROOF'], f'{n}.png'))
        return webp(im, props[n][1])
    with ThreadPoolExecutor(3) as pool: out.update(zip(props, pool.map(finish, props)))
    for n, w in {'boombox': 360, 'esteh': 200, 'cat': 200, 'tugu': 220, 'angkringan': 220, 'cassette': 200}.items():
        out[n] = webp(Image.open(ART / f'{n}.webp'), w)
    out['me'] = webp(Image.open(ART / 'portrait.webp'), 620, 72)
    for n, f, m in (('ink', 'portrait-ink.png', 'image/png'), ('paper', 'paper.webp', 'image/webp'), ('paperLight', 'paper-light.webp', 'image/webp')):
        out[n] = (uri((ART / f).read_bytes(), m), *Image.open(ART / f).size)
    ascii_ = ''.join(map(chr, range(32, 127))) + '°·…'
    fonts = {'type': subset('special-elite', ascii_), 'dela': subset('dela-gothic-one', 'MTZ'), 'marker': subset('permanent-marker', 'm')}
    js = '// Generated by art/build.py. Do not edit.\n'
    js += 'export const art = ' + json.dumps({k: {'src': v[0], 'w': v[1], 'h': v[2]} for k, v in out.items()}, indent=0) + ';\n'
    js += 'export const fonts = ' + json.dumps(fonts, indent=0) + ';\n'
    (HERE.parent / 'assets.mjs').write_text(js)
    for k, v in out.items(): print(k, v[1:], len(v[0]) // 1024, 'KB')
    for k, v in fonts.items(): print(k, len(v) // 1024, 'KB')

main()
