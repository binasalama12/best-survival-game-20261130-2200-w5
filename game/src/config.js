export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2560;
export const WORLD_H = 1440;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;

export const DAY_SECONDS = 150;
export const DUSK_SECONDS = 30;
export const NIGHT_SECONDS = 90;
export const CYCLE_SECONDS = DAY_SECONDS + DUSK_SECONDS + NIGHT_SECONDS;

export const HUNGER_DRAIN_PER_SECOND = 100 / 240;
export const STARVE_HP_PER_SECOND = 2;
export const EAT_HUNGER_GAIN = 38;

export const GATHER_RANGE = 46;
export const GATHER_SECONDS = 0.55;
export const BANANA_REGROW_SECONDS = 35;

export const SWING_SECONDS = 0.28;
export const SWING_RANGE = 74;
export const SWING_DAMAGE = 12;

export const THORN_HP = 45;
export const THORN_SPEED = 105;
export const THORN_DAMAGE = 12;
export const THORN_HIT_EVERY = 0.8;
export const THORN_SEEK_RANGE = 480;

export const FIRE_LIGHT_RADIUS = 195;
export const FIRE_KEEP_AWAY = 70;
export const FIRE_HEAL_RADIUS = 95;
export const PLATFORM_SAFE_RADIUS = 135;

export const NODE_COUNTS = { kapok: 26, stone: 20, banana: 18 };

export const BUILD_COSTS = {
  fire: { wood: 5, stone: 3, label: "Fire Ring" },
  barricade: { wood: 2, stone: 0, label: "Thorn Barricade" },
  platform: { wood: 12, stone: 8, label: "Canopy Platform" },
  machete: { wood: 3, stone: 2, label: "Stone Machete" },
};

export const PALETTE = {
  ground: "#2f5d33",
  undergrowth: "#244a29",
  canopy: "#1e4023",
  canopyLight: "#356b3c",
  skyDay: "#9fc98f",
  skyDusk: "#5d6e46",
  skyNight: "#08130c",
  fire: "#ffb347",
  fireCore: "#fff0b0",
  trunk: "#5a4630",
  stone: "#9aa39c",
  stoneDark: "#6f7a72",
  banana: "#f2d24b",
  leaf: "#3f8a46",
  thornBody: "#b06a2e",
  thornStripe: "#3a2415",
  poncho: "#4f9e4d",
  ponchoDark: "#357035",
  skin: "#d9a06b",
  shade: "rgba(8,24,12,0.42)",
};

export const NAMES = {
  title: "Thornwood Deep",
  hero: "Ilya",
  wood: "Hardwood",
  stone: "Stone",
  food: "Bananas",
  creature: "Thornback",
};
