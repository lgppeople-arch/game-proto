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
      staticSpriteLayer: new PIXI.Container(),
      caravanGfx: new PIXI.Graphics(),
      armyGfx: new PIXI.Graphics(),
      dynSpriteLayer: new PIXI.Container(),
      fxGfx: new PIXI.Graphics(),
      labelLayer: new PIXI.Container(),
      textures: {},
      playerSprite: null,
      fxParticles: null,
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
          st.staticSpriteLayer,
          st.caravanGfx,
          st.armyGfx,
          st.dynSpriteLayer,
          st.fxGfx,
          st.labelLayer
        );
        app.stage.addChild(st.worldLayer);
        st.ready = true;
        stateRef.current = st;

        // Dual-Layer CK3 World Map + 8K 4x4 + 16K 8x8 Deep-Zoom Tile Pyramid:
        //  - Layer 1: 4K Hand-Painted Physical Relief Map (instant preview base)
        //  - Layer 2: 8K (8192x5496) 4x4 Ultra-HD Nano Banana Tile Pyramid (mid/close zoom)
        //  - Layer 3: 16K (16384x10992) 8x8 Level-2 Deep-Zoom Tile Streamer (deep tactical zoom)
        //  - Layer 4: 4K CK3 Antique Paper Map (zoomed-out strategic overview with smooth cross-fade!)
        const tileGridContainer = new PIXI.Container();
        const l2TileContainer = new PIXI.Container();
        l2TileContainer.alpha = 0;
        st.tileGridContainer = tileGridContainer;
        st.l2TileContainer = l2TileContainer;
        Promise.all([
          PIXI.Assets.load("./ui/continent-relief.jpg").catch(() => null),
          PIXI.Assets.load("./ui/continent-paper.jpg").catch(() => null),
        ]).then(([reliefTex, paperTex]) => {
          if (destroyed || !st.ready) return;
          let insertIdx = 1;
          if (reliefTex) {
            const sp = new PIXI.Sprite(reliefTex);
            sp.width = WORLD_W;
            sp.height = WORLD_H;
            sp.alpha = 1.0;
            st.reliefSprite = sp;
            st.worldLayer.addChildAt(sp, insertIdx++);
          }
          st.worldLayer.addChildAt(tileGridContainer, insertIdx++);
          st.worldLayer.addChildAt(l2TileContainer, insertIdx++);
          if (paperTex) {
            const psp = new PIXI.Sprite(paperTex);
            psp.width = WORLD_W;
            psp.height = WORLD_H;
            psp.alpha = 0.0;
            st.paperSprite = psp;
            st.worldLayer.addChildAt(psp, insertIdx++);
          }
          updateSemanticZoom(st);

          // Stream 4x4 8K map tiles cleanly into tileGridContainer
          const tileW = WORLD_W / 4;
          const tileH = WORLD_H / 4;
          for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
              PIXI.Assets.load(`./ui/map-tiles/r${r}_c${c}.jpg`)
                .then((tTex) => {
                  if (destroyed || !st.ready || !tTex) return;
                  const tsp = new PIXI.Sprite(tTex);
                  tsp.x = c * tileW;
                  tsp.y = r * tileH;
                  tsp.width = tileW + 1;
                  tsp.height = tileH + 1;
                  tileGridContainer.addChild(tsp);
                })
                .catch(() => {});
            }
          }

          // Stream available 8x8 16K Level-2 deep-zoom tiles via manifest.json (zero 404s!)
          fetch("./ui/map-tiles-l2/manifest.json")
            .then((res) => (res.ok ? res.json() : null))
            .then((mf) => {
              if (destroyed || !st.ready || !mf || !Array.isArray(mf.tiles)) return;
              const l2W = WORLD_W / (mf.cols || 8);
              const l2H = WORLD_H / (mf.rows || 8);
              mf.tiles.forEach(({ r, c, file }) => {
                PIXI.Assets.load(`./ui/map-tiles-l2/${file}`)
                  .then((tTex) => {
                    if (destroyed || !st.ready || !tTex) return;
                    const tsp = new PIXI.Sprite(tTex);
                    tsp.x = c * l2W;
                    tsp.y = r * l2H;
                    tsp.width = l2W + 1;
                    tsp.height = l2H + 1;
                    l2TileContainer.addChild(tsp);
                  })
                  .catch(() => {});
              });
            })
            .catch(() => {});
        });

        // Preload ALL 10 Hand-Painted Race/Faction/Caravan/Ship Map Sprites!
        Promise.all([
          PIXI.Assets.load("./ui/icon-capital.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-castle.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-dungeon.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-army.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-elf.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-dwarf.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-demon.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-church.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-caravan.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-galleon.png").catch(() => null),
          PIXI.Assets.load("./ui/icon-mercenary.png").catch(() => null),
        ]).then(([capTex, casTex, dunTex, armTex, elfTex, dwfTex, demTex, chuTex, carTex, galTex, mercTex]) => {
          if (destroyed || !st.ready) return;
          st.textures = {
            capital: capTex, castle: casTex, dungeon: dunTex, army: armTex,
            elf: elfTex, dwarf: dwfTex, demon: demTex, church: chuTex,
            caravan: carTex, galleon: galTex, mercenary: mercTex,
          };
          st.builtWorldSeed = null;
          redrawWorld(st);
        });

        // 60 FPS Living Atmospheric FX Ticker (Volcanic Embers, Ocean Glints & Hero Bob)
        const embers = Array.from({ length: 42 }, (_, i) => ({
          x: 8200 + ((i * 193) % 3200),
          y: 1400 + ((i * 311) % 5400),
          vy: 0.7 + (i % 4) * 0.35,
          vx: -0.25 + (i % 3) * 0.25,
          r: 4 + (i % 3) * 2.5,
          phase: i * 0.7,
        }));
        const glints = Array.from({ length: 30 }, (_, i) => ({
          x: i < 15 ? 250 + ((i * 680) % 11400) : (i % 2 === 0 ? 350 + (i * 41) : 11200 + (i * 22)),
          y: i < 15 ? (i % 2 === 0 ? 280 + (i * 26) : 7480 + (i * 14)) : 1200 + ((i * 420) % 5600),
          phase: i * 1.1,
        }));
        let fxTime = 0;
        const onFxTick = (ticker) => {
          if (destroyed || !st.ready) return;
          const dt = Math.min(2, ticker.deltaTime || 1);
          fxTime += 0.025 * dt;
          const fx = st.fxGfx;
          fx.clear();

          // 1) Rising volcanic embers over the Eastern Demon Wastes
          for (let i = 0; i < embers.length; i++) {
            const em = embers[i];
            em.y -= em.vy * dt;
            em.x += (em.vx + Math.sin(fxTime + em.phase) * 0.3) * dt;
            if (em.y < 1100) { em.y = 6800; em.x = 8200 + ((i * 193) % 3200); }
            const pulse = 0.45 + 0.45 * Math.sin(fxTime * 2.2 + em.phase);
            fx.circle(em.x, em.y, em.r).fill({ color: i % 3 === 0 ? 0xffcf6b : 0xff5a36, alpha: pulse * 0.72 });
          }

          // 3) Sparkling ocean sun-glints
          for (let i = 0; i < glints.length; i++) {
            const gl = glints[i];
            const tw = Math.max(0, Math.sin(fxTime * 1.6 + gl.phase));
            if (tw > 0.35) {
              const a = (tw - 0.35) * 0.65;
              fx.moveTo(gl.x - 18, gl.y).lineTo(gl.x + 18, gl.y).stroke({ color: 0xc2ebff, alpha: a, width: 3 });
              fx.moveTo(gl.x, gl.y - 10).lineTo(gl.x, gl.y + 10).stroke({ color: 0xffffff, alpha: a * 0.85, width: 2.2 });
            }
          }

          // 4) Gentle living bob on the Player Commander miniature token
          if (st.playerSprite && st.playerBaseY != null) {
            st.playerSprite.y = st.playerBaseY + Math.sin(fxTime * 2.4) * 5;
          }
        };
        app.ticker.add(onFxTick);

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

    // De-clutter 8K continent map: show only 20 faction capitals when zoomed out, reveal castles & dungeons on mid/close zoom!
    const showLocalSprites = sc >= 0.21;
    if (st.staticSpriteLayer && st.staticSpriteLayer.children) {
      for (let i = 0; i < st.staticSpriteLayer.children.length; i++) {
        const ch = st.staticSpriteLayer.children[i];
        if (ch._tier === "castle" || ch._tier === "dungeon") {
          ch.visible = showLocalSprites;
        }
      }
    }

    // CK3-style Paper Map <-> 8K Relief <-> 16K Level-2 Deep-Zoom cross-fade
    if (st.l2TileContainer) {
      const l2Alpha = Math.max(0, Math.min(1, (sc - 0.32) / 0.12));
      st.l2TileContainer.alpha = l2Alpha;
      st.l2TileContainer.visible = l2Alpha > 0.01;
    }
    if (st.paperSprite) {
      const mode = propsRef.current.mapMode;
      if (mode === "terrain") {
        st.paperSprite.alpha = 0;
      } else {
        // Zoomed out (sc <= 0.17) => 100% CK3 antique parchment map; Zoomed in (sc >= 0.29) => 100% 4K 3D terrain relief
        const paperAlpha = Math.max(0, Math.min(1, 1 - (sc - 0.17) / 0.12));
        st.paperSprite.alpha = paperAlpha;
      }
    }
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

    // 3) Race-Specific Hand-Painted Citadels, Keeps, Cathedrals, Elven Trees, Dwarf Holds & Dungeons!
    st.staticSpriteLayer.removeChildren().forEach((c) => c.destroy());
    const tx = st.textures || {};
    if (tx.capital && tx.castle) {
      countyArr.forEach((c) => {
        const f = W.factions[c.factionId];
        const isCap = f && f.capitalCountyId === c.id;
        const grp = f?.group;
        let tex = isCap ? tx.capital : tx.castle;
        if (grp === "elf" && tx.elf) tex = tx.elf;
        else if (grp === "dwarf" && tx.dwarf) tex = tx.dwarf;
        else if (grp === "demon" && tx.demon) tex = tx.demon;
        else if (grp === "church" && tx.church) tex = isCap ? tx.church : tx.castle;

        const sp = new PIXI.Sprite(tex);
        sp.anchor.set(0.5, 0.62);
        // Refined miniature scale so the 8K terrain breathes cleanly without sprite clutter
        const sz = isCap ? 175 : (grp === "elf" || grp === "dwarf" || grp === "demon" ? 96 : 88);
        sp.width = sz;
        sp.height = sz;
        sp.position.set(c.x, c.y);
        sp._tier = isCap ? "capital" : "castle";
        st.staticSpriteLayer.addChild(sp);
      });
    }
    if (tx.dungeon && W.sites) {
      W.sites.forEach((s) => {
        if (s.cleared) return;
        const sp = new PIXI.Sprite(tx.dungeon);
        sp.anchor.set(0.5, 0.58);
        sp.width = 86;
        sp.height = 86;
        sp.position.set(s.x, s.y);
        sp._tier = "dungeon";
        if (s.type === "bandit") sp.tint = 0xffa899;
        else if (s.type === "rift") sp.tint = 0xff78b4;
        else if (s.type === "shrine") sp.tint = 0xffe69c;
        st.staticSpriteLayer.addChild(sp);
      });
    }

    if (tx.galleon) {
      // Hand-painted medieval sailing galleons cruising the outer oceans!
      [[10980, 960, 440, 1], [1050, 7120, 420, -1]].forEach(([gx, gy, gsz, flip]) => {
        const gSp = new PIXI.Sprite(tx.galleon);
        gSp.anchor.set(0.5, 0.55);
        gSp.width = gsz * flip;
        gSp.height = gsz;
        gSp.position.set(gx, gy);
        gSp.alpha = 0.92;
        st.staticSpriteLayer.addChild(gSp);
      });
    }

    // 4) Labels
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

    // Clean Antique Compass Rose (NW Outer Sea) — removed crude vector sea-serpent & vector ship!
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

    // 4) 900 Baronies (Tier 4 Zoom — Subtle brass settlement markers, no crude cartoon triangles!)
    const bg = st.baronyGfx;
    bg.clear();
    const baronies = Object.values(W.baronies);
    for (let i = 0; i < baronies.length; i++) {
      const b = baronies[i];
      const bCol = b.type === "castle" ? 0xe6b85c : b.type === "city" ? 0x76e39c : b.type === "temple" ? 0x8cc4ff : 0xd99252;
      bg.circle(b.x, b.y, 7).fill({ color: 0x101520, alpha: 0.85 }).stroke({ color: bCol, alpha: 0.8, width: 2 });
    }

    // 5) Ground Ambient-Occlusion Drop Shadows + Siege & Player Rings
    const cg = st.countyGfx;
    cg.clear();
    const hasPaintedIcons = Boolean(st.textures?.capital && st.textures?.castle);
    for (let i = 0; i < counties.length; i++) {
      const c = counties[i];
      const f = W.factions[c.factionId];
      const isCap = f && f.capitalCountyId === c.id;
      const isPlayer = c.id === pId;
      const fCol = hexToNum(f?.color);

      // Soft elliptical ground contact shadow under every painted fortress!
      cg.ellipse(c.x, c.y + (isCap ? 46 : 22), isCap ? 96 : 52, isCap ? 38 : 22).fill({ color: 0x05080f, alpha: 0.52 });

      if (c.besiegedByArmyId) {
        cg.circle(c.x, c.y, isCap ? 105 : 64).stroke({ color: 0xff4242, width: 7 });
      }
      if (!hasPaintedIcons) {
        cg.circle(c.x, c.y, isCap ? 22 : 12).fill({ color: 0x1a1e26 }).stroke({ color: fCol, width: 3 });
      }
      if (isPlayer) {
        cg.circle(c.x, c.y, isCap ? 112 : 76).stroke({ color: 0xffe89e, width: 7 });
      }
    }
    if (W.sites) {
      for (let i = 0; i < W.sites.length; i++) {
        const s = W.sites[i];
        if (!s.cleared) cg.ellipse(s.x, s.y + 24, 44, 18).fill({ color: 0x05080f, alpha: 0.48 });
      }
    }

    // 7) Dynamic Painted Commander Miniature Tokens (Player Company + ALL 80 Roaming AI Armies & Mercenaries!)
    st.dynSpriteLayer.removeChildren().forEach((c) => c.destroy());
    st.playerSprite = null;
    const armTex = st.textures?.army;
    const playerC = W.counties[pId];
    if (armTex && playerC) {
      cg.ellipse(playerC.x + 42, playerC.y + 18, 44, 18).fill({ color: 0x05080f, alpha: 0.58 });
      const pSp = new PIXI.Sprite(armTex);
      pSp.anchor.set(0.5, 0.82);
      pSp.width = 185;
      pSp.height = 185;
      pSp.position.set(playerC.x + 42, playerC.y + 12);
      st.dynSpriteLayer.addChild(pSp);
      st.playerSprite = pSp;
      st.playerBaseY = playerC.y + 12;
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
    const carTex = st.textures?.caravan;
    if (W.caravans && W.caravans.length) {
      for (let i = 0; i < W.caravans.length; i++) {
        const cv = W.caravans[i];
        const cFrom = W.counties[cv.fromCountyId];
        const cTo = W.counties[cv.toCountyId];
        if (!cFrom || !cTo) continue;
        const t = Math.max(0, Math.min(1, cv.progress ?? 0.5));
        const cx = cFrom.x + (cTo.x - cFrom.x) * t;
        const cy = cFrom.y + (cTo.y - cFrom.y) * t;
        cvg.moveTo(cFrom.x, cFrom.y).lineTo(cx, cy).stroke({ color: 0xf5cb6c, alpha: 0.42, width: 3.5 });
        if (carTex) {
          const cSp = new PIXI.Sprite(carTex);
          cSp.anchor.set(0.5, 0.72);
          cSp.width = 96;
          cSp.height = 96;
          cSp.position.set(cx, cy);
          st.dynSpriteLayer.addChild(cSp);
        }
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
      const mercTex = st.textures?.mercenary;
      const useTex = a.isMercenary && mercTex ? mercTex : armTex;
      if (useTex) {
        const aSp = new PIXI.Sprite(useTex);
        aSp.anchor.set(0.5, 0.8);
        const asz = a.isMercenary ? 112 : 124;
        aSp.width = asz;
        aSp.height = asz;
        aSp.position.set(px, py);
        if (!a.isMercenary) aSp.tint = col;
        st.dynSpriteLayer.addChild(aSp);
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
