// Runtime bridge that unlocks the 23,355 DeepSeek/GPT generated Codex assets
// into live gameplay: mid-battle ambushes (489), weapons/armors/relics (4,243),
// consumables (591), injuries/curses (647), elite affixes (1,183), and monsters (1,719).
import { GAME_DATA } from "../data/gameData.js";

const RUNTIME = {
  loaded: false,
  loading: null,
  battleEvents: [],
  armorsRelics: [],
  weaponsDiablo: [],
  consumables: [],
  injuries: [],
  eliteAffixes: [],
  monsters: [],
  setsRunewords: [],
  totalAssets: 0,
};

function hashSeed(seed) {
  let h = (seed >>> 0) || 1337;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function pickFrom(arr, seed) {
  if (!arr || !arr.length) return null;
  return arr[hashSeed(seed) % arr.length];
}

export function getCodexRuntimeStats() {
  return {
    loaded: RUNTIME.loaded,
    totalAssets: RUNTIME.totalAssets,
    battleEvents: RUNTIME.battleEvents.length,
    lootPool: RUNTIME.armorsRelics.length + RUNTIME.weaponsDiablo.length,
    consumables: RUNTIME.consumables.length,
    injuries: RUNTIME.injuries.length,
    eliteAffixes: RUNTIME.eliteAffixes.length,
    monsters: RUNTIME.monsters.length,
  };
}

export async function preloadCodexRuntime() {
  if (RUNTIME.loaded) return RUNTIME;
  if (RUNTIME.loading) return RUNTIME.loading;
  if (typeof fetch !== "function") return RUNTIME;

  RUNTIME.loading = fetch("./codex-index.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.categories)) return RUNTIME;
      RUNTIME.totalAssets = data.totalAssets || 0;
      for (const cat of data.categories) {
        const key = cat.key || "";
        const items = Array.isArray(cat.items) ? cat.items : [];
        if (key === "battle-events-ambushes") RUNTIME.battleEvents = items;
        else if (key === "armors-relics") RUNTIME.armorsRelics = items;
        else if (key === "weapons-diablo") RUNTIME.weaponsDiablo = items;
        else if (key === "consumables-alchemy") RUNTIME.consumables = items;
        else if (key === "injuries-curses-quirks") RUNTIME.injuries = items;
        else if (key === "elite-affixes") RUNTIME.eliteAffixes = items;
        else if (key === "monsters-expanded") RUNTIME.monsters = items;
        else if (key === "item-sets-runewords") RUNTIME.setsRunewords = items;
      }
      RUNTIME.loaded = true;
      return RUNTIME;
    })
    .catch(() => RUNTIME);

  return RUNTIME.loading;
}

const VALID_SLOTS = new Set(["body", "helm", "shield", "relic", "trinket"]);

function normalizeRarity(r) {
  const s = String(r || "일반");
  if (/전설|유니크|신화|고대/.test(s)) return "legendary";
  if (/영웅|세트|룬워드|서사/.test(s)) return "epic";
  if (/희귀|레어/.test(s)) return "rare";
  return "common";
}

/**
 * Roll a real equippable loot item from the 4,243+ Codex armors/relics/weapons pool
 * and register it into camp.customItems + GAME_DATA.items so players can equip it.
 */
export function rollCodexLootItem(camp, seed, { isDungeon = false, minDanger = 1 } = {}) {
  const armorPool = RUNTIME.armorsRelics;
  const weaponPool = RUNTIME.weaponsDiablo;
  if (!armorPool.length && !weaponPool.length) return null;

  // Dungeons strongly favor Rare/Epic/Legendary items
  const wantHighRarity = isDungeon || minDanger >= 3;
  const useArmor = (hashSeed(seed + 19) % 100) < 68 || !weaponPool.length;

  let raw = null;
  if (useArmor && armorPool.length) {
    const filtered = wantHighRarity
      ? armorPool.filter((it) => normalizeRarity(it.rarity) !== "common")
      : armorPool;
    raw = pickFrom(filtered.length ? filtered : armorPool, seed + 31);
  } else if (weaponPool.length) {
    const filtered = wantHighRarity
      ? weaponPool.filter((it) => normalizeRarity(it.rarity) !== "common")
      : weaponPool;
    raw = pickFrom(filtered.length ? filtered : weaponPool, seed + 47);
  }
  if (!raw) return null;

  const rarity = normalizeRarity(raw.rarity);
  const slot = useArmor
    ? (VALID_SLOTS.has(raw.slot) ? raw.slot : "relic")
    : "relic"; // Equip Diablo weapons as battle relics/sidearms so all classes can use them immediately

  const bonus = {};
  if (raw.bonus && typeof raw.bonus === "object") {
    if (raw.bonus.hp) bonus.hp = Math.min(35, Math.max(-5, Number(raw.bonus.hp) || 0));
    if (raw.bonus.acc) bonus.acc = Math.min(18, Math.max(-4, Number(raw.bonus.acc) || 0));
    if (raw.bonus.eva) bonus.eva = Math.min(18, Math.max(-4, Number(raw.bonus.eva) || 0));
    if (raw.bonus.crit) bonus.crit = Math.min(15, Math.max(0, Number(raw.bonus.crit) || 0));
    if (raw.bonus.morale) bonus.morale = Math.min(20, Math.max(-5, Number(raw.bonus.morale) || 0));
  }
  if (!useArmor && Array.isArray(raw.dmg)) {
    bonus.acc = (bonus.acc || 0) + Math.min(12, Math.max(2, Number(raw.acc) || 4));
    bonus.crit = (bonus.crit || 0) + Math.min(12, Math.max(2, Number(raw.crit) || 4));
  }

  const rarityMult = rarity === "legendary" ? 1.45 : rarity === "epic" ? 1.25 : rarity === "rare" ? 1.1 : 1.0;
  const itemId = `cdx_${raw.id || hashSeed(seed).toString(36)}_${hashSeed(seed + 7) % 997}`;
  const itemObj = {
    id: itemId,
    name: raw.name || "고대 유물",
    slot,
    rarity,
    armor: Math.round((Number(raw.armor) || (slot === "body" ? 28 : slot === "helm" ? 16 : 0)) * rarityMult),
    def: Math.round((Number(raw.def) || (slot === "shield" ? 6 : 2)) * rarityMult),
    weight: Math.min(10, Math.max(1, Number(raw.weight) || 3)),
    crowns: Math.max(40, Math.round((Number(raw.crowns) || 120) * rarityMult)),
    bonus,
    desc: [raw.specialEffect && raw.specialEffect !== "없음" ? raw.specialEffect : null, raw.lore || raw.group].filter(Boolean).join(" · ").slice(0, 140),
    fromCodex: true,
    codexRarityLabel: raw.rarity || "희귀",
  };

  if (camp) {
    if (!camp.customItems) camp.customItems = {};
    camp.customItems[itemId] = itemObj;
    if (!camp.inventory) camp.inventory = [];
    camp.inventory.push(itemId);
  }
  if (GAME_DATA && GAME_DATA.items) {
    GAME_DATA.items[itemId] = itemObj;
  }
  return itemObj;
}

