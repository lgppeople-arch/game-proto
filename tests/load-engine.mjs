import { GAME_DATA } from "../src/data/gameData.js";
import { Engine } from "../src/engine/engine.js";

export function loadEngine() {
  return { DATA: GAME_DATA, Engine };
}
