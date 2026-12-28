// 녹음된 타격음: Kenney "Impact Sounds" (CC0). 날카롭지 않도록 높은 소리를 깎아 두었다.
import bounce1 from './sounds/bounce1.mp3?inline';
import bounce2 from './sounds/bounce2.mp3?inline';
import bounce3 from './sounds/bounce3.mp3?inline';
import rim1 from './sounds/rim1.mp3?inline';
import rim2 from './sounds/rim2.mp3?inline';
import slam from './sounds/slam.mp3?inline';
import thud from './sounds/thud.mp3?inline';
import land from './sounds/land.mp3?inline';
import block from './sounds/block.mp3?inline';
import caught from './sounds/catch.mp3?inline';

const FILES = { bounce: [bounce1, bounce2, bounce3], rim: [rim1, rim2], slam: [slam], thud: [thud], land: [land], block: [block], caught: [caught] };
const bytes = (url) => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;

/** 같은 소리가 기계처럼 되풀이되지 않게, 여러 녹음을 돌려 쓰고 높낮이를 조금씩 바꾼다 */
export function createSamples(ac, out) {
  const ready = {};
  for (const [name, urls] of Object.entries(FILES)) Promise.all(urls.map((u) => ac.decodeAudioData(bytes(u)))).then((list) => { ready[name] = list; }).catch(() => {});
  let turn = 0;
  /** 아직 준비되지 않았거나 브라우저가 못 읽으면 false */
  return (name, volume) => {
    const list = ready[name]; if (!list) return false;
    const source = ac.createBufferSource(), gain = ac.createGain();
    source.buffer = list[turn++ % list.length]; source.playbackRate.value = .94 + Math.random() * .12; gain.gain.value = volume;
    source.connect(gain).connect(out); source.start(); return true;
  };
}
