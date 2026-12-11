const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto('http://127.0.0.1:8080/');
  await page.waitForTimeout(2500);
  await page.keyboard.press('Space'); await page.waitForTimeout(800);
  await page.click('#btnStart'); await page.waitForTimeout(1200);
  // stand near the rim, aim tangentially, bank hard, rip
  await page.mouse.click(860, 470); await page.waitForTimeout(300);
  await page.mouse.move(880, 250); await page.waitForTimeout(300);
  await page.mouse.click(880, 250); await page.waitForTimeout(1200);
  await page.mouse.click(640, 360); await page.waitForTimeout(500);
  await page.mouse.click(640, 360);
  for (let i = 0; i < 60; i++) { if (await page.evaluate(() => __game.screen) === 'battle') break; await page.waitForTimeout(500); }
  let k = 0, clashSeen = false;
  for (let i = 0; i < 40 && k < 4; i++) {
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({ t: __game.world.t.toFixed(1), s: __game.world.tops.map((t) => t.s.toFixed(2) + ' ' + t.state) }));
    await page.screenshot({ path: `shots/b${k}.png` }); console.log('shot', k, JSON.stringify(info)); k++;
    if (await page.evaluate(() => __game.screen) !== 'battle') break;
  }
  await browser.close();
})();
