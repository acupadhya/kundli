"""Draws the LokaYantra logo, an armillary sphere in a zodiac ring: python brand/logo.py <folder> writes the SVG files.
logo.svg is for display, icon.svg is bolder for small sizes, mark.svg has no background."""
import math, sys
from pathlib import Path

LIFT, ROLL, AXIS = map(math.radians, (20, 12, 23.44))  # seen from above; leaning; the tilt of the Earth's axis

def project(x, y, z):
    """World to screen: x right, y away, z up. Returns screen x, y and how near it is."""
    sx, sy, near = x, z * math.cos(LIFT) + y * math.sin(LIFT), z * math.sin(LIFT) - y * math.cos(LIFT)
    return sx * math.cos(ROLL) - sy * math.sin(ROLL), sx * math.sin(ROLL) + sy * math.cos(ROLL), near

def lean(x, y, z):  # from the sphere's own axis to the ring's
    return x * math.cos(AXIS) + z * math.sin(AXIS), y, -x * math.sin(AXIS) + z * math.cos(AXIS)

def circle(lat=None, lon=None):
    for i in range(181):
        t = math.radians(i * 2)
        if lon is None:
            r, z = math.cos(math.radians(lat)), math.sin(math.radians(lat))
            yield lean(r * math.cos(t), r * math.sin(t), z)
        else:
            a = math.radians(lon)
            yield lean(math.cos(t) * math.cos(a), math.cos(t) * math.sin(a), math.sin(t))

def draw(scale, line, background, detail):
    cx, cy = 256, 232
    at = lambda p: (cx + scale * p[0], cy - scale * p[1])
    d = lambda pts, close='': 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in map(at, pts)) + close
    far, near = [], []
    rings = [dict(lon=38), dict(lon=128), dict(lat=0)] + ([dict(lat=23.44), dict(lat=-23.44), dict(lat=66.56)] if detail else [])
    for n, ring in enumerate(rings):
        pts = [project(*p) for p in circle(**ring)]
        width = line * (1 if n < 2 else .72)
        for front, out in ((False, far), (True, near)):
            run = []
            for p in pts + [None]:
                if p and (p[2] >= 0) == front: run.append(p); continue
                if len(run) > 1: out.append(f'<path d="{d(run)}" stroke="{"url(#gold)" if front else "#3b5f86"}" stroke-width="{width if front else width * .75:.1f}"/>')
                run = []
    outline = f'<circle cx="{cx}" cy="{cy}" r="{scale}" stroke="url(#gold)" stroke-width="{line}"/>'
    inner, outer = 1.14, 1.48
    def half(a, b):
        arc = lambda r, s: [project(r * math.cos(math.radians(t)), r * math.sin(math.radians(t)), 0) for t in s]
        steps = range(a, b + 1, 2)
        plate = f'<path d="{d(arc(outer, steps) + arc(inner, reversed(steps)), "Z")}" fill="url(#plate)" stroke="url(#plate)" stroke-width="1.5"/>'
        marks = ''.join(f'<path d="{d(arc(inner, [t]) + arc(outer, [t]))}" stroke="#06101f" stroke-width="{line * .45:.1f}" stroke-linecap="butt"/>' for t in range(a + 15, b, 30))
        return plate + marks
    sun = f'<circle cx="{cx}" cy="{cy}" r="{scale * .23:.1f}" fill="url(#sun)"/>'
    planets = ''
    for r, t, size in ((.52, 205, .07), (.62, 318, .095), (.72, 60, .06)):
        x, y = at(project(r * math.cos(math.radians(t)), r * math.sin(math.radians(t)), 0))
        planets += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{scale * size * (1 if detail else 1.25):.1f}" fill="#d6f0ff"/>'
    foot = cy + scale * 1.0
    stand = (f'<path d="M{cx} {foot + 4:.1f}V{foot + scale * .27:.1f}" stroke="url(#gold)" stroke-width="{line * 1.7:.1f}" stroke-linecap="butt"/>'
             f'<path d="M{cx - scale * .42:.1f} {foot + scale * .36:.1f}Q{cx} {foot + scale * .1:.1f} {cx + scale * .42:.1f} {foot + scale * .36:.1f}Z" fill="url(#plate)" stroke="none"/>')
    back = '<rect width="512" height="512" fill="url(#night)"/>' if background else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="LokaYantra">
<defs><linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="90" y1="60" x2="420" y2="430"><stop stop-color="#7fd4ff"/><stop offset=".3" stop-color="#5cc4ff"/><stop offset=".56" stop-color="#f1e6c3"/><stop offset=".8" stop-color="#ffc22e"/><stop offset="1" stop-color="#f0a010"/></linearGradient>
<linearGradient id="plate" gradientUnits="userSpaceOnUse" x1="50" y1="0" x2="462" y2="0"><stop stop-color="#2f9fe6"/><stop offset=".28" stop-color="#6fceff"/><stop offset=".52" stop-color="#f1e6c3"/><stop offset=".76" stop-color="#ffc931"/><stop offset="1" stop-color="#e2940a"/></linearGradient>
<radialGradient id="sun" cx=".38" cy=".34" r=".7"><stop stop-color="#fff6d6"/><stop offset=".5" stop-color="#ffc931"/><stop offset="1" stop-color="#d98a00"/></radialGradient>
<radialGradient id="night"><stop stop-color="#17406f"/><stop offset="1" stop-color="#06101f"/></radialGradient></defs>
{back}<g fill="none" stroke-linecap="round" stroke-linejoin="round">{stand}{half(0, 180)}{"".join(far)}{sun}{planets}{"".join(near)}{outline}{half(180, 360)}</g></svg>
'''

to = Path(sys.argv[1])
for name, svg in (('logo', draw(142, 8, True, True)), ('icon', draw(138, 13, True, False)), ('mark', draw(160, 9, False, True))):
    (to / f'{name}.svg').write_text(svg, encoding='utf8')
