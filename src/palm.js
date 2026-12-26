// Palm drawings: a photo is reduced to its dark lines, one bit per dot, and never kept.
export const WIDTH = 300, HEIGHT = 400;
export const LINES = [['Life', '#ff5252'], ['Head', '#40c4ff'], ['Heart', '#ff80ab'], ['Fate', '#ffd740'], ['Sun', '#ff9100'], ['Mercury', '#69f0ae'], ['Marriage', '#b388ff'], ['Other', '#ffffff']];

// Marks dots that are darker than their surroundings by more than `step`. grey: brightness 0-255 of each dot.
export function findLines(grey, step, width = WIDTH, height = HEIGHT) {
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++) {
    row += grey[y * width + x];
    sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row;
  }
  const mean = (x, y, r) => {
    const [l, t, e, b] = [Math.max(0, x - r), Math.max(0, y - r), Math.min(width, x + r + 1), Math.min(height, y + r + 1)];
    const at = (px, py) => sums[py * (width + 1) + px];
    return (at(e, b) - at(l, b) - at(e, t) + at(l, t)) / ((e - l) * (b - t));
  };
  const dark = grey.map((_, i) => (mean(i % width, Math.floor(i / width), 9) - mean(i % width, Math.floor(i / width), 1) > step ? 1 : 0));
  // Specks with fewer than three dark neighbours are skin texture, not lines.
  return dark.map((on, i) => {
    if (!on) return 0;
    let near = -1;
    const x = i % width, y = Math.floor(i / width);
    for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) near += dark[v * width + u];
    return near >= 3 ? 1 : 0;
  });
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function packDots(dots) {
  const bytes = new Uint8Array(Math.ceil(dots.length / 8));
  dots.forEach((on, i) => { if (on) bytes[i >> 3] |= 128 >> (i & 7); });
  const small = await through(bytes, new CompressionStream('deflate-raw'));
  let text = '';
  for (const b of small) text += String.fromCharCode(b);
  return `p1:${btoa(text)}`; // at most about 20,000 characters; a sheet cell holds 50,000
}

// Returns null for anything that is not a drawing.
export async function unpackDots(text) {
  if (!text?.startsWith('p1:')) return null;
  try {
    const bytes = await through(Uint8Array.from(atob(text.slice(3)), (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
    return bytes.length === WIDTH * HEIGHT / 8 ? Uint8Array.from({ length: WIDTH * HEIGHT }, (_, i) => (bytes[i >> 3] >> (7 - (i & 7))) & 1) : null;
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

// Draws the photo, or else the line drawing, or else an empty hand; then the traced lines.
export function paintPalm(canvas, { hand, dots, traces, photo }) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (photo) ctx.drawImage(photo, 0, 0, WIDTH, HEIGHT);
  else if (dots) {
    ctx.fillStyle = '#c9c9d0';
    dots.forEach((on, i) => { if (on) ctx.fillRect(i % WIDTH, Math.floor(i / WIDTH), 1, 1); });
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
}

// The middle of a photo in the shape of the drawing, and the brightness of its dots.
export async function readPhoto(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(image.width / WIDTH, image.height / HEIGHT);
  const crop = (w, h) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, (image.width - WIDTH * scale) / 2, (image.height - HEIGHT * scale) / 2, WIDTH * scale, HEIGHT * scale, 0, 0, w, h);
    return [canvas, ctx];
  };
  const { data } = crop(WIDTH, HEIGHT)[1].getImageData(0, 0, WIDTH, HEIGHT);
  const photo = crop(WIDTH * 2, HEIGHT * 2)[0];
  image.close();
  return { photo, grey: Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) };
}
