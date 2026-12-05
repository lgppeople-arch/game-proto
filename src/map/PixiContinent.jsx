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
          const wasMoved = st.drag && st.drag.moved;
          st.drag = null;
          if (wasMoved || ev.button === 2) return;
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

    // 2) Deep Prussian Sea Fallback & Subtle Antique Graticule (Painted relief sprite renders at layer 1)
    const og = st.oceanGfx;
    og.clear();
    og.rect(0, 0, WORLD_W, WORLD_H).fill({ color: 0x091624 });
    for (let x = 0; x <= WORLD_W; x += 1000) {
      og.moveTo(x, 0).lineTo(x, WORLD_H).stroke({ color: 0xc9a66b, alpha: 0.08, width: 2 });
    }
    for (let y = 0; y <= WORLD_H; y += 1000) {
      og.moveTo(0, y).lineTo(WORLD_W, y).stroke({ color: 0xc9a66b, alpha: 0.08, width: 2 });
    }

    // 3) Labels
    st.labelLayer.removeChildren().forEach((c) => c.destroy());
    st.factionLabels = [];
    st.duchyLabels = [];
    st.countyLabels = [];

    Object.values(W.factions).forEach((f) => {
      const txt = new PIXI.Text({
        text: f.name,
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

    // 4) 900 Baronies (Tier 4 Zoom)
    const bg = st.baronyGfx;
    bg.clear();
    const baronies = Object.values(W.baronies);
    for (let i = 0; i < baronies.length; i++) {
      const b = baronies[i];
      const bCol = b.type === "castle" ? 0xe6b85c : b.type === "city" ? 0x76e39c : b.type === "mine" ? 0xd99252 : b.type === "temple" ? 0x8cc4ff : b.type === "market" ? 0xc8a0f0 : 0xa09488;
      bg.circle(b.x, b.y, 10).fill({ color: 0x141018 }).stroke({ color: bCol, width: 2.5 });
    }

    // 5) 300 County Settlement Pins
    const cg = st.countyGfx;
    cg.clear();
    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      const f = W.factions[c.factionId];
      const isCap = f && f.capitalCountyId === c.id;
      const isPlayer = c.id === pId;
      const r = isCap ? 24 : 13;
      if (isPlayer) {
        cg.circle(c.x, c.y, r + 15).stroke({ color: 0xffe89e, width: 6 });
      }
      if (c.besiegedByArmyId) {
        cg.circle(c.x, c.y, r + 10).stroke({ color: 0xff4242, width: 5 });
      }
      cg.circle(c.x, c.y, r)
        .fill({ color: isCap ? 0x2b1e14 : 0x141018 })
        .stroke({ color: isPlayer ? 0xffe89e : 0xf4e4c4, width: isCap ? 4 : 2.2 });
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
        ag.moveTo(cFrom.x, cFrom.y).lineTo(ax, ay).stroke({ color: col, alpha: 0.52, width: 4 });
      }
      if (a.isMercenary) {
        ag.poly([ax + ox, ay + oy - 11, ax + ox + 10, ay + oy, ax + ox, ay + oy + 11, ax + ox - 10, ay + oy])
          .fill({ color: col })
          .stroke({ color: 0x09070c, width: 2.5 });
      } else {
        ag.roundRect(ax + ox - 11, ay + oy - 11, 22, 22, 4)
          .fill({ color: col })
          .stroke({ color: 0x09070c, width: 3 });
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
