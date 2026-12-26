// Finds the edge of the hand and its creases in a photo. Pictures here are { data: RGBA bytes, width, height }.

function blur(from, w, h, s) {
  const r = Math.ceil(s * 2.5);
  const weights = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s)));
  const total = weights.reduce((a, b) => a + b);
  const pass = (src, step, along, lines, next) => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) for (let p = 0; p < along; p++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += weights[k + r] * src[l * next + Math.min(along - 1, Math.max(0, p + k)) * step];
      out[l * next + p * step] = sum / total;
    }
    return out;
  };
  return pass(pass(from, 1, w, h, w), w, h, w, 1);
}

// A wide blur: three running averages, which cost the same at any width.
function haze(from, w, h, s) {
  const r = Math.round(s);
  let now = from;
  for (let n = 0; n < 3; n++) for (const [step, along, lines, next] of [[1, w, h, w], [w, h, w, 1]]) {
    const out = new Float32Array(now.length);
    for (let l = 0; l < lines; l++) {
      const at = (p) => now[l * next + Math.min(along - 1, Math.max(0, p)) * step];
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += at(k);
      for (let p = 0; p < along; p++) { out[l * next + p * step] = Math.max(0, sum / (2 * r + 1)); sum += at(p + r + 1) - at(p - r); }
    }
    now = out;
  }
  return now;
}

// Groups of touching dots, as lists of positions.
function groups(on, w, h) {
  const seen = new Uint8Array(on.length), found = [];
  for (let i = 0; i < on.length; i++) {
    if (!on[i] || seen[i]) continue;
    const list = [i];
    seen[i] = 1;
    for (let n = 0; n < list.length; n++) {
      const x = list[n] % w, y = (list[n] - x) / w;
      for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) {
        const j = v * w + u;
        if (on[j] && !seen[j]) { seen[j] = 1; list.push(j); }
      }
    }
    found.push(list);
  }
  return found;
}

// 1 for each dot of the hand, or null when it cannot be told from what is behind it (or fills the picture).
export function findHand({ data, width: w, height: h }) {
  const parts = [0, 1, 2].map((c) => blur(Float32Array.from({ length: w * h }, (_, i) => data[i * 4 + c]), w, h, 1.5));
  // Colour counts for more than brightness, so a shadow on the hand is still the hand.
  const look = (i) => { const [r, g, b] = parts.map((p) => p[i]); return [0.2 * (r + g + b), 1.4 * (r - g), 1.4 * (g - b)]; };
  const looks = Array.from({ length: w * h }, (_, i) => look(i));
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const nearest = (c, shades) => { let best = 0; for (let k = 1; k < shades.length; k++) if (far(c, shades[k]) < far(c, shades[best])) best = k; return best; };
  // The main shades among some dots.
  const shadesOf = (dots, count) => {
    const some = dots.filter((_, n) => n % Math.ceil(dots.length / 3000) === 0).map((i) => looks[i]).sort((a, b) => a[0] - b[0]);
    let shades = Array.from({ length: count }, (_, k) => some[Math.floor(((k + 0.5) / count) * some.length)]);
    for (let round = 0; round < 8; round++) {
      const sums = shades.map(() => [0, 0, 0, 0]);
      for (const c of some) { const q = sums[nearest(c, shades)]; q[0] += c[0]; q[1] += c[1]; q[2] += c[2]; q[3]++; }
      shades = sums.map((q, k) => (q[3] ? q.slice(0, 3).map((v) => v / q[3]) : shades[k]));
    }
    return shades;
  };
  const all = looks.map((_, i) => i);
  const place = (i) => [(i % w) / w, Math.floor(i / w) / h];
  let skin = shadesOf(all.filter((i) => { const [x, y] = place(i); return x > 0.36 && x < 0.64 && y > 0.45 && y < 0.75; }), 4);
  // Shades at the border that match the palm are the wrist or a thumb, not what is behind the hand.
  const rest = shadesOf(all.filter((i) => { const [x, y] = place(i); return x < 0.03 || x > 0.97 || y < 0.03 || y > 0.97; }), 7).filter((c) => far(c, skin[nearest(c, skin)]) > 20);
  if (!rest.length) return null;
  let on;
  for (let round = 0; round < 3; round++) {
    const shades = [...skin, ...rest];
    // Averaged over neighbours, so single dots do not decide.
    on = blur(Float32Array.from(looks, (c) => (nearest(c, shades) < skin.length ? 1 : 0)), w, h, 1.5).map((v) => (v > 0.5 ? 1 : 0));
    const now = all.filter((i) => on[i]);
    if (!now.length) return null;
    if (round < 2) skin = [...skin, ...shadesOf(now, 5)].filter((c) => far(c, rest[nearest(c, rest)]) > 14);
    if (!skin.length) return null;
  }
  const largest = (dots) => groups(dots, w, h).reduce((a, b) => (b.length > a.length ? b : a), []);
  const body = new Uint8Array(w * h);
  largest(on).forEach((i) => { body[i] = 1; });
  // Holes: whatever is not the hand and does not reach the border.
  for (const list of groups(body.map((v) => 1 - v), w, h)) if (list.length < w * h * 0.01 && !list.some((i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1))) list.forEach((i) => { body[i] = 1; });
  const share = body.reduce((a, b) => a + b, 0) / (w * h);
  return share > 0.12 && share < 0.93 ? blur(Float32Array.from(body), w, h, 1.6).map((v) => (v > 0.5 ? 1 : 0)) : null;
}

