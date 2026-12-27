// 대륙 세계 저장/복원. 지형은 시드로 똑같이 다시 만들 수 있으므로 저장하지 않는다.
import { createWorld } from "./simulation.js";

const STATIC_KEYS = new Set([
  "_rng", "width", "height", "roads", "oceanPolygons", "lakePolygons", "lakeCenters",
  "sharedEdges", "coastEdges", "lakeEdges", "rivers",
]);

export function serializeWorld(world) {
  if (!world) return null;
  const data = {};
  for (const [key, value] of Object.entries(world)) {
    if (!STATIC_KEYS.has(key)) data[key] = value;
  }
  return { rngState: world._rng.state, data };
}

export function restoreWorld(saved, { seed = 1001, bookmarkId = "dawn_360" } = {}) {
  const data = saved?.data;
  if (!data || !data.counties || !data.characters || !data.factions) {
    return createWorld({ seed, bookmarkId }); // 세계가 저장되지 않던 예전 저장 파일
  }
  const world = createWorld({ seed: data.seed, bookmarkId: data.bookmarkId });
  Object.assign(world, data);
  world._rng.state = saved.rngState;
  return world;
}
