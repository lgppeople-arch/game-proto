import React from "react";
import {
  GiBroadsword,
  GiBattleAxe,
  GiSpearFeather,
  GiCrossbow,
  GiMaceHead,
  GiCrystalWand,
  GiFireball,
  GiFlameSpin,
  GiShieldReflect,
  GiSkullCrack,
  GiSunRadiations,
  GiCursedStar,
  GiVisoredHelm,
  GiBreastplate,
  GiRoundShield,
  GiGemPendant,
  GiCrown,
  GiCrownCoin,
  GiBullseye,
  GiCampfire,
  GiScrollUnfurled,
  GiBookCover,
  GiCrossedSwords,
  GiSpikedArmor,
  GiVampireDracula,
  GiGhost,
  GiHeartPlus,
  GiLightningTrio,
  GiEnrage,
  GiIronMask,
  GiFireZone,
  GiRunningNinja,
  GiFootsteps,
  GiShield,
  GiSwordsPower,
  GiHealthPotion,
  GiAnvilImpact,
  GiCoins,
  GiFlagObjective,
  GiSparkSpirit,
  GiBowArrow,
} from "react-icons/gi";

export const UI_ICONS = {
  crown: GiCrown,
  coins: GiCoins,
  crownCoin: GiCrownCoin,
  campfire: GiCampfire,
  anvil: GiAnvilImpact,
  potion: GiHealthPotion,
  scroll: GiScrollUnfurled,
  book: GiBookCover,
  crossedSwords: GiCrossedSwords,
  swordsPower: GiSwordsPower,
  bullseye: GiBullseye,
  flag: GiFlagObjective,
  shield: GiShield,
  spark: GiSparkSpirit,
};

const WEAPON_ICON_MAP = {
  sword: GiBroadsword,
  axe: GiBattleAxe,
  spear: GiSpearFeather,
  bow: GiBowArrow,
  mace: GiMaceHead,
  staff: GiCrystalWand,
};

export function WeaponIcon({ weapon, size = 16, color }) {
  const Comp = WEAPON_ICON_MAP[weapon] || GiBroadsword;
  return <Comp size={size} color={color} />;
}

export function CardArtIcon({ card, size = 24 }) {
  if (!card) return <GiBroadsword size={size} color="#f7d683" />;
  if (card.kind === "curse") return <GiCursedStar size={size} color="#c98fff" />;
  if (card.aoe === "blast") return <GiFireball size={size} color="#ff9642" />;
  if (card.aoe === "nova") return <GiSunRadiations size={size} color="#ffd56b" />;
  if (card.aoe === "cleave" || card.aoe === "line") return <GiFlameSpin size={size} color="#ff853b" />;
  if (card.kind === "buff") {
    if (card.allies?.heal || card.self?.heal) return <GiSunRadiations size={size} color="#8ff5b0" />;
    return <GiShieldReflect size={size} color="#76e3c2" />;
  }
  if (card.moraleDmg) return <GiSkullCrack size={size} color="#d48cff" />;
  const Comp = WEAPON_ICON_MAP[card.weapon] || GiCrossedSwords;
  return <Comp size={size} color={card.upgraded ? "#ffe89e" : "#f0c878"} />;
}

const SLOT_ICON_MAP = {
  head: GiVisoredHelm,
  body: GiBreastplate,
  offhand: GiRoundShield,
  relic: GiGemPendant,
};

export function SlotIcon({ slot, size = 16, color = "#e6c37a" }) {
  const Comp = SLOT_ICON_MAP[slot] || GiGemPendant;
  return <Comp size={size} color={color} style={{ flexShrink: 0 }} />;
}

const AFFIX_ICON_MAP = {
  frenzied: GiEnrage,
  ironclad: GiIronMask,
  vampiric: GiVampireDracula,
  fireEnchanted: GiFireZone,
  swift: GiLightningTrio,
  dreadAura: GiGhost,
  regenerating: GiHeartPlus,
  thorns: GiSpikedArmor,
};

export function AffixIcon({ affixKey, size = 13, color }) {
  const Comp = AFFIX_ICON_MAP[affixKey] || GiSkullCrack;
  return <Comp size={size} color={color} style={{ verticalAlign: "-2px", marginRight: 3 }} />;
}

const INTENT_ICON_MAP = {
  aoe: GiFireball,
  dread: GiSkullCrack,
  attack: GiCrossedSwords,
  buff: GiShield,
  move: GiFootsteps,
  flee: GiRunningNinja,
};

export function IntentIcon({ kind, size = 13, color }) {
  const Comp = INTENT_ICON_MAP[kind] || GiCrossedSwords;
  return <Comp size={size} color={color} style={{ verticalAlign: "-2px", marginRight: 3 }} />;
}
