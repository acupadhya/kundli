"""Draws the LokaYantra logo, an armillary sphere in a zodiac ring: python brand/logo.py <folder> writes the SVG files.
logo.svg is for display, icon.svg is bolder for small sizes, mark.svg has no background. There is an icon for each other theme."""
import math, sys
from pathlib import Path

LIFT, ROLL, AXIS = map(math.radians, (20, 12, 23.44))  # seen from above; leaning; the tilt of the Earth's axis

# Each theme: the rings, the plate, the sun, the background from its middle to its edge, the far side, planets, marks.
# The edge is the page colour of the theme.
THEMES = {
    'sky': ('7fd4ff 5cc4ff f1e6c3 ffc22e f0a010', '2f9fe6 6fceff f1e6c3 ffc931 e2940a', 'fff6d6 ffc931 d98a00', '17406f 06101f', '3b5f86', 'd6f0ff', '06101f'),
    'amber': ('ffe9a8 ffd54a ffc107 ffab1f e8851a', 'c98a06 ffd75a ffc20a ff9a2e c96a10', 'fff6d6 ffc931 d98a00', '3a2905 000000', '7a5812', 'ffe08a', '000000'),
    'midnight': ('a9dcff 7cc7ff 9fbcff b9a5ff 9a80f0', '4a9be0 8fd0ff a9c2ff bfaeff 8a6fe6', 'ffffff cfe0ff 8fa8f0', '22407f 071126', '3f568e', 'f2f6ff', '071126'),
    'knight': ('f4f7fa cfd8e2 f0dc78 f2cf1d c9a80f', '8d9aaa dfe6ee f0dc78 f2cf1d b8980c', 'fffbe0 f2cf1d b8980c', '333b47 0c0e11', '566272', 'eef1f5', '0c0e11'),
    'white': ('d12c78 b3135a b83a08 c65a00 a85400', 'b3135a d12c78 cc4a14 d96a10 a85400', 'ffd9a0 f08a1c c65a00', 'ffeee4 ffffff', 'e3b9b0', '8a1248', 'ffffff'),
    'cream': ('a92a3b 8b1e2d 94321f a8621a 8a4f10', '8b1e2d a92a3b a5452a b06a1e 8a4f10', 'ffe2a0 e0a030 b8741a', 'fffdf7 fbf4e6', 'd3b79a', '6b1420', 'fbf4e6'),
}

def stops(colours, at):
    return ''.join(f'<stop offset="{o}" stop-color="#{c}"/>' for c, o in zip(colours.split(), at))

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

def draw(scale, line, background, detail, theme='sky'):
    rings_, plate_, sun_, night_, hidden, planet, mark = THEMES[theme]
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
                if len(run) > 1: out.append(f'<path d="{d(run)}" stroke="{"url(#gold)" if front else "#" + hidden}" stroke-width="{width if front else width * .75:.1f}"/>')
                run = []
    outline = f'<circle cx="{cx}" cy="{cy}" r="{scale}" stroke="url(#gold)" stroke-width="{line}"/>'
    inner, outer = 1.14, 1.48
    def half(a, b):
        arc = lambda r, s: [project(r * math.cos(math.radians(t)), r * math.sin(math.radians(t)), 0) for t in s]
        steps = range(a, b + 1, 2)
        plate = f'<path d="{d(arc(outer, steps) + arc(inner, reversed(steps)), "Z")}" fill="url(#plate)" stroke="url(#plate)" stroke-width="1.5"/>'
        marks = ''.join(f'<path d="{d(arc(inner, [t]) + arc(outer, [t]))}" stroke="#{mark}" stroke-width="{line * .45:.1f}" stroke-linecap="butt"/>' for t in range(a + 15, b, 30))
        return plate + marks
    sun = f'<circle cx="{cx}" cy="{cy}" r="{scale * .23:.1f}" fill="url(#sun)"/>'
    planets = ''
    for r, t, size in ((.52, 205, .07), (.62, 318, .095), (.72, 60, .06)):
        x, y = at(project(r * math.cos(math.radians(t)), r * math.sin(math.radians(t)), 0))
        planets += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{scale * size * (1 if detail else 1.25):.1f}" fill="#{planet}"/>'
    foot = cy + scale * 1.0
    stand = (f'<path d="M{cx} {foot + 4:.1f}V{foot + scale * .27:.1f}" stroke="url(#gold)" stroke-width="{line * 1.7:.1f}" stroke-linecap="butt"/>'
             f'<path d="M{cx - scale * .42:.1f} {foot + scale * .36:.1f}Q{cx} {foot + scale * .1:.1f} {cx + scale * .42:.1f} {foot + scale * .36:.1f}Z" fill="url(#plate)" stroke="none"/>')
    back = '<rect width="512" height="512" fill="url(#night)"/>' if background else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="LokaYantra">
<defs><linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="90" y1="60" x2="420" y2="430">{stops(rings_, (0, .3, .56, .8, 1))}</linearGradient>
<linearGradient id="plate" gradientUnits="userSpaceOnUse" x1="50" y1="0" x2="462" y2="0">{stops(plate_, (0, .28, .52, .76, 1))}</linearGradient>
<radialGradient id="sun" cx=".38" cy=".34" r=".7">{stops(sun_, (0, .5, 1))}</radialGradient>
<radialGradient id="night">{stops(night_, (0, 1))}</radialGradient></defs>
{back}<g fill="none" stroke-linecap="round" stroke-linejoin="round">{stand}{half(0, 180)}{"".join(far)}{sun}{planets}{"".join(near)}{outline}{half(180, 360)}</g></svg>
'''

to = Path(sys.argv[1])
for name, svg in (('logo', draw(142, 8, True, True)), ('icon', draw(138, 13, True, False)), ('mark', draw(160, 9, False, True))):
    (to / f'{name}.svg').write_text(svg, encoding='utf8')
for theme in list(THEMES)[1:]:
    (to / f'icon-{theme}.svg').write_text(draw(138, 13, True, False, theme), encoding='utf8')
