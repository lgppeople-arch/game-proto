// Monthly Economy Engine across 300 Counties & 900 Baronies (O(N) fast tick)
import { BUILDINGS, TRADE_GOODS } from "./worldGen.js";

const GOOD_BY_ID = Object.fromEntries(TRADE_GOODS.map((g) => [g.id, g]));

export function recalcCountyEconomy(world, county) {
  let tax = 4 + Math.round(county.development * 0.45);
  let food = 6;
  let intel = 0;
  let maxLevies = 140 + county.development * 8;

  for (let i = 0; i < county.baronyIds.length; i++) {
    const b = world.baronies[county.baronyIds[i]];
    if (!b) continue;
    for (let j = 0; j < b.buildings.length; j++) {
      const def = BUILDINGS[b.buildings[j]];
      if (!def) continue;
      tax += def.tax;
      food += def.food;
      intel += def.intel;
      maxLevies += def.levy;
    }
  }

  const good = GOOD_BY_ID[county.tradeGood];
  if (good) {
    if (good.taxBonus) tax += Math.round(good.taxBonus * 0.35);
    if (good.foodBonus) food += Math.round(good.foodBonus * 0.5);
    if (good.levyBonus) maxLevies += good.levyBonus * 4;
    if (good.intelBonus) intel += Math.round(good.intelBonus * 0.5);
  }

  const ctrlMult = 0.4 + (county.control / 100) * 0.6;
  county.monthlyTax = Math.max(1, Math.round(tax * ctrlMult * county.taxRate));
  county.monthlyFood = Math.max(1, Math.round(food * ctrlMult));
  county.monthlyIntel = intel;
  county.maxLevies = Math.max(60, Math.round(maxLevies * ctrlMult));
}

export function tickMonthlyEconomy(world) {
  const counties = Object.values(world.counties);
  for (let i = 0; i < counties.length; i++) {
    const c = counties[i];
    recalcCountyEconomy(world, c);
    if (!c.besiegedByArmyId) {
      c.control = Math.min(100, c.control + 2);
      c.levies = Math.min(c.maxLevies, c.levies + Math.max(12, Math.round(c.maxLevies * 0.08)));
    }
    const f = world.factions[c.factionId];
    if (f) {
      f.treasury = Math.min(50000, f.treasury + Math.round(c.monthlyTax * 0.35));
      f.provisions = Math.min(5000, f.provisions + Math.round(c.monthlyFood * 0.25));
      f.intel = Math.min(500, f.intel + Math.min(2, c.monthlyIntel));
    }
    const holder = c.holderId ? world.characters[c.holderId] : null;
    if (holder && holder.alive) {
      holder.gold = Math.min(20000, holder.gold + Math.round(c.monthlyTax * 0.65));
    }
  }
}

export function constructBuilding(world, baronyId, buildingId, payerCharId) {
  const b = world.baronies[baronyId];
  const def = BUILDINGS[buildingId];
  if (!b || !def) throw new Error("잘못된 남작령 또는 건물 ID");
  if (b.buildings.length >= b.slots) throw new Error("건물 슬롯이 가득 참");
  if (b.buildings.includes(buildingId)) throw new Error("이미 건설된 건물");
  const payer = payerCharId ? world.characters[payerCharId] : null;
  if (payer) {
    if (payer.gold < def.cost) throw new Error("크라운 부족");
    payer.gold -= def.cost;
  }
  b.buildings.push(buildingId);
  const county = world.counties[b.countyId];
  if (county) recalcCountyEconomy(world, county);
  return { barony: b, building: def };
}
