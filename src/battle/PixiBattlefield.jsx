import React, { useEffect, useRef } from "react";
import * as PIXI from "pixi.js";
import { Engine } from "../engine/engine.js";
import { GAME_DATA } from "../data/gameData.js";

const HEX = 25;
const W = Math.sqrt(3) * HEX;
const PAD = 34;

function hexToWorld(col, row) {
  return {
    x: PAD + W * (col + 0.5 + (row & 1 ? 0.5 : 0)),
    y: PAD + HEX + row * HEX * 1.5,
  };
}

function hexPolyPoints(cx, cy, r) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  return pts;
}

function worldToHex(wx, wy, cols, rows) {
  let best = null;
  let bestD = HEX * HEX * 1.05;
  const approxR = Math.max(0, Math.min(rows - 1, Math.round((wy - PAD - HEX) / (HEX * 1.5))));
  for (let r = Math.max(0, approxR - 1); r <= Math.min(rows - 1, approxR + 1); r++) {
    const approxC = Math.max(0, Math.min(cols - 1, Math.round((wx - PAD) / W - 0.5 - (r & 1 ? 0.5 : 0))));
    for (let c = Math.max(0, approxC - 1); c <= Math.min(cols - 1, approxC + 1); c++) {
      const p = hexToWorld(c, r);
      const d = (wx - p.x) ** 2 + (wy - p.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = { col: c, row: r };
      }
    }
  }
  return best;
}

const WEAPON_GLYPH = {
  sword: "⚔",
  spear: "⤢",
  axe: "🪓",
  mace: "✦",
  bow: "🏹",
  staff: "❖",
};

const PORTRAIT_KEYS = ["knight", "axe", "spear", "bow", "cleric", "mage", "bandit", "undead", "mutant", "demon"];

