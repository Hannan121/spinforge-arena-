// Plays through on an emulated iPhone 15 with taps only.
const { chromium, devices } = require('playwright');
const which = process.argv[2] || 'iPhone 15';
const tag = which.includes('landscape') ? 'land' : 'port';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ ...devices[which] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto('http://127.0.0.1:8080/');
  await page.waitForTimeout(3000);
  const vp = page.viewportSize(); const W = vp.width, H = vp.height;
  await page.screenshot({ path: `shots/${tag}-1-title.png` });
  await page.tap('#btnGarage'); await page.waitForTimeout(1500);
  await page.screenshot({ path: `shots/${tag}-2-garage.png` });
  // change the wheel with its arrow, to check the touch targets work
  await page.tap('[data-row="wheel"] button[data-d="1"]'); await page.waitForTimeout(400);
  console.log('wheel now', await page.textContent('#v_wheel'));
  await page.tap('#btnGarageDone'); await page.waitForTimeout(800);
  await page.tap('#btnCustom'); await page.waitForTimeout(1200);
  await page.tap('#btnCustomGo'); await page.waitForTimeout(1500);
  console.log('screen', await page.evaluate(() => __game.screen), 'lock visible', await page.isVisible('#btnLock'));
  await page.touchscreen.tap(W * 0.65, H * 0.42); await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/${tag}-3-place.png` });
  await page.tap('#btnLock'); await page.waitForTimeout(500);
  await page.touchscreen.tap(W * 0.35, H * 0.35); await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/${tag}-4-aim.png` });
  await page.tap('#btnLock'); await page.waitForTimeout(1000);
  await page.screenshot({ path: `shots/${tag}-5-angle.png` });
  await page.touchscreen.tap(W / 2, H * 0.45); await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/${tag}-6-power.png` });
  await page.touchscreen.tap(W / 2, H * 0.45);
  console.log('plan', JSON.stringify(await page.evaluate(() => __game.pl), (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
  for (let i = 0; i < 40; i++) { if (await page.evaluate(() => __game.screen) === 'battle') break; await page.waitForTimeout(500); }
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `shots/${tag}-7-battle.png` });
  await page.tap('#btnPause'); await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/${tag}-8-pause.png` });
  console.log('paused', await page.isVisible('#pause'));
  await page.tap('#btnResume'); await page.waitForTimeout(300);
  console.log('errors', errors.length ? errors : 'none');
  await browser.close();
})();
