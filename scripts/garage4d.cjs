// Garage close-ups of a 4D wheel in both modes and mid-change, to check the core stays put
// while the frame lifts, turns round or over, and drops back on.
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8080/';
const out = process.argv[3] || 'shots';
const wheel = process.argv[4] || 'tempest4d';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(url);
  await page.evaluate((wheel) => localStorage.setItem('spinforge.save', JSON.stringify({ build: { bolt: 'flame', ring: 'ember', wheel, mode: null, track: 't100', tip: 'shift4d' } })), wheel);
  await page.reload();
  await page.waitForTimeout(2500);
  await page.keyboard.press('Space');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${wheel}-1.png` });
  await page.click('[data-row="mode"] button[data-d="1"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${wheel}-2-changing.png` });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${out}/${wheel}-3.png` });
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