export default function PixiBattlefield({
  battleState,
  version,
  cursor,
  selCard,
  selCmd,
  lastEvents,
  onHoverHex,
  onClickHex,
}) {
  const hostRef = useRef(null);
  const pixiRef = useRef(null);
  const propsRef = useRef({ battleState, cursor, selCard, selCmd, onHoverHex, onClickHex });
  propsRef.current = { battleState, cursor, selCard, selCmd, onHoverHex, onClickHex };

  // 1) Initialize PixiJS v8 GPU Application once
  useEffect(() => {
    let destroyed = false;
    const host = hostRef.current;
    if (!host) return;

    const app = new PIXI.Application();
    const state = {
      app,
      world: new PIXI.Container(),
      tileLayer: new PIXI.Container(),
      hlLayer: new PIXI.Graphics(),
      unitLayer: new PIXI.Container(),
      vfxLayer: new PIXI.Container(),
      unitNodes: new Map(),
      portraits: new Map(),
      vfxItems: [],
      mapKey: "",
      cam: { x: 0, y: 0, scale: 1, userMoved: false },
      drag: null,
      ready: false,
    };

    app
      .init({
        resizeTo: host,
        antialias: true,
        backgroundAlpha: 0,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      })
      .then(() => {
        if (destroyed) {
          app.destroy(true);
          return;
        }
        host.innerHTML = "";
        host.appendChild(app.canvas);
        app.canvas.style.display = "block";
        app.canvas.style.width = "100%";
        app.canvas.style.height = "100%";

        state.world.addChild(state.tileLayer, state.hlLayer, state.unitLayer, state.vfxLayer);
        app.stage.addChild(state.world);
        state.ready = true;
        pixiRef.current = state;

        // Preload dark-fantasy portraits in background (graceful fallback if any missing)
        Promise.allSettled(
          PORTRAIT_KEYS.map((pk) =>
            PIXI.Assets.load(`./portraits/${pk}.jpg`).then((tex) => {
              if (!destroyed && tex) state.portraits.set(pk, tex);
            })
          )
        ).then(() => {
          if (!destroyed && state.ready) drawAll(state);
        });

        // 60fps animation ticker: smooth unit lerping + VFX shockwaves + floating text
        app.ticker.add((ticker) => {
          const dt = ticker.deltaMS / 1000;
          // Smooth unit movement & active pulse
          const tNow = performance.now() / 1000;
          const activeId = propsRef.current.battleState?.activeId;
          state.unitNodes.forEach((node, uid) => {
            node.container.x += (node.tx - node.container.x) * Math.min(1, dt * 14);
            node.container.y += (node.ty - node.container.y) * Math.min(1, dt * 14);
            if (node.halo) {
              node.halo.visible = uid === activeId;
              if (node.halo.visible) {
                const s = 1 + Math.sin(tNow * 5) * 0.08;
                node.halo.scale.set(s);
                node.halo.alpha = 0.65 + Math.sin(tNow * 5) * 0.25;
              }
            }
            if (node.eliteRing) {
              node.eliteRing.alpha = 0.55 + Math.sin(tNow * 3.8) * 0.3;
            }
          });

          // Animate VFX items
          for (let i = state.vfxItems.length - 1; i >= 0; i--) {
            const v = state.vfxItems[i];
            v.age += dt;
            const p = v.age / v.life;
            if (p >= 1) {
              v.obj.destroy();
              state.vfxItems.splice(i, 1);
            } else {
              v.update(p);
            }
          }
        });

        // Camera fit helper
        state.fitCamera = () => {
          const S = propsRef.current.battleState;
          if (!S) return;
          const last = hexToWorld(S.map.cols - 1, 1);
          const mapW = last.x + W * 0.6 + PAD;
          const mapH = PAD * 2 + HEX * 2 + (S.map.rows - 1) * HEX * 1.5;
          const sw = host.clientWidth || 900;
          const sh = host.clientHeight || 520;
          const scale = Math.min(sw / mapW, sh / mapH) * 0.98;
          state.cam.scale = scale;
          state.cam.x = (sw - mapW * scale) / 2;
          state.cam.y = (sh - mapH * scale) / 2;
          state.world.scale.set(scale);
          state.world.position.set(state.cam.x, state.cam.y);
        };

        // Pointer interaction (hover / click / right-drag pan / wheel zoom)
        const canvas = app.canvas;
        const getHexFromEvent = (ev) => {
          const S = propsRef.current.battleState;
          if (!S) return null;
          const rect = canvas.getBoundingClientRect();
          const wx = (ev.clientX - rect.left - state.cam.x) / state.cam.scale;
          const wy = (ev.clientY - rect.top - state.cam.y) / state.cam.scale;
          return worldToHex(wx, wy, S.map.cols, S.map.rows);
        };

        const onPointerDown = (ev) => {
          if (ev.button === 2 || ev.shiftKey) {
            state.drag = { sx: ev.clientX, sy: ev.clientY, cx: state.cam.x, cy: state.cam.y, moved: false };
            return;
          }
          state.drag = { sx: ev.clientX, sy: ev.clientY, cx: state.cam.x, cy: state.cam.y, moved: false, left: true };
        };
        const onPointerMove = (ev) => {
          if (state.drag) {
            const dx = ev.clientX - state.drag.sx;
            const dy = ev.clientY - state.drag.sy;
            if (!state.drag.left || Math.hypot(dx, dy) > 8) {
              state.drag.moved = true;
              state.cam.userMoved = true;
              state.cam.x = state.drag.cx + dx;
              state.cam.y = state.drag.cy + dy;
              state.world.position.set(state.cam.x, state.cam.y);
              return;
            }
          }
          const h = getHexFromEvent(ev);
          if (h && propsRef.current.onHoverHex) propsRef.current.onHoverHex(h);
        };
        const onPointerUp = (ev) => {
          const wasDrag = state.drag && state.drag.moved;
          state.drag = null;
          if (wasDrag || ev.button === 2) return;
          const h = getHexFromEvent(ev);
          if (h && propsRef.current.onClickHex) propsRef.current.onClickHex(h);
        };
        const onWheel = (ev) => {
          ev.preventDefault();
          const rect = canvas.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          const factor = ev.deltaY > 0 ? 0.91 : 1.1;
          const nextScale = Math.max(0.55, Math.min(2.2, state.cam.scale * factor));
          const ratio = nextScale / state.cam.scale;
          state.cam.x = mx - (mx - state.cam.x) * ratio;
          state.cam.y = my - (my - state.cam.y) * ratio;
          state.cam.scale = nextScale;
          state.cam.userMoved = true;
          state.world.scale.set(nextScale);
          state.world.position.set(state.cam.x, state.cam.y);
        };
        const onCtx = (ev) => ev.preventDefault();
        const onDblClick = () => {
          state.cam.userMoved = false;
          state.fitCamera();
        };
        const onResize = () => {
          if (!state.cam.userMoved) state.fitCamera();
        };

        canvas.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        canvas.addEventListener("wheel", onWheel, { passive: false });
        canvas.addEventListener("contextmenu", onCtx);
        canvas.addEventListener("dblclick", onDblClick);
        window.addEventListener("resize", onResize);

        state.cleanupListeners = () => {
          canvas.removeEventListener("pointerdown", onPointerDown);
          window.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("pointerup", onPointerUp);
          canvas.removeEventListener("wheel", onWheel);
          canvas.removeEventListener("contextmenu", onCtx);
          canvas.removeEventListener("dblclick", onDblClick);
          window.removeEventListener("resize", onResize);
        };

        // Initial draw if battleState already present
        drawAll(state);
      });

    return () => {
      destroyed = true;
      if (state.cleanupListeners) state.cleanupListeners();
      if (pixiRef.current === state) pixiRef.current = null;
      if (state.ready) app.destroy(true);
    };
  }, []);

  // 2) Draw / Sync tiles, highlights, units whenever state or selection changes
  function drawAll(st) {
    const { battleState: S, cursor: cur, selCard: sc, selCmd: cmdKey } = propsRef.current;
    if (!st || !st.ready || !S) return;

    // Rebuild static terrain tiles only when seed/map changes
    const mKey = `${S.seed}_${S.map.cols}_${S.map.rows}_${S.stageName || ""}`;
    if (st.mapKey !== mKey) {
      st.mapKey = mKey;
      st.tileLayer.removeChildren().forEach((c) => c.destroy());
      st.unitLayer.removeChildren().forEach((c) => c.destroy());
      st.unitNodes.clear();

      const gTiles = new PIXI.Graphics();
      const gDeco = new PIXI.Graphics();
      for (let r = 0; r < S.map.rows; r++) {
        for (let c = 0; c < S.map.cols; c++) {
          const p = hexToWorld(c, r);
          const t = Engine.terrainAt(S, c, r);
          const fill = t === "forest" ? 0x17291f : t === "hill" ? 0x332922 : 0x201c24;
          const pts = hexPolyPoints(p.x, p.y, HEX - 0.8);
          gTiles.poly(pts).fill({ color: fill }).stroke({ color: 0x09070c, width: 1.4 });

          if (t === "forest") {
            [
              [-7, 4, 1],
              [6, -3, 0.9],
              [1, 8, 0.82],
            ].forEach(([ox, oy, scF]) => {
              const tx = p.x + ox;
              const ty = p.y + oy;
              gDeco
                .poly([tx, ty - 10 * scF, tx + 6 * scF, ty + 2 * scF, tx - 6 * scF, ty + 2 * scF])
                .fill({ color: 0x284a36 })
                .stroke({ color: 0x0b140f, width: 1 });
              gDeco
                .poly([tx, ty - 13 * scF, tx + 4.5 * scF, ty - 4 * scF, tx - 4.5 * scF, ty - 4 * scF])
                .fill({ color: 0x3a6b4d });
            });
          } else if (t === "hill") {
            gDeco
              .moveTo(p.x - 12, p.y + 6)
              .quadraticCurveTo(p.x, p.y - 10, p.x + 12, p.y + 6)
              .stroke({ color: 0x856d54, width: 1.6 });
            gDeco
              .moveTo(p.x - 7, p.y + 1)
              .quadraticCurveTo(p.x, p.y - 7, p.x + 7, p.y + 1)
              .stroke({ color: 0xa88c6c, width: 1.2 });
          }
        }
      }
      st.tileLayer.addChild(gTiles, gDeco);
      st.cam.userMoved = false;
      st.fitCamera();
    }

    // Highlights (move, ZoC, attack targets, AoE blast, Command Skill allies, path, cursor)
    const hl = st.hlLayer;
    hl.clear();
    const activeU = Engine.active(S);
    const humanU = activeU && !S.over && !Engine.isAIControlled(S, activeU) ? activeU : null;
    if (humanU) {
      if (cmdKey && GAME_DATA.commandSkills[cmdKey]) {
        const cmd = GAME_DATA.commandSkills[cmdKey];
        S.units.forEach((f) => {
          if (f.side === "ally" && Engine.onField(f) && f.id !== humanU.id && Engine.hexDist(humanU, f) <= cmd.range) {
            const fp = hexToWorld(f.col, f.row);
            hl.poly(hexPolyPoints(fp.x, fp.y, HEX - 2)).fill({ color: 0x58d4eb, alpha: 0.25 }).stroke({ color: 0x9bf4ff, width: 2.2 });
          }
        });
      } else {
        const reach = Engine.reachable(S, humanU);
        Object.keys(reach).forEach((k) => {
          const n = reach[k];
          const p = hexToWorld(n.col, n.row);
          const zoc = Engine.inZoC(S, humanU, n.col, n.row);
          hl.poly(hexPolyPoints(p.x, p.y, HEX - 2.5))
            .fill({ color: 0xebb959, alpha: zoc ? 0.08 : 0.14 })
            .stroke({ color: 0xebb959, alpha: zoc ? 0.35 : 0.5, width: 1.2 });
        });
        Engine.targetsInRange(S, humanU, sc).forEach((t) => {
          const p = hexToWorld(t.col, t.row);
          hl.poly(hexPolyPoints(p.x, p.y, HEX - 2.2)).fill({ color: 0xd9433b, alpha: 0.24 }).stroke({ color: 0xff5e54, width: 2.2 });
        });
        const cardDef = sc ? Engine.cardDef(sc) : null;
        if (cardDef && cardDef.aoe && cur) {
          const ct = Engine.unitAt(S, cur.col, cur.row);
          if (ct && ct.side !== humanU.side && Engine.canAttack(S, humanU, ct, null, null, sc)) {
            Engine.aoeHexes(S, humanU, ct, sc).forEach((ah) => {
              const ap = hexToWorld(ah.col, ah.row);
              hl.poly(hexPolyPoints(ap.x, ap.y, HEX - 1.8)).fill({ color: 0xff6e24, alpha: 0.4 }).stroke({ color: 0xffa64d, width: 2.6 });
            });
          }
        }
        if (cur && reach[Engine.key(cur.col, cur.row)]) {
          const path = Engine.pathTo(reach, humanU, cur.col, cur.row);
          if (path.length > 1) {
            const p0 = hexToWorld(path[0].col, path[0].row);
            hl.moveTo(p0.x, p0.y);
            for (let i = 1; i < path.length; i++) {
              const pi = hexToWorld(path[i].col, path[i].row);
              hl.lineTo(pi.x, pi.y);
            }
            hl.stroke({ color: 0xf7d683, width: 2.8, alpha: 0.9 });
          }
        }
      }
    }
    if (cur) {
      const cp = hexToWorld(cur.col, cur.row);
      hl.poly(hexPolyPoints(cp.x, cp.y, HEX - 1.5)).stroke({ color: 0xf7d683, width: 2.8 });
    }

    // Units
    S.units.forEach((u) => {
      let node = st.unitNodes.get(u.id);
      const p = hexToWorld(u.col, u.row);
      if (!node) {
        const container = new PIXI.Container();
        container.position.set(p.x, p.y);

        const halo = new PIXI.Graphics();
        halo.circle(0, 0, 21.5).stroke({ color: 0xf7d683, width: 2.2 });
        halo.visible = false;

        const isAlly = u.side === "ally";
        const isElite = !isAlly && u.eliteAffixes && u.eliteAffixes.length > 0;
        let eliteRing = null;
        if (isElite) {
          eliteRing = new PIXI.Graphics();
          eliteRing.circle(0, 0, 20.5).stroke({ color: u.leader ? 0xf5b841 : 0xb370f2, width: 2.6 });
          container.addChild(eliteRing);
        }

        const body = new PIXI.Graphics();
        const outerColor = u.tier === "hero" ? 0xf7d683 : u.tier === "companion" ? 0xa888ff : isElite ? 0xc882ff : isAlly ? 0xcab998 : 0xe34c44;
        body.circle(0, 0, 17.5).fill({ color: isAlly ? 0x2c2319 : 0x3b1014 });

        const portraitWrap = new PIXI.Container();
        const pMask = new PIXI.Graphics().circle(0, 0, 15.8).fill({ color: 0xffffff });
        portraitWrap.addChild(pMask);
        portraitWrap.mask = pMask;

        const frame = new PIXI.Graphics();
        frame.circle(0, 0, 17.5).stroke({ color: outerColor, width: u.tier === "hero" || u.leader || isElite ? 2.8 : 2 });
        frame.circle(0, 0, 15.4).stroke({ color: 0x000000, alpha: 0.55, width: 1.2 });

        const glyph = new PIXI.Text({
          text: WEAPON_GLYPH[u.weapon] || "⚔",
          style: { fontSize: 14, fill: isAlly ? 0xfff2d4 : 0xffc4be, fontWeight: "700" },
        });
        glyph.anchor.set(0.5);

        const crown = new PIXI.Text({
          text: u.leader || u.tier === "hero" ? "♛" : u.tier === "companion" ? "★" : isElite ? "◆" : "",
          style: { fontSize: 11, fill: u.tier === "companion" ? 0xd5c4ff : isElite && !u.leader ? 0xd79cff : 0xffdf78, fontWeight: "800", stroke: { color: 0x000000, width: 3 } },
        });
        crown.anchor.set(0.5);
        crown.y = -21;

        const intentTxt = new PIXI.Text({
          text: "",
          style: { fontSize: 11, fill: 0xffffff, fontWeight: "800", stroke: { color: 0x000000, width: 3.2 } },
        });
        intentTxt.anchor.set(0.5);
        intentTxt.position.set(16, -15);

        const bars = new PIXI.Graphics();
        const tag = new PIXI.Text({
          text: "",
          style: { fontSize: 9, fill: 0xffd278, fontWeight: "800", stroke: { color: 0x000000, width: 3 } },
        });
        tag.anchor.set(0.5);
        tag.y = -29;

        container.addChild(halo, body, portraitWrap, glyph, frame, crown, intentTxt, bars, tag);
        st.unitLayer.addChild(container);
        node = { container, halo, eliteRing, portraitWrap, portraitSprite: null, glyph, intentTxt, bars, tag, tx: p.x, ty: p.y };
        st.unitNodes.set(u.id, node);
      }

      // Attach dark-fantasy portrait sprite once texture is loaded
      if (!node.portraitSprite) {
        const pk = Engine.getPortraitKey(u);
        const tex = st.portraits.get(pk);
        if (tex) {
          const sp = new PIXI.Sprite(tex);
          sp.anchor.set(0.5);
          sp.width = 33;
          sp.height = 33;
          node.portraitWrap.addChild(sp);
          node.portraitSprite = sp;
          node.glyph.visible = false;
        }
      }

      node.tx = p.x;
      node.ty = p.y;
      node.container.visible = Engine.onField(u);
      node.container.alpha = u.status === "fleeing" ? 0.72 : 1;
      const intent = u.side === "enemy" ? Engine.unitIntent(S, u) : null;
      node.intentTxt.text = intent ? intent.icon : "";

      // Update HP / Armor / Morale bars
      const bw = 28;
      const hpR = Math.max(0, Math.min(1, u.hp / u.maxHp));
      const arMax = u.maxArmor.head + u.maxArmor.body;
      const arCur = u.armor.head + u.armor.body;
      const b = node.bars;
      b.clear();
      b.roundRect(-bw / 2, 18.5, bw, 3.8, 1.5).fill({ color: 0x070508 });
      if (hpR > 0) b.roundRect(-bw / 2, 18.5, bw * hpR, 3.8, 1.5).fill({ color: u.side === "ally" ? 0x6fd188 : 0xe03c35 });
      if (arMax > 0) {
        b.roundRect(-bw / 2, 23, bw, 2.5, 1).fill({ color: 0x070508 });
        if (arCur > 0) b.roundRect(-bw / 2, 23, bw * Math.min(1, arCur / arMax), 2.5, 1).fill({ color: 0xa4bdd4 });
      }
      node.tag.text = u.status === "fleeing" ? "도주" : u.status === "frenzy" ? "광란" : u.defending ? "방어" : "";
    });
  }

  useEffect(() => {
    drawAll(pixiRef.current);
  }, [battleState, version, cursor, selCard, selCmd]);

  // 3) Spawn 60fps GPU VFX for new battle events
  useEffect(() => {
    const st = pixiRef.current;
    const S = battleState;
    if (!st || !st.ready || !S || !lastEvents || !lastEvents.length) return;

    const addFloat = (u, text, color, dy = 0, big = false) => {
      if (!u) return;
      const p = hexToWorld(u.col, u.row);
      const txt = new PIXI.Text({
        text,
        style: {
          fontSize: big ? 19 : 13.5,
          fill: color,
          fontWeight: "900",
          stroke: { color: 0x000000, width: 4 },
        },
      });
      txt.anchor.set(0.5);
      txt.position.set(p.x, p.y - 24 + dy);
      st.vfxLayer.addChild(txt);
      const y0 = txt.y;
      st.vfxItems.push({
        obj: txt,
        age: 0,
        life: 1.05,
        update: (t) => {
          txt.y = y0 - t * 30;
          txt.alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        },
      });
    };

    const addRing = (u, color = 0xff9c42) => {
      if (!u) return;
      const p = hexToWorld(u.col, u.row);
      const g = new PIXI.Graphics();
      g.circle(0, 0, 22).fill({ color, alpha: 0.24 }).stroke({ color, width: 3.2 });
      g.position.set(p.x, p.y);
      st.vfxLayer.addChild(g);
      st.vfxItems.push({
        obj: g,
        age: 0,
        life: 0.52,
        update: (t) => {
          g.scale.set(0.3 + t * 2.2);
          g.alpha = 1 - t;
        },
      });
    };

    const addBeam = (a, d, color) => {
      if (!a || !d) return;
      const p1 = hexToWorld(a.col, a.row);
      const p2 = hexToWorld(d.col, d.row);
      const g = new PIXI.Graphics();
      g.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y).stroke({ color, width: 3 });
      st.vfxLayer.addChild(g);
      st.vfxItems.push({
        obj: g,
        age: 0,
        life: 0.38,
        update: (t) => {
          g.alpha = 1 - t;
        },
      });
    };

    let didAoe = false;
    lastEvents.forEach((ev) => {
      if (ev.t === "attack") {
        const a = Engine.unitById(S, ev.a);
        const d = Engine.unitById(S, ev.d);
        const col = ev.aoe ? 0xff9c42 : ev.outcome === "crit" ? 0xffe07d : ev.outcome === "miss" ? 0x888888 : 0xe34c44;
        addBeam(a, d, col);
        if (ev.aoe && !didAoe) {
          addRing(d, 0xff8c38);
          didAoe = true;
        }
        const lbl = { crit: `치명! -${ev.hpDmg}`, hit: `-${ev.hpDmg}`, graze: `스침 -${ev.hpDmg}`, miss: "빗나감", fumble: "대실패" }[ev.outcome];
        addFloat(ev.outcome === "fumble" ? a : d, lbl, col, 0, ev.outcome === "crit");
        if (ev.armorDmg > 0) addFloat(d, `갑옷 -${ev.armorDmg}`, 0xa9c6e0, -16, false);
      } else if (ev.t === "heal") {
        addFloat(Engine.unitById(S, ev.u), `+${ev.heal}`, ev.affix === "vampiric" ? 0xff7096 : 0x76e393, -12, false);
      } else if (ev.t === "affixDmg") {
        addFloat(Engine.unitById(S, ev.u), `${ev.affix === "fireEnchanted" ? "🔥" : "🌵"}-${ev.dmg}`, 0xff9c42, -16, false);
      } else if (ev.t === "command") {
        addRing(Engine.unitById(S, ev.target || ev.u), 0x7be8ff);
      } else if (ev.t === "armorBreak") {
        addFloat(Engine.unitById(S, ev.u), "갑옷 파괴!", 0xa9c6e0, -28, true);
      }
    });
  }, [lastEvents, battleState]);

  return <div ref={hostRef} className="pixi-host" />;
}
