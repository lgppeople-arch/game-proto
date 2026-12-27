// public/*.html 게임을 가짜 브라우저(jsdom)에서 연다. storage를 넘기면 "새로고침"을 흉내 낸다.
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";

export function openPage(name, storage = {}) {
  const html = readFileSync(new URL(`../public/${name}.html`, import.meta.url), "utf8");
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (e) => {
    if (e.type === "unhandled-exception" || /Uncaught/.test(e.message)) errors.push(e.message);
  });
  const dom = new JSDOM(html, {
    url: "https://game.test/",
    runScripts: "dangerously",
    virtualConsole,
    beforeParse(win) {
      const ctx = new Proxy({}, {
        get: (t, k) => (k in t ? t[k] : () => ctx),
        set: (t, k, v) => { t[k] = v; return true; },
      });
      win.HTMLCanvasElement.prototype.getContext = () => ctx;
      win.requestAnimationFrame = () => 0; // 화면 그리기 루프는 시험에서 돌리지 않는다.
      win.fetch = () => Promise.reject(new Error("offline"));
      win.confirm = () => true;
      for (const [k, v] of Object.entries(storage)) win.localStorage.setItem(k, v);
    },
  });
  const win = dom.window;
  return {
    win,
    errors,
    run: (code) => win.eval(code),
    click: (id) => win.document.getElementById(id).click(),
    storage: () => Object.fromEntries(Object.keys(win.localStorage).map((k) => [k, win.localStorage.getItem(k)])),
    reload() {
      const saved = this.storage();
      win.close();
      return openPage(name, saved);
    },
    close: () => win.close(),
  };
}
