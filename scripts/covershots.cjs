// Real frames of the game for its cover: the attract battle behind the logo.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, w, h] of [['cover', 1280, 720], ['tall', 600, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await page.goto('http://127.0.0.1:8080/?patch-shot=1');
    // wait for the attract battle to be underway with both tops spinning and close together
    let best = null;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(700);
      const d = await page.evaluate(() => { const w = __game.world; if (!w || w.t < 1.5) return 99; const [a, b] = w.tops; if (a.state !== 'spinning' || b.state !== 'spinning') return 99; return Math.hypot(a.x - b.x, a.z - b.z); });
      if (d < 2.2) { best = d; break; }
    }
    await page.screenshot({ path: `shots/${name}.png` });
    console.log(name, 'distance', best);
    await page.close();
  }
  await browser.close();
})();
