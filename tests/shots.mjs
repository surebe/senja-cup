// tests/shots.mjs — captures the 4 final screenshots from photo mode.
// Usage: node tests/shots.mjs [port]  (default 8931; serve.mjs must run)
// Writes screenshots/{1-cover,2-play,3-goal,4-end}.jpg (1280x720, q93 —
// the HD textures need the lower quality to stay under the 256 KiB cap)
// and PNG twins to /tmp/senja-shots/ for the regression gate.
import puppeteer from '/home/hatch/workspace/makefun/token-radar/shots-tool/node_modules/puppeteer/lib/puppeteer/puppeteer.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = join(here, '..');
const port = process.argv[2] || '8931';
const shots = [
  { name: '1-cover.jpg', query: '?shot=cover&seed=1' },
  { name: '2-play.jpg', query: '?shot=play&seed=1' },
  { name: '3-goal.jpg', query: '?shot=goal&seed=1' },
  { name: '4-end.jpg', query: '?shot=end&seed=1' },
];
mkdirSync('/tmp/senja-shots', { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--force-color-profile=srgb', '--force-device-scale-factor=1'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
for (const s of shots) {
  await page.goto(`http://localhost:${port}/${s.query}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 700));
  const png = await page.screenshot({ type: 'png' });
  const jpg = await page.screenshot({ type: 'jpeg', quality: 93 });
  writeFileSync(join(repo, 'screenshots', s.name), jpg);
  writeFileSync(join('/tmp/senja-shots', s.name.replace('.jpg', '.png')), png);
  const snap = await page.evaluate(() => window.__senja);
  console.log(s.name, JSON.stringify(snap), `jpg=${jpg.length}B`);
}
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page/console errors');
await browser.close();
