// src/basketball-match/ 를 파일 하나(public/basketball-match.html)로 묶는다.
// 실행: node tools/build-basketball-match.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const dir = fileURLToPath(new URL('../src/basketball-match/', import.meta.url));
const out = fileURLToPath(new URL('../public/basketball-match.html', import.meta.url));
const SCRIPT = '<script type="module" src="ui.js"></script>';
const EMBLEM = 'src="emblem.jpg"';

const result = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  build: {
    write: false,
    target: 'es2022',
    rollupOptions: { input: `${dir}ui.js`, output: { format: 'es', codeSplitting: false } },
  },
});
const { output } = Array.isArray(result) ? result[0] : result;
const code = output.find((file) => file.type === 'chunk').code.replaceAll('</script', '<\\/script');
const emblem = readFileSync(`${dir}emblem.jpg`).toString('base64');

const page = readFileSync(`${dir}index.html`, 'utf8');
if (!page.includes(SCRIPT) || !page.includes(EMBLEM)) throw new Error('index.html에서 바꿀 자리를 찾지 못했습니다.');
const html = page
  .replace(SCRIPT, () => `<script type="module">/* PixelCore (MIT, github.com/xikhar/pixelcore) · pixelfx (MIT, github.com/patch-gg/pixelfx, (c) 2026 Patch, Hugo Duprez, rehan-remade) · Kenney Impact Sounds (CC0) */\n${code}</script>`)
  .replace(EMBLEM, () => `src="data:image/jpeg;base64,${emblem}"`);
writeFileSync(out, html);
console.log(`${out} ${(html.length / 1e6).toFixed(2)}MB`);
