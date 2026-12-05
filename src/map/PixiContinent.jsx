import React, { useEffect, useRef } from "react";
import * as PIXI from "pixi.js";
import { Delaunay } from "d3-delaunay";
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

function flattenPoly(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) out.push(poly[i][0], poly[i][1]);
  return out;
}

function strokePolyline(gfx, pts, style) {
  if (!pts || pts.length < 2) return;
  gfx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) gfx.lineTo(pts[i][0], pts[i][1]);
  gfx.stroke(style);
}

const TERRAIN_COLORS = {
  plains:    0x4b5d3f, // Lush temperate meadow
  forest:    0x274030, // Deep boreal pine forest
  hills:     0x63573d, // Warm highland ochre
  mountain:  0x5f646d, // Alpine granite ridge
  marsh:     0x2d4847, // Misty peat fen
  wasteland: 0x3b3033, // Ashen demon frontier
};

export default function PixiContinent({
  world,
  tickVersion,
  mapMode, // faction | duchy | terrain | economy | levies | crusade
  selectedCountyId,
  playerCountyId,
  activeContract,
  cameraCmd,
  onSelectCounty,
  onCameraChange,
}) {
  const hostRef = useRef(null);
  const stateRef = useRef(null);
  const propsRef = useRef({ world, mapMode, selectedCountyId, playerCountyId, activeContract, onSelectCounty, onCameraChange });
  propsRef.current = { world, mapMode, selectedCountyId, playerCountyId, activeContract, onSelectCounty, onCameraChange };

  useEffect(() => {
    let destroyed = false;
    const host = hostRef.current;
    if (!host) return;

    const app = new PIXI.Application();
    const st = {
      app,
      worldLayer: new PIXI.Container(),
      oceanGfx: new PIXI.Graphics(),
      territoryGfx: new PIXI.Graphics(),
      borderGfx: new PIXI.Graphics(),
      roadGfx: new PIXI.Graphics(),
      baronyGfx: new PIXI.Graphics(),
      countyGfx: new PIXI.Graphics(),
      caravanGfx: new PIXI.Graphics(),
      armyGfx: new PIXI.Graphics(),
      labelLayer: new PIXI.Container(),
      factionLabels: [],
      duchyLabels: [],
      countyLabels: [],
      hitDelaunay: null,
      hitCountyIds: [],
      cam: { x: 0, y: 0, scale: 0.14 },
      drag: null,
      ready: false,
      builtWorldSeed: null,
    };

    app
      .init({
        resizeTo: host,
        antialias: true,
        backgroundColor: 0x0c1b2a, // Deep Prussian cartographic sea
        resolution: Math.min(window.devicePixelRatio || 1, 3),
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
          st.oceanGfx,
          st.territoryGfx,
          st.borderGfx,
          st.roadGfx,
          st.baronyGfx,
          st.countyGfx,
          st.caravanGfx,
          st.armyGfx,
          st.labelLayer
        );
        app.stage.addChild(st.worldLayer);
        st.ready = true;
        stateRef.current = st;

        // Hand-painted Inverted Asia Physical Relief Map (matching all 20 faction biomes!)
        PIXI.Assets.load("./ui/continent-relief.jpg")
          .then((tex) => {
            if (destroyed || !st.ready || !tex) return;
            const sp = new PIXI.Sprite(tex);
            sp.width = WORLD_W;
            sp.height = WORLD_H;
            sp.alpha = 1.0;
            st.worldLayer.addChildAt(sp, 1);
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

        const initW = propsRef.current.world;
        const pC = initW && initW.counties[propsRef.current.playerCountyId];
        if (pC) st.centerOn(pC.x, pC.y, 0.22);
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
          // Only trigger map click if drag actually originated on the WebGL canvas (prevents click-through from UI buttons!)
          if (!st.drag) return;
          const wasMoved = st.drag.moved;
          st.drag = null;
          if (wasMoved || ev.button === 2 || ev.target !== canvas) return;
          const W = propsRef.current.world;
          if (!W || !st.hitDelaunay) return;
          const rect = canvas.getBoundingClientRect();
          const wx = (ev.clientX - rect.left - st.cam.x) / st.cam.scale;
          const wy = (ev.clientY - rect.top - st.cam.y) / st.cam.scale;
          const idx = st.hitDelaunay.find(wx, wy);
          const cid = st.hitCountyIds[idx];
          if (cid && W.counties[cid]) {
            const c = W.counties[cid];
            if ((wx - c.x) ** 2 + (wy - c.y) ** 2 < 460 * 460 && propsRef.current.onSelectCounty) {
              propsRef.current.onSelectCounty(cid);
            }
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
    const showFactions = sc < 0.24;
    const showDuchies = sc >= 0.16 && sc < 0.42;
    const showCounties = sc >= 0.36;
    const showBaronies = sc >= 0.46;

    st.factionLabels.forEach((t) => { t.visible = showFactions; });
    st.duchyLabels.forEach((t) => { t.visible = showDuchies; });
    st.countyLabels.forEach((t) => { t.visible = showCounties; });
    st.baronyGfx.visible = showBaronies;
    st.caravanGfx.visible = sc >= 0.19; // Show gliding trade caravans & trails when zoomed in!
  }

  function rebuildStaticWorld(st, W) {
    // 1) Delaunay hit-test index for O(log N) county polygon clicks
    const countyArr = Object.values(W.counties);
    st.hitCountyIds = countyArr.map((c) => c.id);
    st.hitDelaunay = Delaunay.from(countyArr.map((c) => [c.x, c.y]));

    // 2) Deep Prussian Sea Fallback + Medieval Cartographic Map Border, Waves, Compass Roses & Sea Monsters!
    const og = st.oceanGfx;
    og.clear();
    og.rect(0, 0, WORLD_W, WORLD_H).fill({ color: 0x091624 });
    // Subtle graticule lines
    for (let x = 0; x <= WORLD_W; x += 1000) {
      og.moveTo(x, 0).lineTo(x, WORLD_H).stroke({ color: 0xc9a66b, alpha: 0.08, width: 2 });
    }
    for (let y = 0; y <= WORLD_H; y += 1000) {
      og.moveTo(0, y).lineTo(WORLD_W, y).stroke({ color: 0xc9a66b, alpha: 0.08, width: 2 });
    }
    // Note: ornate border, sea waves, compass roses, sea serpent & galleon are drawn on borderGfx so they render OVER the relief map edges!

    // 3) Labels
    st.labelLayer.removeChildren().forEach((c) => c.destroy());
    st.factionLabels = [];
    st.duchyLabels = [];
    st.countyLabels = [];

    Object.values(W.factions).forEach((f) => {
      const txt = new PIXI.Text({
        text: f.name,
        resolution: 2,
        style: {
          fontSize: 108,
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
        resolution: 2,
        style: {
          fontSize: 48,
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

    countyArr.forEach((c) => {
      const txt = new PIXI.Text({
        text: c.name,
        resolution: 2,
        style: {
          fontSize: 21,
          fill: 0xf4ead9,
          fontWeight: "700",
          stroke: { color: 0x050408, width: 5 },
        },
      });
      txt.anchor.set(0.5);
      txt.position.set(c.x, c.y + 30);
      st.labelLayer.addChild(txt);
      st.countyLabels.push(txt);
    });
  }

  function redrawWorld(st) {
    const { world: W, mapMode: mode, selectedCountyId: selId, playerCountyId: pId, activeContract } = propsRef.current;
    if (!st || !st.ready || !W) return;

    const worldKey = `${W.seed}_${W.bookmarkId}`;
    if (st.builtWorldSeed !== worldKey) {
      st.builtWorldSeed = worldKey;
      rebuildStaticWorld(st, W);
    }

    // 1) 300 Interlocking Voronoi County Polygons!
    const tg = st.territoryGfx;
    tg.clear();
    const counties = Object.values(W.counties);
    const crusadeDuchyId = W.crusade?.phase !== "dormant" ? W.crusade.targetDuchyId : null;

    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      const f = W.factions[c.factionId];
      let col = hexToNum(f?.color);
      let alpha = 0.24; // Translucent CK3 political wash so the painted relief map shines through!

      if (mode === "terrain") {
        col = 0x000000;
        alpha = 0; // 100% pure painted physical relief artwork!
      } else if (mode === "duchy") {
        const dNum = parseInt(c.duchyId.replace("d_", ""), 10) || 0;
        col = DUCHY_PALETTE[dNum % DUCHY_PALETTE.length];
        alpha = 0.32;
      } else if (mode === "economy") {
        col = heatColor((c.monthlyTax - 4) / 36, 0x1b1826, 0xf7d663);
        alpha = 0.46;
      } else if (mode === "levies") {
        col = heatColor((c.maxLevies - 140) / 520, 0x141e2e, 0xe85d5d);
        alpha = 0.46;
      } else if (mode === "crusade") {
        if (crusadeDuchyId && c.duchyId === crusadeDuchyId) {
          col = 0xffdf6b;
          alpha = 0.54;
        } else if (f?.group === "demon") {
          col = 0xc92a3d;
          alpha = 0.46;
        } else if (W.crusade?.pledgedFactionIds?.includes(c.factionId)) {
          col = 0x4caef0;
          alpha = 0.36;
        } else {
          col = 0x1a1c24;
          alpha = 0.26;
        }
      }

      if (c.polygon && c.polygon.length >= 3) {
        const flat = flattenPoly(c.polygon);
        const fillAlpha = c.id === selId ? Math.max(0.28, Math.min(0.68, alpha + 0.2)) : alpha;
        if (fillAlpha > 0.001) {
          tg.poly(flat).fill({ color: col, alpha: fillAlpha });
        }
        tg.poly(flat).stroke({ color: 0x0c1118, alpha: mode === "terrain" ? 0.18 : 0.32, width: 1.5 });
      }
    }

    // 2) Dynamic Geopolitical Borders over Painted Relief Map (Kingdom & Duchy Borders)
    const brd = st.borderGfx;
    brd.clear();
    if (W.sharedEdges) {
      for (let i = 0; i < W.sharedEdges.length; i++) {
        const [aId, bId, pts] = W.sharedEdges[i];
        const ca = W.counties[aId];
        const cb = W.counties[bId];
        if (!ca || !cb || !pts) continue;
        if (ca.factionId !== cb.factionId) {
          // Bold CK3 Kingdom/Realm Border
          strokePolyline(brd, pts, { color: 0x06090f, alpha: 0.78, width: 9.5, cap: "round", join: "round" });
          strokePolyline(brd, pts, { color: 0xedd08c, alpha: mode === "terrain" ? 0.45 : 0.85, width: 3.2, cap: "round", join: "round" });
        } else if (ca.duchyId !== cb.duchyId) {
          // Subtle Duchy Border
          strokePolyline(brd, pts, { color: 0x0c1118, alpha: mode === "terrain" ? 0.28 : 0.55, width: 3.8, cap: "round", join: "round" });
        }
      }
    }

    // Highlight selected County polygon rim
    const selC = W.counties[selId];
    if (selC && selC.polygon && selC.polygon.length >= 3) {
      brd.poly(flattenPoly(selC.polygon)).stroke({ color: 0x8ff5a8, width: 7 });
    }

    // 2-b) Medieval Cartographic Edge Finishing: Antique Brass Frame, Ocean Waves, Compass Roses, Sea Serpent & Sailing Ship!
    // Ornate Double Brass Map Frame with degree ticks
    brd.rect(60, 60, WORLD_W - 120, WORLD_H - 120).stroke({ color: 0xc9a66b, alpha: 0.48, width: 8 });
    brd.rect(96, 96, WORLD_W - 192, WORLD_H - 192).stroke({ color: 0xedd08c, alpha: 0.28, width: 3 });
    for (let tx = 200; tx < WORLD_W - 200; tx += 400) {
      brd.moveTo(tx, 60).lineTo(tx, 96).stroke({ color: 0xc9a66b, alpha: 0.42, width: 3 });
      brd.moveTo(tx, WORLD_H - 96).lineTo(tx, WORLD_H - 60).stroke({ color: 0xc9a66b, alpha: 0.42, width: 3 });
    }
    for (let ty = 200; ty < WORLD_H - 200; ty += 400) {
      brd.moveTo(60, ty).lineTo(96, ty).stroke({ color: 0xc9a66b, alpha: 0.42, width: 3 });
      brd.moveTo(WORLD_W - 96, ty).lineTo(WORLD_W - 60, ty).stroke({ color: 0xc9a66b, alpha: 0.42, width: 3 });
    }
    // Corner Filigree Medallions
    [[110, 110], [WORLD_W - 110, 110], [110, WORLD_H - 110], [WORLD_W - 110, WORLD_H - 110]].forEach(([cx, cy]) => {
      brd.circle(cx, cy, 42).stroke({ color: 0xedd08c, alpha: 0.45, width: 4 });
      brd.circle(cx, cy, 24).stroke({ color: 0xc9a66b, alpha: 0.35, width: 2.5 });
    });

    // Stylized Antique Ocean Wave Crests (~ ~ ~) around the outer seas
    const waveSpots = [
      [820, 620], [1480, 520], [2600, 480], [4200, 540], [7200, 580], [9900, 620], [11100, 1100],
      [620, 2600], [520, 4300], [560, 6200], [11350, 2900], [11400, 4800], [11200, 6900],
      [1800, 7480], [4400, 7520], [7800, 7540], [10200, 7460]
    ];
    for (let i = 0; i < waveSpots.length; i++) {
      const [wx, wy] = waveSpots[i];
      for (let r = 0; r < 2; r++) {
        const y0 = wy + r * 28;
        brd.moveTo(wx - 70, y0)
          .lineTo(wx - 45, y0 - 11).lineTo(wx - 20, y0)
          .lineTo(wx + 5, y0 - 11).lineTo(wx + 30, y0)
          .lineTo(wx + 55, y0 - 11).lineTo(wx + 80, y0)
          .stroke({ color: 0x7fb4d6, alpha: 0.28, width: 3.5, cap: "round", join: "round" });
      }
    }

    // Antique Compass Rose (NW Outer Sea)
    const crx = 920, cry = 1120;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      brd.moveTo(crx, cry).lineTo(crx + Math.cos(ang) * 900, cry + Math.sin(ang) * 900)
        .stroke({ color: 0xc9a66b, alpha: a % 4 === 0 ? 0.14 : 0.06, width: a % 4 === 0 ? 2.5 : 1.2 });
    }
    brd.circle(crx, cry, 165).stroke({ color: 0xc9a66b, alpha: 0.42, width: 4 });
    brd.circle(crx, cry, 132).stroke({ color: 0xedd08c, alpha: 0.25, width: 2 });
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const len = a % 2 === 0 ? 165 : 104;
      brd.moveTo(crx, cry).lineTo(crx + Math.cos(ang) * len, cry + Math.sin(ang) * len)
        .stroke({ color: 0xedd08c, alpha: a % 2 === 0 ? 0.56 : 0.32, width: a % 2 === 0 ? 6 : 3 });
    }

    // Medieval Sea Serpent ("Here Be Dragons") in SW Outer Ocean!
    const sx = 860, sy = 7160;
    // Coiling serpent body arches rising from the sea
    brd.moveTo(sx - 220, sy + 10)
      .lineTo(sx - 170, sy - 65).lineTo(sx - 110, sy + 10)
      .lineTo(sx - 50, sy - 75).lineTo(sx + 10, sy + 10)
      .lineTo(sx + 75, sy - 58).lineTo(sx + 130, sy + 10)
      .stroke({ color: 0x8bc4d6, alpha: 0.46, width: 16, cap: "round", join: "round" });
    // Horned serpent head & dorsal spines
    brd.poly([sx + 115, sy - 10, sx + 185, sy - 68, sx + 225, sy - 42, sx + 178, sy - 18, sx + 195, sy + 6, sx + 132, sy + 12])
      .fill({ color: 0x224a5e, alpha: 0.72 })
      .stroke({ color: 0xc9a66b, alpha: 0.55, width: 3.5 });
    brd.circle(sx + 186, sy - 44, 5).fill({ color: 0xffd275, alpha: 0.85 });
    // Sea foam beneath serpent
    brd.moveTo(sx - 250, sy + 22).lineTo(sx + 230, sy + 22).stroke({ color: 0x8bc4d6, alpha: 0.34, width: 4 });

    // Medieval Sailing Galleon in NE Outer Ocean!
    const gx = 10980, gy = 980;
    // Hull
    brd.poly([gx - 110, gy + 24, gx + 115, gy + 24, gx + 82, gy + 66, gx - 84, gy + 66])
      .fill({ color: 0x2b2018, alpha: 0.78 })
      .stroke({ color: 0xc9a66b, alpha: 0.65, width: 3.5 });
    // Masts & billowing sails
    brd.moveTo(gx - 22, gy + 24).lineTo(gx - 22, gy - 115).stroke({ color: 0xd9b87a, alpha: 0.65, width: 4.5 });
    brd.moveTo(gx + 36, gy + 24).lineTo(gx + 36, gy - 82).stroke({ color: 0xd9b87a, alpha: 0.6, width: 3.5 });
    brd.poly([gx - 22, gy - 105, gx + 34, gy - 55, gx - 22, gy - 4])
      .fill({ color: 0xe8d9bc, alpha: 0.52 })
      .stroke({ color: 0xc9a66b, alpha: 0.55, width: 2.5 });
    brd.poly([gx + 36, gy - 76, gx + 82, gy - 38, gx + 36, gy - 2])
      .fill({ color: 0xe8d9bc, alpha: 0.44 })
      .stroke({ color: 0xc9a66b, alpha: 0.5, width: 2 });
    // Wake waves under galleon
    brd.moveTo(gx - 140, gy + 74).lineTo(gx + 140, gy + 74).stroke({ color: 0x8bc4d6, alpha: 0.38, width: 4 });

    // 3) Roads
    const rg = st.roadGfx;
    rg.clear();
    for (let i = 0; i < W.roads.length; i++) {
      const [aId, bId] = W.roads[i];
      const a = W.counties[aId];
      const b = W.counties[bId];
      if (!a || !b) continue;
      const isPlayerAdj = aId === pId || bId === pId;
      rg.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({
        color: isPlayerAdj ? 0x8ff5a8 : 0xf0dfc0,
        alpha: isPlayerAdj ? 0.85 : 0.14,
        width: isPlayerAdj ? 6 : 2,
      });
    }

    // 4) 900 Baronies (Tier 4 Zoom — Distinct Castle / Town / Mine / Temple Architectural Silhouettes!)
    const bg = st.baronyGfx;
    bg.clear();
    const baronies = Object.values(W.baronies);
    for (let i = 0; i < baronies.length; i++) {
      const b = baronies[i];
      if (b.type === "castle") {
        bg.rect(b.x - 9, b.y - 8, 18, 15).fill({ color: 0x26211c }).stroke({ color: 0xe6b85c, width: 2.2 });
        bg.rect(b.x - 10, b.y - 13, 6, 5).fill({ color: 0xe6b85c });
        bg.rect(b.x + 4, b.y - 13, 6, 5).fill({ color: 0xe6b85c });
      } else if (b.type === "city" || b.type === "market") {
        bg.poly([b.x - 10, b.y - 2, b.x, b.y - 12, b.x + 10, b.y - 2, b.x + 10, b.y + 8, b.x - 10, b.y + 8])
          .fill({ color: 0x1e2620 }).stroke({ color: b.type === "market" ? 0xc8a0f0 : 0x76e39c, width: 2.2 });
      } else if (b.type === "temple") {
        bg.poly([b.x, b.y - 15, b.x + 9, b.y + 7, b.x - 9, b.y + 7])
          .fill({ color: 0x1a2230 }).stroke({ color: 0x8cc4ff, width: 2.2 });
      } else {
        bg.poly([b.x - 10, b.y + 7, b.x - 5, b.y - 8, b.x + 5, b.y - 8, b.x + 10, b.y + 7])
          .fill({ color: 0x261d18 }).stroke({ color: 0xd99252, width: 2.2 });
      }
    }

    // 5) 300 County Fortresses/Towns + 42 World Adventure Sites (Dungeons, Bandit Camps, Rifts, Shrines!)
    const cg = st.countyGfx;
    cg.clear();
    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      const f = W.factions[c.factionId];
      const isCap = f && f.capitalCountyId === c.id;
      const isPlayer = c.id === pId;
      const fCol = hexToNum(f?.color);

      if (c.besiegedByArmyId) {
        cg.circle(c.x, c.y, isCap ? 44 : 30).stroke({ color: 0xff4242, width: 6 });
      }

      if (isCap) {
        // Grand Capital Citadel Silhouette (3-Tower Fortress Keep + Golden Banner!)
        cg.rect(c.x - 26, c.y - 12, 52, 26).fill({ color: 0x1a1614 }).stroke({ color: 0xedd08c, width: 3.5 });
        // Left & right battlements + central tall keep
        cg.rect(c.x - 30, c.y - 24, 14, 38).fill({ color: 0x241f1b }).stroke({ color: 0xedd08c, width: 3 });
        cg.rect(c.x + 16, c.y - 24, 14, 38).fill({ color: 0x241f1b }).stroke({ color: 0xedd08c, width: 3 });
        cg.poly([c.x - 12, c.y - 12, c.x, c.y - 38, c.x + 12, c.y - 12])
          .fill({ color: fCol }).stroke({ color: 0x0b090e, width: 2.5 });
        // Arched gate
        cg.roundRect(c.x - 7, c.y - 2, 14, 16, 6).fill({ color: 0x08070a });
      } else {
        // Regional County Castle / Town Silhouette
        cg.rect(c.x - 14, c.y - 8, 28, 18).fill({ color: 0x171b22 }).stroke({ color: 0xe6dac4, width: 2.4 });
        cg.poly([c.x - 16, c.y - 8, c.x, c.y - 21, c.x + 16, c.y - 8])
          .fill({ color: fCol, alpha: 0.88 }).stroke({ color: 0x0c0e14, width: 2 });
        cg.rect(c.x - 4, c.y, 8, 10).fill({ color: 0x090b10 });
      }

      // Player Mercenary Company Golden War Standard!
      if (isPlayer) {
        cg.circle(c.x, c.y, isCap ? 46 : 32).stroke({ color: 0xffe89e, width: 5.5 });
        cg.moveTo(c.x, c.y - 24).lineTo(c.x, c.y - 68).stroke({ color: 0xffe89e, width: 5 });
        cg.poly([c.x, c.y - 68, c.x + 36, c.y - 54, c.x, c.y - 40])
          .fill({ color: 0xffe07a }).stroke({ color: 0x141008, width: 2.5 });
      }
    }

    // 5-b) 42 Adventure Sites (Bandit Camps, Dungeons, Demon Rifts, Ancient Shrines!)
    if (W.sites && W.sites.length) {
      for (let i = 0; i < W.sites.length; i++) {
        const s = W.sites[i];
        if (s.cleared) continue;
        if (s.type === "bandit") {
          // Crimson Bandit Tent + Campfire
          cg.poly([s.x, s.y - 18, s.x + 17, s.y + 12, s.x - 17, s.y + 12])
            .fill({ color: 0x8f242c }).stroke({ color: 0xffa899, width: 2.5 });
          cg.circle(s.x, s.y + 8, 4.5).fill({ color: 0xffc857 });
        } else if (s.type === "dungeon") {
          // Dark Stone Crypt Archway
          cg.roundRect(s.x - 14, s.y - 16, 28, 28, 10)
            .fill({ color: 0x1a1e28 }).stroke({ color: 0x9fb8d4, width: 2.8 });
          cg.roundRect(s.x - 7, s.y - 6, 14, 18, 6).fill({ color: 0x05070a });
          cg.circle(s.x, s.y - 10, 3.5).fill({ color: 0x82e6ff });
        } else if (s.type === "rift") {
          // Glowing Abyssal Demon Rift
          cg.poly([s.x, s.y - 20, s.x + 13, s.y, s.x, s.y + 20, s.x - 13, s.y])
            .fill({ color: 0x6b1442 }).stroke({ color: 0xff5484, width: 3 });
          cg.circle(s.x, s.y, 5).fill({ color: 0xffb3c8 });
        } else {
          // Golden Ancient Shrine Obelisk
          cg.poly([s.x, s.y - 20, s.x + 9, s.y + 12, s.x - 9, s.y + 12])
            .fill({ color: 0x2e2a1e }).stroke({ color: 0xffe48c, width: 2.8 });
          cg.circle(s.x, s.y - 8, 4).fill({ color: 0xfff2b2 });
        }
      }
    }

    // 6) Active Escort / Delivery Contract Route + 30 Living Gliding Trade Caravans (visible on zoom!)
    const cvg = st.caravanGfx;
    cvg.clear();
    if (activeContract && activeContract.path && activeContract.path.length >= 2) {
      const pts = activeContract.path.map((cid) => W.counties[cid]).filter(Boolean);
      if (pts.length >= 2) {
        cvg.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) cvg.lineTo(pts[k].x, pts[k].y);
        cvg.stroke({ color: 0x0b1610, alpha: 0.85, width: 16, cap: "round", join: "round" });
        cvg.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) cvg.lineTo(pts[k].x, pts[k].y);
        cvg.stroke({ color: 0x62f29c, alpha: 0.92, width: 7, cap: "round", join: "round" });
        const dest = pts[pts.length - 1];
        cvg.circle(dest.x, dest.y, 32).stroke({ color: 0x62f29c, width: 6 });
      }
    }
    if (W.caravans && W.caravans.length) {
      for (let i = 0; i < W.caravans.length; i++) {
        const cv = W.caravans[i];
        const cFrom = W.counties[cv.fromCountyId];
        const cTo = W.counties[cv.toCountyId];
        if (!cFrom || !cTo) continue;
        const t = Math.max(0, Math.min(1, cv.progress ?? 0.5));
        const cx = cFrom.x + (cTo.x - cFrom.x) * t;
        const cy = cFrom.y + (cTo.y - cFrom.y) * t;
        // Subtle trade trail from origin to current wagon position
        cvg.moveTo(cFrom.x, cFrom.y).lineTo(cx, cy).stroke({ color: 0xf5cb6c, alpha: 0.45, width: 3.5 });
        // Caravan wagon marker (amber-gold cart + 2 pack-mule dots trailing behind)
        const dx = cTo.x - cFrom.x;
        const dy = cTo.y - cFrom.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len, uy = dy / len;
        cvg.circle(cx - ux * 16, cy - uy * 16, 4.5).fill({ color: 0xd9a84e }).stroke({ color: 0x100c08, width: 1.5 });
        cvg.roundRect(cx - 8, cy - 6, 16, 12, 3)
          .fill({ color: 0xffdf7a })
          .stroke({ color: 0x120d08, width: 2.5 });
      }
    }

    // 7) 80 Roaming AI Armies & Mercenary Bands (smoothly interpolated along roads!)
    const ag = st.armyGfx;
    ag.clear();
    for (let i = 0; i < W.armies.length; i++) {
      const a = W.armies[i];
      const cTo = W.counties[a.toCountyId || a.countyId];
      const cFrom = W.counties[a.fromCountyId || a.countyId] || cTo;
      if (!cTo) continue;
      const t = Math.max(0, Math.min(1, a.moveProgress ?? 1));
      const ax = cFrom.x + (cTo.x - cFrom.x) * t;
      const ay = cFrom.y + (cTo.y - cFrom.y) * t;
      const col = a.factionId ? hexToNum(W.factions[a.factionId]?.color) : 0xffe29a;
      const ox = t < 0.99 ? 0 : (a.isMercenary ? -28 : 28);
      const oy = t < 0.99 ? 0 : -24;

      // Draw marching arrow/trail when visibly moving between counties!
      if (t < 0.99 && cFrom.id !== cTo.id) {
        ag.moveTo(cFrom.x, cFrom.y).lineTo(ax, ay).stroke({ color: col, alpha: 0.56, width: 4.5 });
      }
      const px = ax + ox;
      const py = ay + oy;
      if (a.isMercenary) {
        // Rival Mercenary Company: Swallowtail Pennant Standard + Camp Shield
        ag.moveTo(px - 8, py + 12).lineTo(px - 8, py - 18).stroke({ color: 0xe8d5a8, width: 3 });
        ag.poly([px - 8, py - 18, px + 16, py - 12, px + 8, py - 6, px + 16, py, px - 8, py + 2])
          .fill({ color: col }).stroke({ color: 0x0b090e, width: 2.2 });
      } else {
        // Faction Regular Army: Heraldic Heater Shield + Tall War Banner!
        ag.moveTo(px - 10, py + 14).lineTo(px - 10, py - 24).stroke({ color: 0xf4e4c4, width: 3.5 });
        ag.poly([px - 10, py - 24, px + 14, py - 16, px - 10, py - 8])
          .fill({ color: col }).stroke({ color: 0x09070c, width: 2 });
        ag.poly([px - 9, py - 6, px + 11, py - 6, px + 11, py + 5, px + 1, py + 14, px - 9, py + 5])
          .fill({ color: col }).stroke({ color: 0x09070c, width: 2.8 });
      }
    }

    updateSemanticZoom(st);
  }

  useEffect(() => {
    redrawWorld(stateRef.current);
  }, [world, tickVersion, mapMode, selectedCountyId, playerCountyId, activeContract]);

  useEffect(() => {
    if (!cameraCmd || !stateRef.current?.ready) return;
    stateRef.current.centerOn(cameraCmd.x, cameraCmd.y, cameraCmd.scale);
  }, [cameraCmd]);

  return <div ref={hostRef} className="pixi-host" />;
}
