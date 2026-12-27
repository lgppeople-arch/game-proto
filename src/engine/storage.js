import { serializeWorld } from "../sim/worldSave.js";

const SAVE_KEY = "heart_cutter_campaign_v1";

// 용병단(camp)과 대륙(world)을 한 번에 저장해 둘의 시점이 어긋나지 않게 한다.
export function saveCampaign(camp, world = null) {
  if (!camp || typeof localStorage === "undefined") return false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ savedAt: Date.now(), camp, world: serializeWorld(world) }));
    return true;
  } catch (err) {
    console.warn("저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.", err);
    return false;
  }
}

export function loadCampaign() {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.camp ? parsed : null;
  } catch {
    return null;
  }
}

export function clearCampaignSave() {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {}
}
