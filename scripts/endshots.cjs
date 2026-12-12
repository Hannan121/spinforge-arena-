// Battle close-ups: mid-fight, then the last seconds of a top's spin (the death wobble).
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8080/';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(url);
  await page.evaluate(() => localStorage.setItem('spinforge.save', JSON.stringify({ build: { bolt: 'wave', ring: 'halo', wheel: 'fulcrum', track: 't100', tip: 'sf' }, opts: { rival: 'monolith', diff: 'pro', stadium: 'classic' } })));
  await page.reload(); await page.waitForTimeout(2500);
  await page.keyboard.press('Space'); await page.waitForTimeout(800);
  await page.click('#btnStart'); await page.waitForTimeout(1200);
  await page.mouse.click(820, 430); await page.waitForTimeout(400);
  await page.mouse.move(600, 300); await page.waitForTimeout(400);
  await page.mouse.click(600, 300); await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/e0-bank.png' });
  await page.mouse.click(640, 360); await page.waitForTimeout(500);
  await page.mouse.click(640, 360);
  for (let i = 0; i < 40; i++) { if (await page.evaluate(() => __game.screen) === 'battle') break; await page.waitForTimeout(300); }
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'shots/e1-launch.png' });
  await page.evaluate(() => __game.advance(3)); await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/e2-battle.png' });
  // run on until one top is nearly out of spin
  for (let i = 0; i < 120; i++) {
    const st = await page.evaluate(() => __game.world.tops.map((t) => [t.s - t.sCrit + 0.19, t.state]));
    if (st.some(([s, state]) => state !== 'spinning' || s < 0.215)) break;
    await page.evaluate(() => __game.advance(0.25));
  }
  for (let k = 0; k < 14; k++) {
    const info = await page.evaluate(() => __game.world.tops.map((t) => `${t.state} s=${t.s.toFixed(2)} tilt=${(t.tilt * 57.3).toFixed(0)}${t.onRim ? ' rim' : ''}`).join(' | ') + ' t=' + __game.world.t.toFixed(1));
    console.log('end', k, info);
    await page.screenshot({ path: `shots/e3-end${k}.png` });
    await page.evaluate(() => __game.advance(0.3)); await page.waitForTimeout(250);
  }
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
