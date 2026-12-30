// The opening: the logo runs like clockwork and clicks into place. It plays once each time the app is started,
// not on a reload. The shapes are those of brand/logo.py, turned a little further for each moment.
const LIFT = 20 * Math.PI / 180, ROLL = 12 * Math.PI / 180, AXIS = 23.44 * Math.PI / 180, RAD = Math.PI / 180;
const TICKS = 14, RUN = 2300, HOLD = 500, FADE = 380; // milliseconds

// World to screen: x right, y away, z up. The third value is how near it is.
function project([x, y, z]) {
  const up = z * Math.cos(LIFT) + y * Math.sin(LIFT);
  return [x * Math.cos(ROLL) - up * Math.sin(ROLL), -(x * Math.sin(ROLL) + up * Math.cos(ROLL)), z * Math.sin(LIFT) - y * Math.cos(LIFT)];
}
const flat = (r, deg) => project([r * Math.cos(deg * RAD), r * Math.sin(deg * RAD), 0]);
const onSphere = (x, y, z) => project([x * Math.cos(AXIS) + z * Math.sin(AXIS), y, -x * Math.sin(AXIS) + z * Math.cos(AXIS)]);
const meridian = (lon) => (t) => onSphere(Math.cos(t) * Math.cos(lon * RAD), Math.cos(t) * Math.sin(lon * RAD), Math.sin(t));
const parallel = (lat) => (t) => onSphere(Math.cos(lat * RAD) * Math.cos(t), Math.cos(lat * RAD) * Math.sin(t), Math.sin(lat * RAD));

// How far the clockwork has run, 0 to TICKS. It slows down, and each tick goes a little too far and springs back.
export function clockwork(t) {
  const n = TICKS * (1 - (1 - Math.min(1, Math.max(0, t))) ** 2);
  if (n >= TICKS) return TICKS;
  const f = Math.min(1, (n % 1) * 1.7) - 1;
  return Math.floor(n) + 1 + 2.4 * f ** 3 + 1.4 * f ** 2;
}

function draw(c, size, ticks) {
  const left = TICKS - ticks, k = size / 512, R = 142;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, 512, 512);
  c.translate(256, 232);
  c.lineJoin = 'round';
  const blend = (x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach(([at, colour]) => g.addColorStop(at, colour)); return g; };
  const gold = blend(-166, -172, 164, 198, [[0, '#7fd4ff'], [.3, '#5cc4ff'], [.56, '#f1e6c3'], [.8, '#ffc22e'], [1, '#f0a010']]);
  const plate = blend(-206, 0, 206, 0, [[0, '#2f9fe6'], [.28, '#6fceff'], [.52, '#f1e6c3'], [.76, '#ffc931'], [1, '#e2940a']]);
  const line = (points, colour, width, cap = 'round') => {
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x * R, y * R));
    Object.assign(c, { strokeStyle: colour, lineWidth: width, lineCap: cap });
    c.stroke();
  };
  const ball = ([x, y], r, colour) => { c.beginPath(); c.arc(x * R, y * R, r * R, 0, 7); c.fillStyle = colour; c.fill(); };

  // The stand.
  line([[0, 1.03], [0, 1.27]], gold, 13.6, 'butt');
  c.beginPath(); c.moveTo(-.42 * R, 1.36 * R); c.quadraticCurveTo(0, 1.1 * R, .42 * R, 1.36 * R); c.closePath(); c.fillStyle = plate; c.fill();

  // The zodiac ring moves by one sign with each tick.
  const half = (from) => {
    c.beginPath();
    for (let a = from; a <= from + 180; a += 3) { const [x, y] = flat(1.48, a); c.lineTo(x * R, y * R); }
    for (let a = from + 180; a >= from; a -= 3) { const [x, y] = flat(1.14, a); c.lineTo(x * R, y * R); }
    c.closePath(); c.fillStyle = plate; c.fill();
    for (let sign = 0; sign < 12; sign++) {
      const a = (((sign * 30 + 15 - left * 30) % 360) + 360) % 360;
      if (a >= from && a < from + 180) line([flat(1.14, a), flat(1.48, a)], '#06101f', 3.6, 'butt');
    }
  };
  const rings = [[meridian(38 - left * 25), 8], [meridian(128 - left * 25), 8], ...[0, 23.44, -23.44, 66.56].map((lat) => [parallel(lat), 5.8])];
  const side = (front) => rings.forEach(([at, width]) => {
    let run = [];
    const end = () => { if (run.length > 1) line(run, front ? gold : '#3b5f86', front ? width : width * .75); run = []; };
    for (let i = 0; i <= 120; i++) { const p = at(i * 3 * RAD); if (p[2] >= 0 === front) run.push(p); else end(); }
    end();
  });
  const planets = [[.52, 205, .07, 26], [.62, 318, .095, 17], [.72, 60, .06, 11]].map(([r, a, size, speed]) => [flat(r, a - left * speed), size]);
  const some = (front) => planets.filter(([p]) => p[2] >= 0 === front).forEach(([p, r]) => ball(p, r, '#d6f0ff'));

  half(0);
  side(false);
  some(false);
  const sun = c.createRadialGradient(-.055 * R, -.075 * R, 0, -.055 * R, -.075 * R, .32 * R);
  sun.addColorStop(0, '#fff6d6'); sun.addColorStop(.5, '#ffc931'); sun.addColorStop(1, '#d98a00');
  ball([0, 0], .23, sun);
  some(true);
  side(true);
  c.beginPath(); c.arc(0, 0, R, 0, 7); Object.assign(c, { strokeStyle: gold, lineWidth: 8 }); c.stroke();
  half(180);
}

function play(intro) {
  const canvas = intro.querySelector('canvas'), c = canvas.getContext('2d');
  const size = canvas.width = canvas.height = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // the finished logo, for a moment
  const last = still ? 700 : RUN + HOLD;
  let begun, over = false;
  const finish = () => {
    if (over) return;
    over = true;
    intro.classList.add('over');
    setTimeout(() => { intro.remove(); dispatchEvent(new Event('opened')); }, FADE);
  };
  const frame = (now) => {
    begun ??= now;
    const t = now - begun;
    draw(c, size, still ? TICKS : clockwork(t / RUN));
    if (t > (still ? 0 : RUN * .62)) intro.classList.add('named');
    if (t >= last) finish(); else if (!over) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  setTimeout(finish, last + 1500); // if the page is hidden, no frames come
  intro.addEventListener('click', finish);
  addEventListener('keydown', finish, { once: true });
  for (const kind of ['touchstart', 'wheel']) intro.addEventListener(kind, (e) => e.stopPropagation(), { passive: true }); // no swiping of what is behind
}

const intro = globalThis.document?.querySelector('#intro');
if (intro) { if (document.documentElement.dataset.opened) intro.remove(); else play(intro); }
