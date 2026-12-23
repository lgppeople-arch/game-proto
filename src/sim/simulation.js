// Top-level 5x Grand-Strategy Simulation Facade (Headless, Worker-ready, Bookmark-driven)
import { createRng } from "./rng.js";
import { BOOKMARKS } from "./bookmarks.js";
import { generateContinent, BUILDINGS, TRADE_GOODS } from "./worldGen.js";
import { populateCharacters, tickAnnualDemographics, promoteHeroToLord, killAndSucceed } from "./characters.js";
import { tickMonthlyEconomy, constructBuilding } from "./economy.js";
import { initPolitics, tickMonthlyPolitics, startScheme, pledgeCrusade, declareWar } from "./politics.js";
import { initArmies, tickArmies } from "./armies.js";

export function createWorld({ seed = 1001, bookmarkId = "dawn_360" } = {}) {
  const bookmark = BOOKMARKS[bookmarkId] || BOOKMARKS.dawn_360;
  const rng = createRng(seed);
  const geo = generateContinent(rng, bookmark);

  const world = Object.assign(geo, {
    seed,
    bookmarkId: bookmark.id,
    bookmarkName: bookmark.name,
    year: bookmark.startYear,
    month: 1,
    dayOfMonth: 1,
    day: 1,
    chronicle: [{ day: 1, year: bookmark.startYear, month: 1, text: `[${bookmark.name}] 대륙 연대기 개막.` }],
    _rng: rng
  });

  populateCharacters(rng, world);
  initPolitics(world, bookmark);
  initArmies(rng, world);
  tickMonthlyEconomy(world); // Initial economic baseline
  return world;
}

export function stepDay(world) {
  const rng = world._rng;
  world.day += 1;
  world.dayOfMonth += 1;

  // Army movement & sieges every 5 days
  tickArmies(rng, world);

  // Monthly tick (every 30 days)
  if (world.dayOfMonth > 30) {
    world.dayOfMonth = 1;
    world.month += 1;
    tickMonthlyEconomy(world);
    tickMonthlyPolitics(rng, world);

    // Annual tick (every 12 months)
    if (world.month > 12) {
      world.month = 1;
      world.year += 1;
      tickAnnualDemographics(rng, world);
    }
  }
  return world;
}

export function stepDays(world, days) {
  for (let i = 0; i < days; i++) stepDay(world);
  return world;
}

export function getWorldSummary(world) {
  const chars = Object.values(world.characters);
  const living = chars.filter((c) => c.alive).length;
  return {
    bookmarkId: world.bookmarkId,
    bookmarkName: world.bookmarkName,
    date: `${world.year}년 ${world.month}월 ${world.dayOfMonth}일 (제 ${world.day}일)`,
    factions: Object.keys(world.factions).length,
    duchies: Object.keys(world.duchies).length,
    counties: Object.keys(world.counties).length,
    baronies: Object.keys(world.baronies).length,
    buildingsCatalog: Object.keys(BUILDINGS).length,
    tradeGoodsCatalog: TRADE_GOODS.length,
    dynasties: Object.keys(world.dynasties).length,
    totalCharacters: chars.length,
    livingCharacters: living,
    heroCaptains: world.heroCaptainIds.length,
    armies: world.armies.length,
    crusadePhase: world.crusade.phase,
    stats: Object.assign({}, world.stats)
  };
}

export {
  BOOKMARKS,
  BUILDINGS,
  TRADE_GOODS,
  promoteHeroToLord,
  killAndSucceed,
  constructBuilding,
  startScheme,
  pledgeCrusade,
  declareWar
};
