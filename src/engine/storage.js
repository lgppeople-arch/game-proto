const SAVE_KEY = "heart_cutter_campaign_v1";

export function saveCampaign(camp) {
  if (!camp || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ savedAt: Date.now(), camp }));
  } catch {
    // Ignore quota errors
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
