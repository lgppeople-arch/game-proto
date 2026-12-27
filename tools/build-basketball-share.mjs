// 단장 게임과 도트 경기를 링크 하나로 나눠 볼 수 있게 파일 하나로 묶는다.
// 실행: node tools/build-basketball-share.mjs <저장할 파일>   (먼저 build-basketball-match.mjs 를 돌린다)
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('저장할 파일 경로를 적어 주세요.');
const pub = new URL('../public/', import.meta.url);
const MIME = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };

const match = readFileSync(new URL('basketball-match.html', pub), 'utf8').replaceAll('</script', '<~/script');
if (match.includes('<!--')) throw new Error('도트 경기 파일에 HTML 주석이 있으면 안에 넣을 수 없습니다.');
const html = readFileSync(new URL('basketball.html', pub), 'utf8')
  .replace(/\.\/(?:ui|assets)\/[\w./-]+\.(?:svg|png|jpg)/g, (path) => `data:${MIME[extname(path)]};base64,${readFileSync(new URL(path, pub)).toString('base64')}`)
  .replace(/<a [^>]*href="\.\/(?:index|princess|reigns|survivors)\.html"[^>]*>[\s\S]*?<\/a>/g, '') // 다른 게임은 이 파일에 없다
  .replace('</body>', () => `<script type="text/plain" id="clutchPage">${match}</script>\n</body>`);
writeFileSync(out, html);
console.log(`${out} ${(html.length / 1e6).toFixed(2)}MB`);
