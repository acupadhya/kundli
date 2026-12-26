// Serves the built app with a stand-in for the Google Sheet at /exec: node test/serve.js [port]
// The first request's key becomes the sheet's key. GET /exec shows the rows, GET /exec?tab=Descriptions the descriptions.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { standInSheet } from './stand-in-sheet.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let sheet;
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/exec') {
    let body = '';
    for await (const part of req) body += part;
    if (req.method === 'POST') sheet ??= standInSheet(JSON.parse(body).key);
    return res.end(req.method === 'POST' ? sheet.post(body) : JSON.stringify(sheet?.tabs[new URL(req.url, 'http://x').searchParams.get('tab') ?? 'Horoscopes']?.cells ?? [], null, 1));
  }
  try {
    const file = join(dist, normalize(path === '/' ? '/index.html' : path));
    res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
}).listen(process.argv[2] ?? 4180, '127.0.0.1');
