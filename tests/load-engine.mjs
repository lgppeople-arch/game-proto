// index.html 안의 데이터 블록과 엔진 블록만 꺼내 Node에서 실행한다.
// (화면 코드 없이 같은 전투 로직을 그대로 테스트하기 위함)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const htmlPath = fileURLToPath(new URL("../index.html", import.meta.url));

function block(html, id) {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  if (!m) throw new Error(`index.html 에서 <script id="${id}"> 블록을 찾지 못함`);
  return m[1];
}

export function loadEngine() {
  const html = readFileSync(htmlPath, "utf8");
  const ctx = vm.createContext({ console, Math, JSON });
  vm.runInContext(block(html, "game-data"), ctx, { filename: "game-data" });
  // var 선언은 컨텍스트 전역에 붙지만, 엔진은 globalThis.GAME_DATA 를 찾는다
  ctx.globalThis = ctx;
  vm.runInContext(block(html, "engine"), ctx, { filename: "engine" });
  return { Engine: ctx.Engine, DATA: ctx.GAME_DATA };
}
