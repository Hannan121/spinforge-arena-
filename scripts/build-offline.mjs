// Builds the whole game into one self-contained HTML file that runs with no connection:
// the code and styles inline, the studio lighting map embedded as data, and the two fonts
// embedded (if they can be fetched now; otherwise the page falls back to system fonts).
// Save the file on a phone or computer and open it in a browser.
//   npm run build:offline      -> dist-offline/spinforge-arena-offline.html
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist-offline';
rmSync(OUT, { recursive: true, force: true });
await build({
  logLevel: 'warn',
  build: {
    outDir: OUT,
    assetsInlineLimit: 1e9,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { codeSplitting: false } },
  },
});

const assets = join(OUT, 'assets');
const files = readdirSync(assets);
const jsFile = files.find((f) => f.endsWith('.js'));
const cssFile = files.find((f) => f.endsWith('.css'));
let js = readFileSync(join(assets, jsFile), 'utf8');
const css = cssFile ? readFileSync(join(assets, cssFile), 'utf8') : '';
let html = readFileSync(join(OUT, 'index.html'), 'utf8');

// files the game fetches at run time, embedded as data URLs
const embed = { 'assets/hdri/whiteStudio02/white_studio_02_1k.hdr': 'public/assets/hdri/whiteStudio02/white_studio_02_1k.hdr' };
// and every wheel model (content/wheels.js `model`)
for (const f of readdirSync('public/assets/models')) if (f.endsWith('.glb')) embed[`assets/models/${f}`] = `public/assets/models/${f}`;
// Every file goes in window.SPINFORGE_ASSETS (render.js assetUrl looks there first): model
// paths are built at run time (content `m('narwhal')`), so they can't be found and swapped as
// text in the code. (Swapping literal paths missed all 25 models once, silently.)
const mapped = {};
for (const [url, path] of Object.entries(embed)) mapped[url] = `data:application/octet-stream;base64,${readFileSync(path).toString('base64')}`;
console.log(`files embedded: ${Object.keys(mapped).length} (${Object.keys(mapped).filter((k) => k.endsWith('.glb')).length} models)`);

// the fonts: the Latin files from Google Fonts, embedded
let fontCss = '';
const fontLink = html.match(/<link[^>]+href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"[^>]*>/);
if (fontLink) {
  try {
    const ua = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' };
    const sheet = await (await fetch(fontLink[1].replace(/&amp;/g, '&'), { headers: ua })).text();
    // keep the Latin subset of each face (its unicode-range starts at U+0000)
    const faces = sheet.split('@font-face').slice(1).map((b) => '@font-face' + b.slice(0, b.indexOf('}') + 1)).filter((b) => /unicode-range:\s*U\+0000/.test(b));
    for (const face of faces) {
      const src = face.match(/url\((https:[^)]+\.woff2)\)/)[1];
      const data = Buffer.from(await (await fetch(src)).arrayBuffer()).toString('base64');
      fontCss += face.replace(src, `data:font/woff2;base64,${data}`) + '\n';
    }
    console.log(`fonts embedded: ${faces.length}`);
  } catch (e) {
    console.warn(`fonts not embedded (${e.message}): the page will use system fonts`);
  }
}

html = html
  .replace(/<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="[^"]*assets\/[^"]+\.css"[^>]*>/, '')
  .replace(/<script type="module"[^>]*src="[^"]*assets\/[^"]+\.js"[^>]*><\/script>/, '');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
html = html
  // (a function, so `$` patterns in the code aren't read as replacement patterns)
  .replace('</head>', () => `<style>\n${fontCss}${css}</style>\n<script>\nwindow.SPINFORGE_ASSETS = Object.assign(window.SPINFORGE_ASSETS || {}, ${JSON.stringify(mapped)});\n</script>\n<script type="module">\n${safe(js)}\n</script>\n</head>`)
  .replace('<title>Spinforge Arena</title>', '<title>Spinforge Arena (offline)</title>');
const out = join(OUT, 'spinforge-arena-offline.html');
writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1048576).toFixed(1)} MB, one file, runs with no connection`);
