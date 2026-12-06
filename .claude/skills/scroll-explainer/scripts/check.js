// Drive a scroll explainer in headless Chromium and check the things that usually break.
//   node check.js <url> [outDir=./shots]
// Works on any page built on the engine (it only relies on data-world / data-cap / data-stop / data-play).
// Prints one ok / FAIL line per check and writes a screenshot per beat at 1440 light, 1440 dark and 375.
const { chromium } = require('playwright');
const fs = require('fs');
const [, , url, out = './shots'] = process.argv;
if (!url) { console.error('usage: node check.js <url> [outDir]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

let failed = 0;
const errs = [];
function report(ok, what, detail) { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' — ' + detail : ''}`); }

// Runs in the page: scroll so the stage shows progress p.
function seek(p) {
  const svg = document.querySelector('[data-world]'), stage = svg.parentElement, track = stage.parentElement;
  const top = track.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(stage).top) || 0);
  scrollTo(0, top + (track.offsetHeight - stage.offsetHeight) * p);
}
const state = () => { const s = document.querySelector('[data-world]'); return s.getAttribute('viewBox') + s.innerHTML.replace(/ class=""/g, ''); }; // classList.toggle leaves an empty class behind
const capOn = () => { const c = document.querySelector('[data-cap].is-on'); return c && c.dataset.cap; };

(async () => {
  const browser = await chromium.launch();
  async function open(opts) {
    const pg = await browser.newPage(Object.assign({ viewport: { width: 1440, height: 900 } }, opts));
    pg.on('pageerror', e => errs.push(e.message));
    pg.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
    await pg.goto(url, { waitUntil: 'load' });
    await pg.waitForTimeout(1200);
    return pg;
  }
  const at = async (pg, p, wait = 120) => { await pg.evaluate(seek, p); await pg.waitForTimeout(wait); };

  const pg = await open();
  const live = await pg.evaluate(() => { const s = document.querySelector('[data-world]'); return !!s && !!s.closest('.is-live'); });
  report(live, 'engine started (.is-live)');
  if (!live) { console.log(errs.join('\n')); await browser.close(); process.exit(1); }

  // Sweep forward to find where each beat sits, and keep the SVG state along the way.
  const N = 80, ranges = {}, order = [], forward = {};
  for (let i = 0; i <= N; i++) {
    await at(pg, i / N, 40);
    const cap = await pg.evaluate(capOn);
    if (!ranges[cap]) { ranges[cap] = [i / N, i / N]; order.push(cap); } else ranges[cap][1] = i / N;
    if (i % 8 === 4) forward[i / N] = await pg.evaluate(state);
  }
  const caps = await pg.evaluate(() => [...document.querySelectorAll('[data-cap]')].map(c => c.dataset.cap));
  report(order.join() === caps.join(), 'every card shows once, in order', `${order.join(' → ')}${order.join() === caps.join() ? '' : '  (cards: ' + caps.join(', ') + ')'}`);

  // Stateless: landing on p straight from the end must draw exactly what scrolling there did.
  const drift = [];
  for (const p of Object.keys(forward)) {
    await at(pg, 1, 40);
    await at(pg, +p, 80);
    if (await pg.evaluate(state) !== forward[p]) drift.push((+p).toFixed(2));
  }
  report(!drift.length, 'jumping back draws the same frame as scrolling forward', drift.length ? 'differs at p = ' + drift.join(', ') + ' (a renderer keeps state, or two renderers write the same attribute)' : '');

  const mids = order.map(c => [c, ranges[c][0] + (ranges[c][1] - ranges[c][0]) * 0.7]);
  async function shoot(page, tag) {
    for (const [i, [cap, p]] of mids.entries()) {
      await at(page, p, 450);
      await page.screenshot({ path: `${out}/${String(i).padStart(2, '0')}-${cap}-${tag}.png` });
    }
  }
  await shoot(pg, '1440');

  // Stops jump to their own card.
  const stops = await pg.evaluate(() => [...document.querySelectorAll('[data-stop]')].map(b => b.dataset.stop));
  const wrong = [];
  for (const s of stops) {
    await pg.click(`[data-stop="${s}"]`);
    await pg.waitForTimeout(1300);
    const on = await pg.evaluate(capOn);
    if (on !== s) wrong.push(`${s} → ${on}`);
  }
  report(!wrong.length, `${stops.length} stops jump to their card`, wrong.join(', '));

  // Auto-play runs, hands control back on wheel, and offers Replay at the end.
  if (await pg.$('[data-play]')) {
    await at(pg, 0);
    const y0 = await pg.evaluate(() => scrollY);
    await pg.click('[data-play]');
    await pg.waitForTimeout(900);
    const ran = await pg.evaluate(() => [scrollY, document.querySelector('[data-play]').dataset.state]);
    report(ran[0] > y0 + 20 && ran[1] === 'run', 'auto-play scrolls the page');
    await pg.mouse.move(700, 450);
    await pg.mouse.wheel(0, 5);
    await pg.waitForTimeout(200);
    const y1 = await pg.evaluate(() => scrollY);
    await pg.waitForTimeout(400);
    const stopped = await pg.evaluate(() => [scrollY, document.querySelector('[data-play]').dataset.state]);
    report(Math.abs(stopped[0] - y1) < 3 && stopped[1] === 'idle', 'wheel stops auto-play');
    await at(pg, 1);
    report(await pg.evaluate(() => document.querySelector('[data-play]').dataset.state) === 'done', 'end of track shows Replay');
  }
  await pg.close();

  const dark = await open({ colorScheme: 'dark' });
  await shoot(dark, '1440-dark');
  await dark.close();

  const phone = await open({ viewport: { width: 375, height: 812 } });
  await shoot(phone, '375');
  const spill = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  report(spill <= 0, '375px: no horizontal scroll', spill > 0 ? spill + 'px too wide' : '');
  await phone.close();

  const calm = await open({ reducedMotion: 'reduce' });
  const st = await calm.evaluate(() => {
    const s = document.querySelector('[data-world]'), b = document.querySelector('[data-play]');
    return { pinned: !!s.closest('.is-live'), play: !!b && b.offsetParent !== null };
  });
  report(!st.pinned && !st.play, 'reduced motion: stage not pinned, no auto-play button');
  await calm.screenshot({ path: `${out}/reduced-motion.png`, fullPage: true });
  await calm.close();

  const nojs = await open({ javaScriptEnabled: false });
  const hidden = await nojs.evaluate(() => [...document.querySelectorAll('[data-cap]')].filter(c => !c.offsetParent || !c.innerText.trim()).map(c => c.dataset.cap));
  report(!hidden.length, 'no JS: every card is readable in order', hidden.join(', '));
  await nojs.screenshot({ path: `${out}/nojs.png`, fullPage: true });
  await nojs.close();

  report(!errs.length, 'no console errors', [...new Set(errs)].join(' | '));
  console.log(`${mids.length} beats × 3 → ${out}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
