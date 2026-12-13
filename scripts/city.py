#!/usr/bin/env python3
"""The last year of contributions as a 3D skyline that rises in a wave (images/city.svg)."""
import json, subprocess

QUERY = '{user(login:"Zxce3"){contributionsCollection{contributionCalendar{weeks{contributionDays{weekday contributionCount}}}}}}'
out = subprocess.check_output(["gh", "api", "graphql", "-f", "query=" + QUERY])
weeks = json.loads(out)["data"]["user"]["contributionsCollection"]["contributionCalendar"]["weeks"]
peak = max(d["contributionCount"] for w in weeks for d in w["contributionDays"]) or 1

WEEK, DAY = (13, 3.6), (-9, 7)  # screen step along each axis of the floor
GAP, TALL, PAD, LOOP = .84, 72, 12, 14
# (top, left side, right side) per level
LIGHT = [("#ebedf0", "#d0d4d9", "#c2c7cd"), ("#9be9a8", "#74c985", "#5fb673"), ("#40c463", "#2fa04e", "#278a43"),
         ("#30a14e", "#25813e", "#1f6e35"), ("#216e39", "#19562c", "#144724")]
DARK = [("#1c232c", "#141a21", "#10151b"), ("#0e4429", "#0a331f", "#082a19"), ("#006d32", "#005226", "#00431f"),
        ("#26a641", "#1d7f32", "#186a2a"), ("#39d353", "#2ba33f", "#238734")]


def palette(colours):
    return "".join(f".t{i}{{fill:{t}}}.a{i}{{fill:{a}}}.b{i}{{fill:{b}}}" for i, (t, a, b) in enumerate(colours))


columns, heights = [], set()
for w, week in enumerate(weeks):
    for day in week["contributionDays"]:
        d, count = day["weekday"], day["contributionCount"]
        share = (count / peak) ** .5  # square root keeps quiet days visible next to busy ones
        level = 0 if not count else min(4, 1 + int(share * 4))
        h = 3 if not count else round(6 + share * TALL)
        x = PAD - 7 * DAY[0] + w * WEEK[0] + d * DAY[0]
        y = PAD + TALL + w * WEEK[1] + d * DAY[1]
        (ax, ay), (bx, by) = (WEEK[0] * GAP, WEEK[1] * GAP), (DAY[0] * GAP, DAY[1] * GAP)
        delay = f"animation-delay:{w * .045 + d * .02:.3f}s"
        move = f' class="up h{h}" style="{delay}"' if count else ""
        grow = f' grow" style="{delay}' if count else ""
        if count:
            heights.add(h)
        top = f'<path class="t{level}" d="M0 0l{ax:.2f} {ay:.2f} {bx:.2f} {by:.2f} {-ax:.2f} {-ay:.2f}z"/>'
        columns.append(
            f'<g transform="translate({x:.1f} {y:.1f})">'
            f'<g transform="matrix({ax:.2f} {ay:.2f} 0 1 {bx:.2f} {by:.2f})"><rect y="-{h}" width="1" height="{h}" class="a{level}{grow}"/></g>'
            f'<g transform="matrix({-bx:.2f} {-by:.2f} 0 1 {ax + bx:.2f} {ay + by:.2f})"><rect y="-{h}" width="1" height="{h}" class="b{level}{grow}"/></g>'
            f'<g transform="translate(0 -{h})"><g{move}>{top}</g></g></g>')

width = round(PAD * 2 + len(weeks) * WEEK[0] - 7 * DAY[0])
height = round(PAD * 2 + TALL + len(weeks) * WEEK[1] + 7 * DAY[1])
ease = "cubic-bezier(.2,.9,.3,1.25)"
css = [palette(LIGHT), "@media (prefers-color-scheme:dark){" + palette(DARK) + "}",
       f".grow{{animation:grow {LOOP}s {ease} infinite both}}.up{{animation-duration:{LOOP}s;animation-timing-function:{ease};animation-iteration-count:infinite;animation-fill-mode:both}}",
       "@keyframes grow{0%{transform:scaleY(.04)}12%,84%{transform:scaleY(1)}93%,100%{transform:scaleY(.04)}}"]
for h in sorted(heights):
    css.append(f".h{h}{{animation-name:h{h}}}@keyframes h{h}{{0%{{transform:translateY({h * .96:.1f}px)}}"
               f"12%,84%{{transform:translateY(0)}}93%,100%{{transform:translateY({h * .96:.1f}px)}}}}")
css.append("@media (prefers-reduced-motion:reduce){.grow,.up{animation:none!important}}")

with open("images/city.svg", "w") as f:
    f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" width="{width}" height="{height}">'
            f'<style>{"".join(css)}</style>{"".join(columns)}</svg>\n')
