import React, { useEffect, useRef } from "react";
import * as PIXI from "pixi.js";
import { WORLD_W, WORLD_H } from "../sim/worldGen.js";

function hexToNum(hex) {
  if (!hex) return 0x888888;
  return parseInt(hex.replace("#", ""), 16);
}

function heatColor(ratio, lowHex, highHex) {
  const t = Math.max(0, Math.min(1, ratio));
  const r1 = (lowHex >> 16) & 255, g1 = (lowHex >> 8) & 255, b1 = lowHex & 255;
  const r2 = (highHex >> 16) & 255, g2 = (highHex >> 8) & 255, b2 = highHex & 255;
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return (r << 16) | (g << 8) | b;
}

const DUCHY_PALETTE = [
  0xe6b85c, 0x6ad494, 0x8cc4ff, 0xd98245, 0xc8a0f0, 0xe05868,
  0x5ec9b8, 0xd4c25c, 0xa884f5, 0xe6885c, 0x76b8e6, 0x92d46a
];

export default function PixiContinent({
  world,
  tickVersion,
  mapMode, // faction | duchy | economy | levies | crusade
  selectedCountyId,
  playerCountyId,
  cameraCmd, // { id, x, y, scale }
  onSelectCounty,
  onCameraChange,
}) {
  const hostRef = useRef(null);
  const stateRef = useRef(null);
  const propsRef = useRef({ world, mapMode, selectedCountyId, playerCountyId, onSelectCounty, onCameraChange });
  propsRef.current = { world, mapMode, selectedCountyId, playerCountyId, onSelectCounty, onCameraChange };

  // 1) Initialize PixiJS v8 GPU WebGL Application once
  useEffect(() => {
    let destroyed = false;
    const host = hostRef.current;
    if (!host) return;

    const app = new PIXI.Application();
    const st = {
      app,
      worldLayer: new PIXI.Container(),
      bgSprite: null,
      territoryGfx: new PIXI.Graphics(),
      roadGfx: new PIXI.Graphics(),
      countyGfx: new PIXI.Graphics(),
      baronyGfx: new PIXI.Graphics(),
      armyGfx: new PIXI.Graphics(),
      labelLayer: new PIXI.Container(),
      factionLabels: [],
      duchyLabels: [],
      countyLabels: [],
      cam: { x: 0, y: 0, scale: 0.14 },
      drag: null,
      ready: false,
      builtWorldSeed: null,
    };

    app
      .init({
        resizeTo: host,
        antialias: true,
        backgroundColor: 0x0b090e,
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

        st.worldLayer.addChild(
          st.territoryGfx,
          st.roadGfx,
          st.baronyGfx,
          st.countyGfx,
          st.armyGfx,
          st.labelLayer
        );
        app.stage.addChild(st.worldLayer);
        st.ready = true;
        stateRef.current = st;

        // Load dark-fantasy parchment backdrop into GPU texture
        PIXI.Assets.load("./ui/worldmap-bg.jpg")
          .then((tex) => {
            if (destroyed || !st.ready || !tex) return;
            const sp = new PIXI.Sprite(tex);
            sp.width = WORLD_W;
            sp.height = WORLD_H;
            sp.alpha = 0.36;
            st.worldLayer.addChildAt(sp, 0);
            st.bgSprite = sp;
          })
          .catch(() => {});

        const applyCamera = () => {
          const sw = host.clientWidth || 1000;
          const sh = host.clientHeight || 620;
          const minScale = Math.max(sw / WORLD_W, sh / WORLD_H) * 0.92;
          st.cam.scale = Math.max(minScale, Math.min(1.25, st.cam.scale));
          const maxX = 120;
          const minX = sw - WORLD_W * st.cam.scale - 120;
          const maxY = 120;
          const minY = sh - WORLD_H * st.cam.scale - 120;
          st.cam.x = Math.max(minX, Math.min(maxX, st.cam.x));
          st.cam.y = Math.max(minY, Math.min(maxY, st.cam.y));
          st.worldLayer.scale.set(st.cam.scale);
          st.worldLayer.position.set(st.cam.x, st.cam.y);
          updateSemanticZoom(st);
          if (propsRef.current.onCameraChange) {
            propsRef.current.onCameraChange({
              vx: -st.cam.x / st.cam.scale,
              vy: -st.cam.y / st.cam.scale,
              vw: sw / st.cam.scale,
              vh: sh / st.cam.scale,
              scale: st.cam.scale,
            });
          }
        };
        st.applyCamera = applyCamera;

        st.centerOn = (wx, wy, scale) => {
          const sw = host.clientWidth || 1000;
          const sh = host.clientHeight || 620;
          if (scale != null) st.cam.scale = scale;
          st.cam.x = sw / 2 - wx * st.cam.scale;
          st.cam.y = sh / 2 - wy * st.cam.scale;
          applyCamera();
        };

        // Initial camera centered on player's starting county
        const initW = propsRef.current.world;
        const pC = initW && initW.counties[propsRef.current.playerCountyId];
        if (pC) st.centerOn(pC.x, pC.y, 0.24);
        else st.centerOn(WORLD_W / 2, WORLD_H / 2, 0.12);

        const canvas = app.canvas;
        const onDown = (ev) => {
          st.drag = { sx: ev.clientX, sy: ev.clientY, cx: st.cam.x, cy: st.cam.y, moved: false };
        };
        const onMove = (ev) => {
          if (!st.drag) return;
          const dx = ev.clientX - st.drag.sx;
          const dy = ev.clientY - st.drag.sy;
          if (Math.hypot(dx, dy) > 5) st.drag.moved = true;
          st.cam.x = st.drag.cx + dx;
          st.cam.y = st.drag.cy + dy;
          applyCamera();
        };
        const onUp = (ev) => {
          const wasMoved = st.drag && st.drag.moved;
          st.drag = null;
          if (wasMoved || ev.button === 2) return;
          const W = propsRef.current.world;
          if (!W) return;
          const rect = canvas.getBoundingClientRect();
          const wx = (ev.clientX - rect.left - st.cam.x) / st.cam.scale;
          const wy = (ev.clientY - rect.top - st.cam.y) / st.cam.scale;
          // Hit-test nearest county within generous click radius
          let best = null;
          let bestD = (110 / Math.max(0.15, st.cam.scale)) ** 2;
          const counties = Object.values(W.counties);
          for (let i = 0; i < counties.length; i++) {
            const c = counties[i];
            const d = (wx - c.x) ** 2 + (wy - c.y) ** 2;
            if (d < bestD) {
              bestD = d;
              best = c;
            }
          }
          if (best && propsRef.current.onSelectCounty) {
            propsRef.current.onSelectCounty(best.id);
          }
        };
        const onWheel = (ev) => {
          ev.preventDefault();
          const rect = canvas.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          const factor = ev.deltaY > 0 ? 0.86 : 1.16;
          const prevScale = st.cam.scale;
          const nextScale = Math.max(0.08, Math.min(1.25, prevScale * factor));
          const ratio = nextScale / prevScale;
          st.cam.x = mx - (mx - st.cam.x) * ratio;
          st.cam.y = my - (my - st.cam.y) * ratio;
          st.cam.scale = nextScale;
          applyCamera();
        };
        const onCtx = (ev) => ev.preventDefault();
        const onResize = () => applyCamera();

        canvas.addEventListener("pointerdown", onDown);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        canvas.addEventListener("wheel", onWheel, { passive: false });
        canvas.addEventListener("contextmenu", onCtx);
        window.addEventListener("resize", onResize);

        st.cleanup = () => {
          canvas.removeEventListener("pointerdown", onDown);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          canvas.removeEventListener("wheel", onWheel);
          canvas.removeEventListener("contextmenu", onCtx);
          window.removeEventListener("resize", onResize);
        };

        redrawWorld(st);
      });

    return () => {
      destroyed = true;
      if (st.cleanup) st.cleanup();
      if (stateRef.current === st) stateRef.current = null;
      if (st.ready) app.destroy(true);
    };
  }, []);

  function updateSemanticZoom(st) {
    const sc = st.cam.scale;
    // 4-Tier Semantic Zoom:
    // Tier 1 (<0.16): Faction labels only
    // Tier 2 (0.16..0.34): Duchy labels
    // Tier 3 (0.34..0.58): County labels
    // Tier 4 (>=0.58): Baronies visible!
    const showFactions = sc < 0.24;
    const showDuchies = sc >= 0.16 && sc < 0.42;
    const showCounties = sc >= 0.36;
    const showBaronies = sc >= 0.45;

    st.factionLabels.forEach((t) => { t.visible = showFactions; });
    st.duchyLabels.forEach((t) => { t.visible = showDuchies; });
    st.countyLabels.forEach((t) => { t.visible = showCounties; });
    st.baronyGfx.visible = showBaronies;
  }

  function rebuildLabels(st, W) {
    st.labelLayer.removeChildren().forEach((c) => c.destroy());
    st.factionLabels = [];
    st.duchyLabels = [];
    st.countyLabels = [];

    Object.values(W.factions).forEach((f) => {
      const txt = new PIXI.Text({
        text: f.name,
        style: {
          fontSize: 112,
          fill: f.color,
          fontWeight: "900",
          fontFamily: "Nanum Myeongjo, Georgia, serif",
          stroke: { color: 0x050408, width: 16 },
        },
      });
      txt.anchor.set(0.5);
      txt.position.set(f.x, f.y);
      st.labelLayer.addChild(txt);
      st.factionLabels.push(txt);
    });

    Object.values(W.duchies).forEach((d) => {
      const f = W.factions[d.factionId];
      const txt = new PIXI.Text({
        text: d.name,
        style: {
          fontSize: 52,
          fill: f ? f.color : "#e8dfd2",
          fontWeight: "800",
          stroke: { color: 0x050408, width: 8 },
        },
      });
      txt.anchor.set(0.5);
      txt.position.set(d.x, d.y - 36);
      st.labelLayer.addChild(txt);
      st.duchyLabels.push(txt);
    });

    Object.values(W.counties).forEach((c) => {
      const txt = new PIXI.Text({
        text: c.name,
        style: {
          fontSize: 22,
          fill: 0xf2e8d8,
          fontWeight: "700",
          stroke: { color: 0x050408, width: 5 },
        },
      });
      txt.anchor.set(0.5);
      txt.position.set(c.x, c.y + 32);
      st.labelLayer.addChild(txt);
      st.countyLabels.push(txt);
    });
  }

  function redrawWorld(st) {
    const { world: W, mapMode: mode, selectedCountyId: selId, playerCountyId: pId } = propsRef.current;
    if (!st || !st.ready || !W) return;

    const worldKey = `${W.seed}_${W.bookmarkId}`;
    if (st.builtWorldSeed !== worldKey) {
      st.builtWorldSeed = worldKey;
      rebuildLabels(st, W);
    }

    // 1) Territory blobs (300 Counties) colored by active Map Mode
    const tg = st.territoryGfx;
    tg.clear();
    const counties = Object.values(W.counties);
    const crusadeDuchyId = W.crusade?.phase !== "dormant" ? W.crusade.targetDuchyId : null;

    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      const f = W.factions[c.factionId];
      let col = hexToNum(f?.color);
      let alpha = 0.24;

      if (mode === "duchy") {
        const dNum = parseInt(c.duchyId.replace("d_", ""), 10) || 0;
        col = DUCHY_PALETTE[dNum % DUCHY_PALETTE.length];
        alpha = 0.28;
      } else if (mode === "economy") {
        col = heatColor((c.monthlyTax - 4) / 36, 0x2a2433, 0xf7d663);
        alpha = 0.38;
      } else if (mode === "levies") {
        col = heatColor((c.maxLevies - 140) / 520, 0x1d2638, 0xe85d5d);
        alpha = 0.38;
      } else if (mode === "crusade") {
        if (crusadeDuchyId && c.duchyId === crusadeDuchyId) {
          col = 0xffdf6b;
          alpha = 0.48;
        } else if (f?.group === "demon") {
          col = 0xe03244;
          alpha = 0.42;
        } else if (W.crusade?.pledgedFactionIds?.includes(c.factionId)) {
          col = 0x5cc4ff;
          alpha = 0.3;
        } else {
          col = 0x2a2530;
          alpha = 0.16;
        }
      }

      tg.circle(c.x, c.y, 175).fill({ color: col, alpha });
    }

    // 2) Roads (single GPU batch)
    const rg = st.roadGfx;
    rg.clear();
    for (let i = 0; i < W.roads.length; i++) {
      const [aId, bId] = W.roads[i];
      const a = W.counties[aId];
      const b = W.counties[bId];
      if (!a || !b) continue;
      const isPlayerAdj = aId === pId || bId === pId;
      rg.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({
        color: isPlayerAdj ? 0x8ff5a8 : 0xdcc7a4,
        alpha: isPlayerAdj ? 0.72 : 0.16,
        width: isPlayerAdj ? 6 : 2.5,
      });
    }

    // 3) Baronies (900 Sub-Holdings — visible on Tier 4 Zoom)
    const bg = st.baronyGfx;
    bg.clear();
    const baronies = Object.values(W.baronies);
    for (let i = 0; i < baronies.length; i++) {
      const b = baronies[i];
      const c = W.counties[b.countyId];
      const bCol = b.type === "castle" ? 0xe6b85c : b.type === "city" ? 0x76e39c : b.type === "mine" ? 0xd99252 : b.type === "temple" ? 0x8cc4ff : b.type === "market" ? 0xc8a0f0 : 0xa09488;
      if (c) bg.moveTo(c.x, c.y).lineTo(b.x, b.y).stroke({ color: 0xffffff, alpha: 0.18, width: 1.5 });
      bg.circle(b.x, b.y, 10).fill({ color: 0x141018 }).stroke({ color: bCol, width: 2.5 });
    }

    // 4) Counties (300 Settlements)
    const cg = st.countyGfx;
    cg.clear();
    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      const f = W.factions[c.factionId];
      const isCap = f && f.capitalCountyId === c.id;
      const isSel = c.id === selId;
      const isPlayer = c.id === pId;
      const r = isCap ? 26 : 16;
      const strokeCol = isPlayer ? 0xffe89e : isSel ? 0x8ff5a8 : hexToNum(f?.color);

      if (isSel || isPlayer) {
        cg.circle(c.x, c.y, r + 14).stroke({ color: isPlayer ? 0xffe89e : 0x8ff5a8, width: 5, alpha: 0.9 });
      }
      if (c.besiegedByArmyId) {
        cg.circle(c.x, c.y, r + 10).stroke({ color: 0xff4242, width: 5, alpha: 0.9 });
      }
      cg.circle(c.x, c.y, r).fill({ color: isCap ? 0x2b1e14 : 0x16121b }).stroke({ color: strokeCol, width: isCap ? 4.5 : 3 });
    }

    // 5) 80 Roaming AI Armies (Faction Hosts + 40 Rival Hero Mercenary Companies)
    const ag = st.armyGfx;
    ag.clear();
    for (let i = 0; i < W.armies.length; i++) {
      const a = W.armies[i];
      const c = W.counties[a.countyId];
      if (!c) continue;
      const col = a.factionId ? hexToNum(W.factions[a.factionId]?.color) : 0xffe29a;
      const ox = a.isMercenary ? -28 : 28;
      const oy = a.isMercenary ? -24 : -24;
      if (a.isMercenary) {
        ag.poly([c.x + ox, c.y + oy - 11, c.x + ox + 10, c.y + oy, c.x + ox, c.y + oy + 11, c.x + ox - 10, c.y + oy])
          .fill({ color: col })
          .stroke({ color: 0x09070c, width: 2.5 });
      } else {
        ag.roundRect(c.x + ox - 11, c.y + oy - 11, 22, 22, 4)
          .fill({ color: col })
          .stroke({ color: 0x09070c, width: 3 });
      }
    }

    updateSemanticZoom(st);
  }

  useEffect(() => {
    redrawWorld(stateRef.current);
  }, [world, tickVersion, mapMode, selectedCountyId, playerCountyId]);

  useEffect(() => {
    if (!cameraCmd || !stateRef.current?.ready) return;
    stateRef.current.centerOn(cameraCmd.x, cameraCmd.y, cameraCmd.scale);
  }, [cameraCmd]);

  return <div ref={hostRef} className="pixi-host" />;
}
