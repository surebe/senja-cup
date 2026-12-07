// tests/gates.mjs — re-render gate (3) + axe sweep gate (4), puppeteer half.
// Re-renders the 4 photo frames to /tmp/senja-rerun/ and runs axe-core on
// the live game plus each photo frame. Writes /tmp/senja-gates.json.
// Usage: node tests/gates.mjs [port]
import puppeteer from '/home/hatch/workspace/makefun/token-radar/shots-tool/node_modules/puppeteer/lib/puppeteer/puppeteer.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';

const port = process.argv[2] || '8931';
const AXE = '/home/hatch/workspace/tools/imgqa/node_modules/axe-core/axe.min.js';
const shots = ['cover', 'play', 'goal', 'end'];
mkdirSync('/tmp/senja-rerun', { recursive: true });
const result = { rerender: {}, axe: {} };
const errors = [];

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

async function axeSweep(url, label) {
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 600));
  await page.addScriptTag({ path: AXE });
  const res = await page.evaluate(async () => {
    const r = await axe.run(document, { resultTypes: ['violations'] });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
  });
  result.axe[label] = res;
  console.log(`axe ${label}:`, res.length ? JSON.stringify(res) : '0 violations');
}

for (const shot of shots) {
  await page.goto(`http://localhost:${port}/?shot=${shot}&seed=1`, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 600));
  const png = await page.screenshot({ type: 'png' });
  writeFileSync(`/tmp/senja-rerun/${shot}.png`, png);
  const snap = await page.evaluate(() => window.__senja);
  result.rerender[shot] = { phase: snap.phase, score: snap.score, clock: snap.clock };
  console.log(`rerender ${shot}:`, JSON.stringify(result.rerender[shot]));
}

await axeSweep(`http://localhost:${port}/`, 'live');
for (const shot of shots) await axeSweep(`http://localhost:${port}/?shot=${shot}&seed=1`, shot);

result.errors = errors;
writeFileSync('/tmp/senja-gates.json', JSON.stringify(result, null, 2));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page/console errors');
await browser.close();
