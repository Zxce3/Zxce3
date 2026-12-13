#!/usr/bin/env python3
"""A stickman builds the GitHub stats out of blocks (images/stats.svg)."""
import datetime, json, random, subprocess

random.seed(datetime.date.today().isoformat())
width, C, LOOP = 864, 9, 20
css = [".l3{fill:#30a14e}.l4{fill:#216e39}",
       "@media (prefers-color-scheme:dark){.l3{fill:#26a641}.l4{fill:#39d353}}",
       "g.p{transform-box:fill-box;transform-origin:center}"]


STATS_QUERY = ('{user(login:"Zxce3"){followers{totalCount} contributionsCollection{contributionCalendar{totalContributions}} '
               'repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){totalCount nodes{stargazerCount}}}}')
user = json.loads(subprocess.check_output(["gh", "api", "graphql", "-f", "query=" + STATS_QUERY]))["data"]["user"]
stats = [("contributions this year", user["contributionsCollection"]["contributionCalendar"]["totalContributions"]),
         ("public repos", user["repositories"]["totalCount"]),
         ("stars", sum(r["stargazerCount"] for r in user["repositories"]["nodes"])),
         ("followers", user["followers"]["totalCount"])]

# 3x5 pixel digits, one string of 15 bits each
DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001",
          "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"]
S, C, COLUMN = 11, 9, width / len(stats)
shapes, labels = [], []
for n, (label, value) in enumerate(stats):
    text = str(value)
    left = COLUMN * n + (COLUMN - (len(text) * 4 - 1) * S) / 2
    dots = {(d * 4 + i % 3, i // 3) for d, ch in enumerate(text) for i, bit in enumerate(DIGITS[int(ch)]) if bit == "1"}
    while dots:
        cells = {random.choice(sorted(dots))}
        dots -= cells
        for _ in range(random.randint(0, 4)):
            near = sorted({(x + dx, y + dy) for x, y in cells for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))} & dots)
            if not near:
                break
            cell = random.choice(near)
            cells.add(cell)
            dots.remove(cell)
        shapes.append([(left + x * S, 8 + y * S) for x, y in cells])
    labels.append(f'<text x="{COLUMN * (n + .5):.0f}" y="84">{label}</text>')

# A stickman walks along and throws each piece up into place as he passes under it.
FROM, TO, HEIGHT, HAND = 5, 60, 140, 104  # walk starts and ends (% of the loop), image height, throwing hand y
css = css[:3] + [
    "text{font:600 13px ui-monospace,Menlo,Consolas,monospace;fill:#8b949e;text-anchor:middle}",
    ".man{stroke:#8b949e;stroke-width:2.5;stroke-linecap:round;fill:none}",
    f"@keyframes walk{{0%,{FROM}%{{transform:translateX(0)}}{TO}%,100%{{transform:translateX({width - 40}px)}}}}",
    f".walker{{animation:walk {LOOP}s linear infinite}}",
    ".limb{transform-box:view-box;animation:swing .4s ease-in-out infinite alternate}",
    "@keyframes swing{from{transform:rotate(28deg)}to{transform:rotate(-28deg)}}",
    # walking while he works, then he stops and throws both arms up
    f"@keyframes busy{{0%,{TO}%{{opacity:1}}{TO + .1}%,97%{{opacity:0}}97.1%,100%{{opacity:1}}}}",
    f"@keyframes done{{0%,{TO}%{{opacity:0}}{TO + .1}%,97%{{opacity:1}}97.1%,100%{{opacity:0}}}}",
    f".busy{{animation:busy {LOOP}s linear infinite}}.done{{opacity:0;animation:done {LOOP}s linear infinite}}",
    ".jump{animation:jump .6s ease-in-out infinite alternate}@keyframes jump{to{transform:translateY(-6px)}}",
]
body = []
for i, cells in enumerate(shapes):
    cx = sum(x for x, _ in cells) / len(cells) + C / 2
    cy = sum(y for _, y in cells) / len(cells) + C / 2
    reach = min(max((cx - 20) / (width - 40), 0), 1)
    start = FROM + reach * (TO - FROM) + random.uniform(-.5, .5)
    css.append(f"@keyframes p{i}{{0%,{start:.2f}%{{transform:translate({20 + reach * (width - 40) - cx:.0f}px,{HAND - cy:.0f}px) scale(.3);opacity:0}}"
               f"{start + .1:.2f}%{{opacity:1}}{start + 3:.2f}%{{transform:translate(0,-6px) rotate({random.choice([-90, 90])}deg)}}"
               f"{start + 5:.2f}%,92%{{transform:none;opacity:1}}98%,100%{{transform:scale(0);opacity:0}}}}")
    shade = random.choice([3, 3, 4])  # close shades keep the digits readable
    rects = "".join(f'<rect class="l{shade}" x="{x:.0f}" y="{y}" width="{C}" height="{C}" rx="2"/>' for x, y in cells)
    body.append(f'<g class="p" style="animation:p{i} {LOOP}s ease-out infinite">{rects}</g>')


def limb(x, y, dx, dy, delay=0):
    return (f'<path class="limb" d="M{x} {y}l{dx} {dy}" style="transform-origin:{x}px {y}px;animation-delay:-{delay}s"/>')


man = ('<g class="man walker"><circle cx="20" cy="102" r="6"/><path d="M20 108v14"/>'
       f'<g class="busy">{limb(20, 122, 0, 14)}{limb(20, 122, 0, 14, .4)}{limb(20, 111, 0, 11, .4)}{limb(20, 111, 0, 11)}</g>'
       '<g class="done"><path d="M20 122l-6 14M20 122l6 14M20 111l-9-9M20 111l9-9"/></g></g>')
css.append("@media (prefers-reduced-motion:reduce){g.p,.walker,.limb,.busy,.done{animation:none!important}"
           f".busy{{display:none}}.done{{opacity:1}}.walker{{transform:translateX({width - 40}px)}}}}")
with open("images/stats.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {HEIGHT}" width="{width}" height="{HEIGHT}">'
            f'<style>{"".join(css)}</style>{"".join(body)}{"".join(labels)}{man}</svg>\n')
print(stats)
