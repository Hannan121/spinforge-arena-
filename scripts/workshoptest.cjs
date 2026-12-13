// Plays through the workshop headlessly: design a wheel, save it, make a tip and put it on
// your top, open the wheel again from your parts, test it in practice, and check both come
// back after a reload. Saves screenshots and reports console errors.
//   node scripts/workshoptest.cjs [device name, e.g. "iPhone 15"] [outDir]
const { chromium, devices } = require('playwright');
const dev = process.argv[2];
const out = (process.argv[3] || 'shots') + '/';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  const tag = dev ? dev.replace(/\s+/g, '_') : 'desk';
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  await p.goto('http://127.0.0.1:8080/');
  await p.evaluate(() => localStorage.clear());
  await p.reload(); await p.waitForTimeout(2500);
  const tap = async (sel) => { const el = p.locator(sel); if (dev) await el.tap(); else await el.click(); await p.waitForTimeout(500); };
  await tap('#btnGarage'); await p.waitForTimeout(1500);
  await p.screenshot({ path: out + `ws-${tag}-0-garage.png` });
  await tap('#btnWorkshop'); await p.waitForTimeout(2500);
  await p.screenshot({ path: out + `ws-${tag}-1-workshop.png` });
  // change the design: more, shallower teeth, then heavier
  const setR = async (key, v) => { await p.evaluate(([k, v]) => { const r = document.querySelector(`[data-slider="${k}"] input`); r.value = v; r.dispatchEvent(new Event('input')); }, [key, v]); await p.waitForTimeout(300); };
  await setR('n', 5); await setR('depth', 0.3); await setR('front', 0); await setR('back', 0.9); await setR('weight', 44);
  await p.waitForTimeout(1500);
  const r1 = await p.evaluate(() => ({ stats: document.querySelector('#wsStats').innerText.replace(/\s+/g, ' ').slice(0, 300), desc: document.querySelector('#wsDesc').innerText }));
  console.log('after sliders', JSON.stringify(r1));
  await p.screenshot({ path: out + `ws-${tag}-2-five.png` });
  if (dev) { await tap('#workshop .gTabs button[data-tab="stats"]'); await p.screenshot({ path: out + `ws-${tag}-2b-ratings.png` }); await tap('#workshop .gTabs button[data-tab="mine"]'); }
  await p.fill('#wsName', 'Storm Edge');
  await tap('#btnWsSave');
  console.log('note', await p.locator('#wsNote').innerText());
  await p.screenshot({ path: out + `ws-${tag}-3-saved.png` });
  if (dev) await tap('#workshop .gTabs button[data-tab="design"]');
  // a tip
  await tap('#wsRows [data-row="wsKind"] button[data-d="1"]'); await p.waitForTimeout(1200);
  await tap('#wsRows [data-row="wsTipKind"] button[data-d="1"]');
  await setR('width', 0.9); await setR('grip', 0.1);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: out + `ws-${tag}-4-tip.png` });
  if (dev) await tap('#workshop .gTabs button[data-tab="mine"]');
  await p.fill('#wsName', 'Anchor Ball');
  await tap('#btnWsUse'); await p.waitForTimeout(2000);
  const g = await p.evaluate(() => ({ screen: window.__game.screen, wheel: document.querySelector('#v_wheel').innerText, tip: document.querySelector('#v_tip').innerText, save: JSON.parse(localStorage.getItem('spinforge.save')).custom }));
  console.log('garage', JSON.stringify(g));
  await p.screenshot({ path: out + `ws-${tag}-5-garage.png` });
  // put the wheel on too, from the garage rows, then test it
  await tap('#btnWorkshop'); await p.waitForTimeout(1500);
  if (dev) await tap('#workshop .gTabs button[data-tab="mine"]');
  await tap('#wsList .saved[data-kind="wheel"]'); await p.waitForTimeout(1200);
  await tap('#btnWsTest'); await p.waitForTimeout(2500);
  console.log('test screen', await p.evaluate(() => window.__game.screen), await p.evaluate(() => JSON.stringify(window.__game.actors.map((a) => a.top.stats.parts.wheel.name + '/' + a.top.stats.parts.tip.name))));
  await p.screenshot({ path: out + `ws-${tag}-6-practice.png` });
  // reload: the parts come back
  await p.reload(); await p.waitForTimeout(2500);
  const l = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('spinforge.save')); return { build: s.build, n: s.custom.wheels.length + s.custom.tips.length }; });
  console.log('after reload', JSON.stringify(l));
  const bad = errs.filter((e) => !e.startsWith('warning'));
  console.log(bad.length ? 'ERRORS ' + JSON.stringify(bad) : 'no console errors');
  await b.close();
})();