/**
 * Roll a mid-battle surprise/ambush/weather event from the 489 Codex battle-events-ambushes pool.
 */
export function rollCodexBattleEvent(seed, biome, round) {
  const pool = RUNTIME.battleEvents;
  const fallback = [
    { id: "fb_amb_1", group: "기상 급변", title: "핏빛 안개의 습격", effect: "전장에 짙은 안개가 깔려 양측의 사기가 흔들립니다.", counterplay: "근접 교전과 방패벽 유지" },
    { id: "fb_amb_2", group: "측면 매복", title: "잔해 속의 기습", effect: "무너진 석축 뒤에서 기습 화살이 날아듭니다.", counterplay: "엄폐 지형과 기동 전개" },
    { id: "fb_amb_3", group: "전장 사건", title: "고대 비석의 공명", effect: "전장 한가운데의 룬석이 울려 병사들의 투지가 불타오릅니다.", counterplay: "공세 전환" },
  ];
  const raw = pickFrom(pool.length ? pool : fallback, seed + round * 131 + (biome ? biome.length * 17 : 0));
  if (!raw) return null;

  // Determine a clean mechanical effect for live battle tension
  const roll = hashSeed(seed + round * 53) % 4;
  let mechType = "morale_swing";
  let summary = "";
  if (roll === 0) {
    mechType = "ally_rally";
    summary = "아군 전원 사기 +8 · 행동 의지 고조";
  } else if (roll === 1) {
    mechType = "enemy_shock";
    summary = "적군 전열 혼란 (적 사기 -10)";
  } else if (roll === 2) {
    mechType = "ambush_chip";
    summary = "돌발 매복! 양측 경미한 혼전 피해 (적 -6 HP, 아군 -4 HP)";
  } else {
    mechType = "ap_surge";
    summary = "전장 기류 급변! 아군 전원 피로 -4";
  }

  return {
    id: raw.id,
    group: raw.group || "전투 돌발 사건",
    title: raw.title || "전장 급변",
    effect: raw.effect || "",
    counterplay: raw.counterplay || "",
    mechType,
    summary,
  };
}

/**
 * Roll a Codex Dungeon Boss flavor & signature title from 1,719 monsters + 1,183 elite affixes.
 */
export function rollCodexDungeonBoss(seed, biome, danger = 2) {
  const monsterPool = RUNTIME.monsters;
  const affixPool = RUNTIME.eliteAffixes;

  const bossCandidates = monsterPool.filter((m) => /보스|정예|군주|대장|우두머리|고대/.test(String(m.rank || m.name || "")));
  const m = pickFrom(bossCandidates.length ? bossCandidates : monsterPool, seed + danger * 73);
  const af = pickFrom(affixPool, seed + danger * 197);

  const fallbackNames = {
    demon: "심연의 화염 군주",
    elf: "타락한 숲수호자",
    dwarf: "저주받은 철수염 골렘",
    dungeon: "잊혀진 납골당의 해골 대공",
    siege: "철벽의 공성 파괴자",
    plains: "피의 약탈단 대두목",
  };

  return {
    name: m ? `${af ? af.name + " " : ""}${m.name}` : (fallbackNames[biome] || "고대 던전의 수호자"),
    signatureSkill: m?.signatureSkill || "고대의 강타",
    affixName: af?.name || "피에 굶주린",
    affixEffect: af?.effect || "",
  };
}

/**
 * Roll a Codex injury/quirk when a mercenary finishes a battle critically wounded.
 */
export function rollCodexInjury(seed) {
  const pool = RUNTIME.injuries;
  if (!pool.length) return null;
  const raw = pickFrom(pool, seed + 409);
  if (!raw) return null;
  return {
    id: raw.id,
    name: raw.name,
    severity: raw.severity || "일시",
    effect: raw.effect || "",
    cure: raw.cure || "야영지 휴식으로 회복",
  };
}