// How strongly each dot is the middle of a dark line. hand: from findHand on a smaller copy of the picture, or null.
export function mapCreases({ data, width: w, height: h }, hand, handWidth) {
  // Creases show best in green and blue; red light goes through the skin.
  const grey = Float32Array.from({ length: w * h }, (_, i) => 0.1 * data[i * 4] + 0.6 * data[i * 4 + 1] + 0.3 * data[i * 4 + 2]);
  let inside = new Float32Array(w * h).fill(1);
  if (hand) {
    const k = handWidth / w, rows = hand.length / handWidth;
    inside = blur(inside.map((_, i) => hand[Math.min(rows - 1, Math.floor(Math.floor(i / w) * k)) * handWidth + Math.floor((i % w) * k)]), w, h, 4);
  }
  const light = haze(grey, w, h, 14);
  const deep = hand ? haze(inside, w, h, 9) : inside; // clear of the shading along the edge
  const best = new Float32Array(w * h), nx = new Float32Array(w * h), ny = new Float32Array(w * h);
  for (const s of [1.4, 2.4, 4]) {
    const b = blur(grey, w, h, s);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (deep[i] < 0.96) continue; // the edge of the hand is drawn on its own
      const xx = b[i - 1] + b[i + 1] - 2 * b[i], yy = b[i - w] + b[i + w] - 2 * b[i];
      const xy = (b[i - w - 1] + b[i + w + 1] - b[i - w + 1] - b[i + w - 1]) / 4;
      const mid = (xx + yy) / 2, d = Math.hypot((xx - yy) / 2, xy);
      const v = (s ** 1.6 * (mid + d - Math.abs(mid - d))) / (light[i] + 20); // bends across, not along: a line, not a spot
      if (v > best[i]) {
        const a = Math.atan2(2 * xy, xx - yy) / 2;
        best[i] = v; nx[i] = Math.cos(a); ny[i] = Math.sin(a);
      }
    }
  }
  // Lines go on in their own direction and skin texture does not, so add up along each line.
  const along = new Float32Array(w * h);
  for (let i = 0; i < best.length; i++) {
    if (!best[i]) continue;
    const x = i % w, y = (i - x) / w;
    let sum = 0;
    for (let t = -14; t <= 14; t += 2) {
      const u = Math.round(x - ny[i] * t), v = Math.round(y + nx[i] * t);
      if (u < 0 || v < 0 || u >= w || v >= h) continue;
      const j = v * w + u;
      sum += best[j] * (nx[i] * nx[j] + ny[i] * ny[j]) ** 4;
    }
    along[i] = sum / 15;
  }
  // Judged against the skin around it, so a wrinkled part does not hide faint lines elsewhere.
  const busy = haze(along, w, h, 24);
  const usual = busy.reduce((a, b) => a + b, 0) / Math.max(1, busy.reduce((n, v) => n + (v > 0), 0));
  const middle = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, side = Math.round(ny[i]) * w + Math.round(nx[i]);
    if (along[i] && along[i] >= along[i - side] && along[i] > along[i + side]) middle[i] = (along[i] * 2 * usual) / (busy[i] + usual);
  }
  const edge = [];
  if (hand) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (inside[i] >= 0.5 && (inside[i - 1] < 0.5 || inside[i + 1] < 0.5 || inside[i - w] < 0.5 || inside[i + w] < 0.5)) edge.push(i);
  }
  return { middle, edge, area: deep.reduce((n, v) => n + (v >= 0.96), 0), ranked: middle.filter((v) => v > 0.004).sort().reverse(), width: w, height: h };
}

// Dots of a drawing half as wide and high as the map. detail: 1 (main lines only) to 10 (every line found).
export function drawCreases({ middle, edge, area, ranked, width: w, height: h }, detail) {
  const at = (share) => ranked[Math.min(ranked.length - 1, Math.floor(area * share))] ?? Infinity;
  const strong = at(0.0025 * 1.32 ** detail), bold = at(0.006);
  const out = new Uint8Array((w * h) / 4);
  const dot = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) out[(y >> 1) * (w >> 1) + (x >> 1)] = 1; };
  // A line starts where it is clear, or is long, and is followed while it is at least 0.42 times as clear.
  for (const list of groups(middle.map((v) => (v > strong * 0.42 && v > 0.004 ? 1 : 0)), w, h)) {
    if (list.length < 34 - 2 * detail || (list.length < 100 - 6 * detail && !list.some((i) => middle[i] >= strong))) continue;
    for (const i of list) {
      const x = i % w, y = (i - x) / w;
      dot(x, y);
      if (middle[i] >= bold) { dot(x + 2, y); dot(x, y + 2); }
    }
  }
  for (const i of edge) dot(i % w, Math.floor(i / w));
  return out;
}
