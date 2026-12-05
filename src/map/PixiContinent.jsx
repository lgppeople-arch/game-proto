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

export default function PixiContinent({
  world,
  tickVersion,
  mapMode, // faction | duchy | economy | levies | crusade
  selectedCountyId,
  playerCountyId,
  cameraCmd,
  onSelectCounty,
  onCameraChange,
}) {
  const hostRef = useRef(null);
  const stateRef = useRef(null);
  const propsRef = useRef({ world, mapMode, selectedCountyId, playerCountyId, onSelectCounty, onCameraChange });
  propsRef.current = { world, mapMode, selectedCountyId, playerCountyId, onSelectCounty, onCameraChange };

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
          st.armyGfx,
          st.labelLayer
        );
        app.stage.addChild(st.worldLayer);
        st.ready = true;
        stateRef.current = st;

        // Subtle parchment grain overlay over the entire continent
        PIXI.Assets.load("./ui/worldmap-bg.jpg")
          .then((tex) => {
            if (destroyed || !st.ready || !tex) return;
            const sp = new PIXI.Sprite(tex);
            sp.width = WORLD_W;
            sp.height = WORLD_H;
            sp.alpha = 0.22;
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
  }

  function rebuildStaticWorld(st, W) {
    // 1) Delaunay hit-test index for O(log N) county polygon clicks
    const countyArr = Object.values(W.counties);
    st.hitCountyIds = countyArr.map((c) => c.id);
    st.hitDelaunay = Delaunay.from(countyArr.map((c) => [c.x, c.y]));

    // 2) Deep Prussian Sea, Turquoise Coastal Shallows & Subtle Cartographic Grid
    const og = st.oceanGfx;
    og.clear();
    og.rect(0, 0, WORLD_W, WORLD_H).fill({ color: 0x0c1b2a });
    for (let x = 0; x <= WORLD_W; x += 600) {
      og.moveTo(x, 0).lineTo(x, WORLD_H).stroke({ color: 0x203c56, alpha: 0.24, width: 2 });
    }
    for (let y = 0; y <= WORLD_H; y += 600) {
      og.moveTo(0, y).lineTo(WORLD_W, y).stroke({ color: 0x203c56, alpha: 0.24, width: 2 });
    }
    // Soft turquoise coastal shallow water halo along coastlines
    if (W.coastEdges && W.coastEdges.length) {
      for (let i = 0; i < W.coastEdges.length; i++) {
        const [x1, y1, x2, y2] = W.coastEdges[i];
        og.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x1e5370, alpha: 0.42, width: 68, cap: "round" });
        og.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x307799, alpha: 0.36, width: 26, cap: "round" });
      }
    }
    // Luminous Sapphire Inland Lakes / Great Seas!
    if (W.lakePolygons && W.lakePolygons.length) {
      for (let i = 0; i < W.lakePolygons.length; i++) {
        const lp = W.lakePolygons[i];
        if (lp && lp.length >= 3) {
          og.poly(flattenPoly(lp)).fill({ color: 0x174864, alpha: 0.96 });
        }
      }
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
    const { world: W, mapMode: mode, selectedCountyId: selId, playerCountyId: pId } = propsRef.current;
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
      let alpha = 0.56;

      if (mode === "duchy") {
        const dNum = parseInt(c.duchyId.replace("d_", ""), 10) || 0;
        col = DUCHY_PALETTE[dNum % DUCHY_PALETTE.length];
        alpha = 0.6;
      } else if (mode === "economy") {
        col = heatColor((c.monthlyTax - 4) / 36, 0x262030, 0xf7d663);
        alpha = 0.72;
      } else if (mode === "levies") {
        col = heatColor((c.maxLevies - 140) / 520, 0x1c2536, 0xe85d5d);
        alpha = 0.72;
      } else if (mode === "crusade") {
        if (crusadeDuchyId && c.duchyId === crusadeDuchyId) {
          col = 0xffdf6b;
          alpha = 0.78;
        } else if (f?.group === "demon") {
          col = 0xc92a3d;
          alpha = 0.72;
        } else if (W.crusade?.pledgedFactionIds?.includes(c.factionId)) {
          col = 0x4caef0;
          alpha = 0.56;
        } else {
          col = 0x2b262e;
          alpha = 0.5;
        }
      }

      if (c.polygon && c.polygon.length >= 3) {
        const flat = flattenPoly(c.polygon);
        // Subtle dark parchment base + faction tint fill + crisp internal county border
        tg.poly(flat).fill({ color: 0x1e1a18, alpha: 0.92 });
        tg.poly(flat)
          .fill({ color: col, alpha: c.id === selId ? Math.min(0.9, alpha + 0.25) : alpha })
          .stroke({ color: 0x0b090e, alpha: 0.55, width: 2.2 });
      }
    }

    // 2) Dynamic Geopolitical Borders (Duchy Borders + Bold Kingdom/Realm Borders + Antique Coastlines!)
    const brd = st.borderGfx;
    brd.clear();
    if (W.sharedEdges) {
      for (let i = 0; i < W.sharedEdges.length; i++) {
        const [aId, bId, x1, y1, x2, y2] = W.sharedEdges[i];
        const ca = W.counties[aId];
        const cb = W.counties[bId];
        if (!ca || !cb) continue;
        if (ca.factionId !== cb.factionId) {
          // Bold Kingdom/Realm Border!
          brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x050408, width: 12, cap: "round" });
          brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xf7d683, alpha: 0.78, width: 4, cap: "round" });
        } else if (ca.duchyId !== cb.duchyId) {
          // Medium Duchy Border
          brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x0a080d, alpha: 0.75, width: 5, cap: "round" });
        }
      }
    }
    if (W.coastEdges) {
      for (let i = 0; i < W.coastEdges.length; i++) {
        const [x1, y1, x2, y2] = W.coastEdges[i];
        brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x081018, width: 11, cap: "round" });
        brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xdec89c, alpha: 0.78, width: 3.5, cap: "round" });
      }
    }
    if (W.lakeEdges) {
      for (let i = 0; i < W.lakeEdges.length; i++) {
        const [x1, y1, x2, y2] = W.lakeEdges[i];
        brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x0a1c28, width: 9, cap: "round" });
        brd.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x72c8ea, alpha: 0.85, width: 3.2, cap: "round" });
      }
    }
    // Major Continental Rivers flowing downhill to Seas & Lakes
    if (W.rivers && W.rivers.length) {
      for (let i = 0; i < W.rivers.length; i++) {
        const rv = W.rivers[i];
        if (!rv || rv.length < 2) continue;
        brd.moveTo(rv[0][0], rv[0][1]);
        for (let k = 1; k < rv.length; k++) brd.lineTo(rv[k][0], rv[k][1]);
        brd.stroke({ color: 0x3b8fb8, alpha: 0.75, width: 12, cap: "round", join: "round" });
        brd.moveTo(rv[0][0], rv[0][1]);
        for (let k = 1; k < rv.length; k++) brd.lineTo(rv[k][0], rv[k][1]);
        brd.stroke({ color: 0x89d4f5, alpha: 0.5, width: 4, cap: "round", join: "round" });
      }
    }
    // Subtle Mountain Ridge Chevrons on high-elevation mountain counties
    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      if (c.terrain !== "mountain") continue;
      brd.moveTo(c.x - 32, c.y + 8).lineTo(c.x - 10, c.y - 24).lineTo(c.x + 12, c.y + 8)
        .stroke({ color: 0xe6dac4, alpha: 0.42, width: 4, cap: "round", join: "round" });
      brd.moveTo(c.x - 4, c.y + 12).lineTo(c.x + 18, c.y - 18).lineTo(c.x + 40, c.y + 12)
        .stroke({ color: 0xe6dac4, alpha: 0.34, width: 3.5, cap: "round", join: "round" });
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

    // 6) 80 Roaming AI Armies
    const ag = st.armyGfx;
    ag.clear();
    for (let i = 0; i < W.armies.length; i++) {
      const a = W.armies[i];
      const c = W.counties[a.countyId];
      if (!c) continue;
      const col = a.factionId ? hexToNum(W.factions[a.factionId]?.color) : 0xffe29a;
      const ox = a.isMercenary ? -28 : 28;
      const oy = -24;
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
