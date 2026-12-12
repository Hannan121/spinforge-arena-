// Plays through every mode headlessly: garage (paints, saving builds), campaign (two
// setups, switching setup and 4D mode before the launch), custom battle and practice
// (alone, telemetry, fast-forward, relaunch). Saves screenshots and reports console errors.
//   node scripts/modetest.cjs [url] [outDir] [device name, e.g. "iPhone 15"]
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8080/';
const out = process.argv[3] || 'shots';
const device = process.argv[4];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext(device ? { ...devices[device], deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const g = (f) => page.evaluate(f);
  const wait = (ms) => page.waitForTimeout(ms);
  const until = async (fn, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await page.evaluate(fn)) return true; await wait(300); } return false; };
  const tap = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const rowNext = (key, n = 1) => page.evaluate(([k, n]) => { for (let i = 0; i < n; i++) document.querySelector(`[data-row="${k}"] button[data-d="1"]`).click(); }, [key, n]);
  // a full launch: stand, aim, bank, rip, using the keyboard
  const launch = async () => {
    for (const ms of [300, 300, 700, 700]) { await page.keyboard.press('Space'); await wait(ms); }
    return until(() => __game.screen === 'battle', 30000);
  };

  await page.goto(url);
  await page.evaluate(() => localStorage.setItem('spinforge.save', JSON.stringify({ build: { bolt: 'flame', ring: 'ember', wheel: 'tempest4d', mode: 'assault', track: 't100', tip: 'shift4d', paint: 'stock' } })));
  await page.reload(); await wait(2500);
  await shot('01-title');

  // garage: colours and saved builds
  await tap('#btnGarage'); await wait(800);
  await rowNext('paint', 2); await wait(300);
  // (on a portrait phone the saved builds are on their own tab)
  const tab = (t) => page.evaluate((t) => document.querySelector(`#garage .gTabs [data-tab="${t}"]`).click(), t);
  await tab('saved'); await wait(200);
  await page.fill('#buildName', 'Storm Diver'); await tap('#btnSaveBuild'); await wait(300);
  await rowNext('tip', 1); await rowNext('paint', 3); await wait(200);
  await page.fill('#buildName', 'Storm Wall'); await page.press('#buildName', 'Enter'); await wait(300);
  await page.fill('#buildName', 'Spare'); await tap('#btnSaveBuild'); await wait(300);
  // delete needs two presses
  await page.evaluate(() => [...document.querySelectorAll('.saved')].pop().querySelector('.del').click()); await wait(200);
  await page.evaluate(() => [...document.querySelectorAll('.saved')].pop().querySelector('.del').click()); await wait(300);
  console.log('saved builds:', JSON.stringify(await g(() => __game.library.map((s) => s.name + ' ' + s.build.tip + ' ' + s.build.paint))));
  await page.evaluate(() => document.querySelector('.saved').click()); await wait(1500);
  await shot('02-garage');
  await tap('#btnGarageDone'); await wait(600);
  console.log('after done:', await g(() => __game.screen));

  // campaign with two setups
  await tap('#btnCampaign'); await wait(800);
  await rowNext('deckB', 3); await wait(1500);
  await shot('03-campaign');
  console.log('deck:', JSON.stringify(await g(() => __game.camp.deck)));
  await tap('#btnCampFight'); await wait(1500);
  console.log('screen', await g(() => __game.screen), 'step', await g(() => __game.lstep), 'setups', await g(() => __game.match.setups.map((s) => s.slot + ':' + s.name).join(', ')));
  await shot('04-prelaunch');
  const before = await g(() => __game.match.playerBuild.mode);
  await page.keyboard.press('m'); await wait(700);
  await shot('05-mode-change');
  const after = await g(() => __game.match.playerBuild.mode);
  await page.keyboard.press('c'); await wait(500);
  console.log('mode', before, '->', after, '| active setup', await g(() => __game.match.active), await g(() => __game.match.playerBuild.tip));
  await tap('#btnModeSwap'); await wait(300);
  console.log('mode after button:', await g(() => __game.match.playerBuild.mode));
  console.log('battle started:', await launch());
  await wait(1500); await shot('06-campaign-battle');
  await g(() => __game.advance(80));
  await until(() => ['roundEnd', 'matchEnd'].includes(__game.screen));
  console.log('round over:', await g(() => __game.screen), JSON.stringify(await g(() => __game.match.score)), 'swap hidden', await g(() => document.getElementById('btnSwap').hidden));
  await shot('07-campaign-round');

  // custom battle
  await g(() => __game.go.custom()); await wait(800);
  await rowNext('c_opp', 3); await rowNext('c_stadium', 4); await rowNext('c_target', 3); await wait(1500);
  await shot('08-custom');
  console.log('custom:', await g(() => document.getElementById('v_c_opp').textContent + ' / ' + document.getElementById('v_c_stadium').textContent + ' / ' + document.getElementById('v_c_target').textContent));
  await tap('#btnCustomGo'); await wait(1200);
  console.log('battle started:', await launch());
  await wait(1500); await shot('09-custom-battle');
  await g(() => __game.advance(80));
  await until(() => ['roundEnd', 'matchEnd'].includes(__game.screen));
  console.log('round over:', await g(() => __game.screen), JSON.stringify(await g(() => __game.match.score)), 'target', await g(() => __game.match.target));
  if (await g(() => __game.screen === 'matchEnd')) await shot('10-custom-end');

  // practice alone
  await g(() => __game.go.practice()); await wait(1500);
  await shot('11-practice');
  await tap('#btnPracticeGo'); await wait(1200);
  console.log('practice solo:', await g(() => !__game.match.opp), 'started', await launch());
  await wait(2500); await shot('12-practice-run');
  console.log('tele:', await g(() => [...document.querySelectorAll('#tele .tl')].map((e) => e.textContent).join(' | ')));
  await tap('#btnFast'); await wait(300);
  await g(() => __game.advance(40));
  await until(() => __game.screen === 'practiceEnd', 120000);
  await wait(800);
  await shot('13-practice-end');
  console.log('run 1:', await g(() => document.getElementById('peTitle').textContent + ' | ' + document.getElementById('peText').textContent));
  await tap('#btnRelaunch'); await wait(500);
  console.log('relaunch step:', await g(() => __game.lstep));
  await until(() => __game.screen === 'battle', 30000);
  await wait(1500);
  await g(() => __game.endRun()); await wait(800);
  console.log('runs:', await g(() => __game.match.runs.length), await g(() => __game.screen));
  await shot('14-practice-log');
  // practice against a rival
  await tap('#btnPracticeLeave'); await wait(600);
  await rowNext('p_opp', 2); await wait(300);
  await tap('#btnPracticeGo'); await wait(1200);
  console.log('practice vs:', await g(() => __game.match.opp?.name), 'started', await launch());
  await g(() => __game.advance(80));
  await until(() => __game.screen === 'practiceEnd', 60000);
  console.log('vs run:', await g(() => document.getElementById('peTitle').textContent));
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
})();
