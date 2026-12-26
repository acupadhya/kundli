import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Writes sw.js, which keeps every file of the build for offline use. A new build is a new cache;
// it takes over when the app is on Home, or once all its windows are closed.
const offline = {
  name: 'offline',
  writeBundle({ dir }) {
    const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js').map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').split('/dist/').pop());
    const version = files.reduce((hash, f) => hash.update(f).update(readFileSync(`${dir}/${f}`)), createHash('sha256')).digest('hex').slice(0, 12);
    writeFileSync(`${dir}/sw.js`, readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8').replace('__VERSION__', version).replace('[/* files */]', JSON.stringify(files)));
  },
};

export default defineConfig({
  base: './', // works from any folder of any host
  plugins: [offline],
});
