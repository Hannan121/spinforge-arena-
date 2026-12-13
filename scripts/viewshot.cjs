// Screenshots of the part viewer (tools/viewer.html) for a build, under `npm run dev`.
//   node scripts/viewshot.cjs out.png "wheel=tempest4d&mode=barrage&tip=wd" [dev server url]
const { chromium } = require('playwright');
const [out = 'view.png', query = '', base = 'http://127.0.0.1:5173/'] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1640, height: 560 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  await page.goto(`${base}tools/viewer.html?${query}`);
  await page.waitForFunction(() => window.viewerReady === true, null, { timeout: 60000 }).catch(() => errors.push('viewer never finished'));
  await page.locator('#grid').screenshot({ path: out });
  if (errors.length) console.log('errors:', errors);
  await browser.close();
})();
