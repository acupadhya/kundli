// Palm drawings: a photo is reduced to the edge and creases of the hand, one bit per dot, and never kept.
import { findHand, mapCreases } from './palm-lines.js';

// Places on a drawing are in these units. Its dots are finer: 450 x 600, or 300 x 400 in the first ones saved.
export const WIDTH = 300, HEIGHT = 400;
export const LINES = [['Life', '#ff5252'], ['Head', '#40c4ff'], ['Heart', '#ff80ab'], ['Fate', '#ffd740'], ['Sun', '#ff9100'], ['Mercury', '#69f0ae'], ['Marriage', '#b388ff'], ['Other', '#ffffff']];

// What a long press can put on a palm. The first two swell out of the hand and are drawn filled.
export const MARKS = ['Raised area', 'Strongly raised area', 'Flat area', 'Sunken area', 'Cross', 'Star', 'Triangle', 'Square', 'Island', 'Break', 'Chain', 'Fork', 'Grille', 'Dot or mole', 'Scar', 'Other'];

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function packDots(dots) {
  const bytes = new Uint8Array(Math.ceil(dots.length / 8));
  dots.forEach((on, i) => { if (on) bytes[i >> 3] |= 128 >> (i & 7); });
  const small = await through(bytes, new CompressionStream('deflate-raw'));
  let text = '';
  for (const b of small) text += String.fromCharCode(b);
  return `p1:${btoa(text)}`; // at most about 45,000 characters; a sheet cell holds 50,000
}

// Returns null for anything that is not a drawing.
export async function unpackDots(text) {
  if (!text?.startsWith('p1:')) return null;
  try {
    const bytes = await through(Uint8Array.from(atob(text.slice(3)), (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
    return [15000, 33750].includes(bytes.length) ? Uint8Array.from({ length: bytes.length * 8 }, (_, i) => (bytes[i >> 3] >> (7 - (i & 7))) & 1) : null;
  } catch {
    return null;
  }
}

// Traced lines are [[line number, x, y, x, y, ...], ...].
export function readTraces(text) {
  try {
    return JSON.parse(text || '[]').filter((t) => Array.isArray(t) && LINES[t[0]] && t.length > 4 && t.length % 2 && t.every(Number.isFinite));
  } catch {
    return [];
  }
}

// Kept in the same list: [what, x, y, radius, area, note].
export function readMarks(text) {
  try {
    return JSON.parse(text || '[]').filter((m) => Array.isArray(m) && MARKS.includes(m[0]) && m.length === 6 && m.slice(1, 4).every(Number.isFinite) && m.slice(4).every((v) => typeof v === 'string'));
  } catch {
    return [];
  }
}

function outline(ctx, hand) {
  ctx.save();
  if (hand === 'Right') { ctx.translate(WIDTH, 0); ctx.scale(-1, 1); }
  ctx.lineCap = ctx.lineJoin = 'round';
  // Wide strokes, then narrower black ones on top, leave only the outer edge.
  for (const [colour, less] of [['#77777d', 0], ['#000', 3]]) {
    ctx.strokeStyle = ctx.fillStyle = colour;
    for (const [w, ...p] of [[38, 88, 210, 62, 92], [42, 128, 200, 118, 52], [42, 170, 200, 174, 38], [40, 208, 215, 226, 70], [46, 205, 330, 266, 226]]) {
      ctx.lineWidth = w - less;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.stroke();
    }
    ctx.lineWidth = 50 - less;
    ctx.beginPath(); ctx.moveTo(94, 215); ctx.lineTo(204, 215); ctx.lineTo(202, 340); ctx.lineTo(180, 368); ctx.lineTo(116, 368); ctx.lineTo(94, 330); ctx.closePath(); ctx.stroke(); ctx.fill();
  }
  ctx.restore();
}

// Draws the photo, or else the line drawing, or else an empty hand; then the traced lines and marks.
export function paintPalm(canvas, { hand, dots, traces, marks = [], photo }) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (photo) ctx.drawImage(photo, 0, 0, WIDTH, HEIGHT);
  else if (dots) {
    ctx.fillStyle = '#c9c9d0';
    const across = Math.sqrt(dots.length * 0.75), size = WIDTH / across;
    dots.forEach((on, i) => { if (on) ctx.fillRect((i % across) * size, Math.floor(i / across) * size, size, size); });
  } else outline(ctx, hand);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 3.5;
  for (const [line, ...p] of traces) {
    ctx.strokeStyle = LINES[line][1];
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  }
  ctx.lineWidth = 1.5;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  marks.forEach(([what, x, y, r], n) => {
    const raised = MARKS.indexOf(what);
    ctx.strokeStyle = '#ffd740';
    ctx.fillStyle = raised === 1 ? '#ffd74088' : '#ffd74044';
    ctx.setLineDash(what === 'Sunken area' ? [4, 3] : []);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    if (raised < 2) ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#000c';
    ctx.beginPath(); ctx.arc(x, y, 8.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(n + 1, x, y + 1);
  });
}

// The part of a photo around the hand in the shape of the drawing, and a map of its creases.
export async function readPhoto(file) {
  const image = await createImageBitmap(file);
  const copy = (x, y, scale, w, h) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, -x * scale, -y * scale, image.width * scale, image.height * scale);
    return { canvas, width: w, height: h, data: ctx.getImageData(0, 0, w, h).data };
  };
  const k = 480 / Math.max(image.width, image.height);
  const small = copy(0, 0, k, Math.round(image.width * k), Math.round(image.height * k));
  const found = findHand(small);
  let [l, t, r, b] = [0, 0, image.width, image.height];
  let hand = null, high = Math.min(b, (r * HEIGHT) / WIDTH);
  if (found) {
    const xs = [], ys = [];
    found.forEach((on, i) => { if (on) { xs.push(i % small.width); ys.push(Math.floor(i / small.width)); } });
    [l, r] = [xs, xs].map((all, end) => all.reduce(end ? (p, q) => Math.max(p, q) : (p, q) => Math.min(p, q)) / k);
    [t, b] = [ys[0] / k, ys.at(-1) / k];
    high = Math.max(b - t, ((r - l) * HEIGHT) / WIDTH) * 1.06;
  }
  const [x, y] = [(l + r) / 2 - (high * WIDTH) / HEIGHT / 2, (t + b) / 2 - high / 2];
  if (found) {
    hand = Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => {
      const [u, v] = [Math.round((x + ((i % WIDTH) / HEIGHT) * high) * k), Math.round((y + (Math.floor(i / WIDTH) / HEIGHT) * high) * k)];
      return u >= 0 && v >= 0 && u < small.width && v < small.height ? found[v * small.width + u] : 0;
    });
  }
  const map = mapCreases(copy(x, y, (HEIGHT * 3) / high, WIDTH * 3, HEIGHT * 3), hand, WIDTH);
  const photo = copy(x, y, (HEIGHT * 2) / high, WIDTH * 2, HEIGHT * 2).canvas;
  image.close();
  return { photo, map, outlined: Boolean(hand) };
}
