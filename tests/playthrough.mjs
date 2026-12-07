// tests/playthrough.mjs — end-to-end playthrough (gate 1).
// Plays a real match with simulated keyboard only: pass, dribble, shoot
// until a goal, then waits for the 00:00 whistle, checks the end screen
// and restarts with R. Fails on any page/console error.
// Usage: node tests/playthrough.mjs [port]  (default 8931)
import puppeteer from '/home/hatch/workspace/makefun/token-radar/shots-tool/node_modules/puppeteer/lib/puppeteer/puppeteer.js';

const port = process.argv[2] || '8931';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
const events = [];

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

// Trap the FIRST snapshot the game publishes: with no human input the
// AI can tackle and score within a few seconds, so any post-load read
// races the kick-off state this test wants to verify.
await page.evaluateOnNewDocument(() => {
  let val;
  Object.defineProperty(window, '__senja', {
    configurable: true,
    get() { return val; },
    set(v) { if (!window.__firstSnap) window.__firstSnap = v; val = v; },
  });
});
await page.goto(`http://localhost:${port}/?clock=60`, { waitUntil: 'networkidle0', timeout: 30000 });
await page.waitForFunction(() => window.__senja, { timeout: 10000 });
const snap = () => page.evaluate(() => window.__senja);

// Steering: hold the arrow keys that move the active player toward (tx,ty).
const held = new Set();
async function steer(tx, ty, sprint) {
  const s = await snap();
  const a = s.active;
  if (!a) return s;
  const want = new Set();
  if (a.x < tx - 14) want.add('ArrowRight');
  if (a.x > tx + 14) want.add('ArrowLeft');
  if (a.y < ty - 14) want.add('ArrowDown');
  if (a.y > ty + 14) want.add('ArrowUp');
  if (sprint) want.add('Shift');
  for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
  return s;
}
async function releaseKeys() {
  for (const k of [...held]) { await page.keyboard.up(k); held.delete(k); }
}

let s = await page.evaluate(() => window.__firstSnap || window.__senja);
console.log('kickoff:', JSON.stringify(s));
if (s.phase !== 'play' || s.carrier !== 'senja') throw new Error('bad kickoff state');
s = await snap();

// 1. Pass once (X), then chase the ball.
await page.keyboard.press('x');
await sleep(300);
s = await snap();
console.log('after pass:', JSON.stringify(s.stats));
if (s.stats.passes < 1) events.push('WARN: pass did not register');

// 2. Dribble at the ARUS goal and shoot until somebody scores.
const t0 = Date.now();
let goalSeen = false;
let shooting = false;
while (Date.now() - t0 < 90000) {
  s = await snap();
  if (s.phase === 'goal') { goalSeen = true; events.push(`GOAL ${s.score.senja}-${s.score.arus} at clock ${s.clock}`); await sleep(3200); continue; }
  if (s.phase === 'end') break;
  if (s.phase !== 'play') { await sleep(200); continue; }
  if (s.carrier === 'senja' && s.active) {
    const dGoal = Math.hypot(1180 - s.active.x, 360 - s.active.y);
    if (dGoal < 250 && !shooting) {
      shooting = true;
      await releaseKeys();
      await page.keyboard.down('Space');
      await sleep(850); // full charge
      await page.keyboard.up('Space');
      await sleep(1200);
      shooting = false;
      s = await snap();
      if (s.phase === 'goal') { goalSeen = true; events.push(`GOAL ${s.score.senja}-${s.score.arus} at clock ${s.clock}`); await sleep(3200); }
      continue;
    }
    await steer(1180, 360, true);
  } else {
    // Chase the ball.
    await steer(s.ball.x, s.ball.y, true);
  }
  await sleep(90);
}
await releaseKeys();
s = await snap();
console.log('after attack loop:', JSON.stringify(s));
if (!goalSeen) events.push('WARN: no goal in 90 s of play');

// 3. Wait for the final whistle (clock was 20 s; goal celebrations pause it).
const t1 = Date.now();
while (Date.now() - t1 < 60000) {
  s = await snap();
  if (s.phase === 'end') break;
  await sleep(500);
}
console.log('end screen:', JSON.stringify(s));
if (s.phase !== 'end') throw new Error('match never reached PELUIT AKHIR');
if (s.clock !== 0) throw new Error('clock not 0 at full time');
if (!s.winner) throw new Error('no winner at full time');

// 4. Restart with R and confirm a fresh kick-off.
await page.keyboard.press('r');
await sleep(600);
s = await snap();
console.log('after R:', JSON.stringify(s));
if (s.phase !== 'play') throw new Error('R did not restart the match');
if (s.clock !== 120 || s.score.senja !== 0 || s.score.arus !== 0) throw new Error('restart state wrong');

console.log('EVENTS:', events.join(' | ') || 'none');
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page/console errors');
await browser.close();
if (errors.length) process.exit(1);
console.log('PLAYTHROUGH PASS');
