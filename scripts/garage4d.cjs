// Garage close-ups of a 4D wheel in both modes and mid-flip, to check the core stays put.
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8080/';
const out = process.argv[3] || 'shots';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(url);
  await page.evaluate(() => localStorage.setItem('spinforge.save', JSON.stringify({ build: { bolt: 'flame', ring: 'ember', wheel: 'tempest4d', mode: 'attack', track: 't100', tip: 'shift4d' } })));
  await page.reload();
  await page.waitForTimeout(2500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/g1-attack.png` });
  await page.click('[data-row="mode"] button[data-d="1"]');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/g2-flipping.png` });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${out}/g3-stamina.png` });
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
