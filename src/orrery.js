// The logo as a moving machine. The shapes are those of brand/logo.py, turned a little further for each moment.
const LIFT = 20 * Math.PI / 180, ROLL = 12 * Math.PI / 180, AXIS = 23.44 * Math.PI / 180, RAD = Math.PI / 180;

// World to screen: x right, y away, z up. The third value is how near it is.
function project([x, y, z]) {
  const up = z * Math.cos(LIFT) + y * Math.sin(LIFT);
  return [x * Math.cos(ROLL) - up * Math.sin(ROLL), -(x * Math.sin(ROLL) + up * Math.cos(ROLL)), z * Math.sin(LIFT) - y * Math.cos(LIFT)];
}
const flat = (r, deg) => project([r * Math.cos(deg * RAD), r * Math.sin(deg * RAD), 0]);
const onSphere = (x, y, z) => project([x * Math.cos(AXIS) + z * Math.sin(AXIS), y, -x * Math.sin(AXIS) + z * Math.cos(AXIS)]);
const meridian = (lon) => (t) => onSphere(Math.cos(t) * Math.cos(lon * RAD), Math.cos(t) * Math.sin(lon * RAD), Math.sin(t));
const parallel = (lat) => (t) => onSphere(Math.cos(lat * RAD) * Math.cos(t), Math.cos(lat * RAD) * Math.sin(t), Math.sin(lat * RAD));

// How far it has turned, 0 to 1: it winds up, runs, and winds down without a jolt.
export const turned = (t) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;

// done: 0 to 1. The parts are geared to each other, and all stand as in the logo at 1.
function draw(c, size, done) {
  const left = 1 - done, k = size / 512, R = 142;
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

  const half = (from) => {
    c.beginPath();
    for (let a = from; a <= from + 180; a += 3) { const [x, y] = flat(1.48, a); c.lineTo(x * R, y * R); }
    for (let a = from + 180; a >= from; a -= 3) { const [x, y] = flat(1.14, a); c.lineTo(x * R, y * R); }
    c.closePath(); c.fillStyle = plate; c.fill();
    for (let sign = 0; sign < 12; sign++) {
      const a = (((sign * 30 + 15 - left * 210) % 360) + 360) % 360;
      if (a >= from && a < from + 180) line([flat(1.14, a), flat(1.48, a)], '#06101f', 3.6, 'butt');
    }
  };
  const rings = [[meridian(38 - left * 150), 8], [meridian(128 - left * 150), 8], ...[0, 23.44, -23.44, 66.56].map((lat) => [parallel(lat), 5.8])];
  const side = (front) => rings.forEach(([at, width]) => {
    let run = [];
    const end = () => { if (run.length > 1) line(run, front ? gold : '#3b5f86', front ? width : width * .75); run = []; };
    for (let i = 0; i <= 120; i++) { const p = at(i * 3 * RAD); if (p[2] >= 0 === front) run.push(p); else end(); }
    end();
  });
  const planets = [[.52, 205, .07, 420], [.62, 318, .095, 280], [.72, 60, .06, 170]].map(([r, a, size, speed]) => [flat(r, a - left * speed), size]);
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

// Draws it turning for so many milliseconds; 0 draws the finished logo. Tells when the first picture is there.
export function run(canvas, length, begun) {
  const c = canvas.getContext('2d');
  let first;
  const frame = (now) => {
    if (first === undefined) { first = now; begun(); }
    const t = length ? (now - first) / length : 1;
    draw(c, canvas.width, turned(t));
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
