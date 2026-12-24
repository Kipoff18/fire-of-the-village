export const GAME_NAME = "Огнище";
export const GRID = 7;
export const RAID_COOLDOWN_MS = 2.5 * 60 * 60 * 1000;
export const SHIELD_MS = 60 * 60 * 1000;
export const HEARTBEAT_MS = 20_000;
export const BUILDERS_BASE = 1;

export const RESOURCES = {
  gold: { name: "Золото", icon: "◆" },
  embers: { name: "Угли", icon: "✦" },
};

export const UNITS = {
  scout: {
    name: "Лазутчик",
    hint: "Быстрый и дешёвый",
    cost: 25,
    hp: 45,
    dps: 9,
    speed: 3.2,
    trainMs: 8_000,
    barracksMin: 1,
    emoji: "🗡️",
  },
  warrior: {
    name: "Воин",
    hint: "Держит удар",
    cost: 60,
    hp: 140,
    dps: 16,
    speed: 2.1,
    trainMs: 16_000,
    barracksMin: 1,
    emoji: "🛡️",
  },
  archer: {
    name: "Лучник",
    hint: "Бьёт с дистанции",
    cost: 50,
    hp: 55,
    dps: 24,
    speed: 2.5,
    trainMs: 14_000,
    barracksMin: 2,
    emoji: "🏹",
  },
  berserker: {
    name: "Берсерк",
    hint: "Ломает стены",
    cost: 180,
    hp: 320,
    dps: 32,
    speed: 1.8,
    trainMs: 32_000,
    barracksMin: 4,
    emoji: "🪓",
  },
  golem: {
    name: "Угольный голем",
    hint: "Живая крепость",
    cost: 420,
    hp: 780,
    dps: 42,
    speed: 1.15,
    trainMs: 55_000,
    barracksMin: 6,
    emoji: "🗿",
  },
};

export const BUILDINGS = {
  hearth: {
    name: "Очаг",
    role: "Главное здание. Повышает лимит построек и открывает улучшения.",
    emoji: "🔥",
    maxLevel: 8,
    unique: true,
    size: 1,
    hp: 520,
    upgradeGold: [0, 400, 1200, 3500, 8000, 16000, 28000, 45000],
    upgradeMs: [0, 25_000, 90_000, 240_000, 600_000, 1_200_000, 2_400_000, 4_800_000],
    unlocksAt: 1,
  },
  mine: {
    name: "Шахта",
    role: "Добывает золото, даже когда ты офлайн.",
    emoji: "⛏️",
    maxLevel: 8,
    unique: false,
    hp: 280,
    perHour: [0, 220, 400, 650, 950, 1300, 1750, 2300, 3000],
    storeCap: [0, 400, 800, 1400, 2200, 3200, 4500, 6000, 8000],
    buildGold: 150,
    upgradeGold: [0, 200, 500, 1100, 2200, 4000, 7000, 11000],
    upgradeMs: [0, 20_000, 60_000, 150_000, 360_000, 720_000, 1_500_000, 2_800_000],
    unlocksAt: 1,
    maxCount: [0, 1, 1, 2, 2, 3, 3, 4, 4],
  },
  altar: {
    name: "Алтарь углей",
    role: "Копит угли для армии.",
    emoji: "🕯️",
    maxLevel: 8,
    unique: false,
    hp: 260,
    perHour: [0, 180, 320, 520, 780, 1100, 1500, 2000, 2600],
    storeCap: [0, 350, 700, 1200, 1900, 2800, 3900, 5200, 7000],
    buildGold: 150,
    upgradeGold: [0, 200, 500, 1100, 2200, 4000, 7000, 11000],
    upgradeMs: [0, 20_000, 60_000, 150_000, 360_000, 720_000, 1_500_000, 2_800_000],
    unlocksAt: 1,
    maxCount: [0, 1, 1, 2, 2, 3, 3, 4, 4],
  },
  goldStore: {
    name: "Сокровищница",
    role: "Хранит золото и прячет часть добычи от рейдов.",
    emoji: "🏦",
    maxLevel: 8,
    unique: false,
    hp: 420,
    capacity: [0, 2500, 5000, 9000, 15000, 24000, 36000, 52000, 75000],
    protect: [0, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.55],
    buildGold: 400,
    upgradeGold: [0, 350, 900, 1800, 3500, 6500, 11000, 18000],
    upgradeMs: [0, 30_000, 80_000, 200_000, 480_000, 900_000, 1_800_000, 3_200_000],
    unlocksAt: 2,
    maxCount: [0, 0, 1, 1, 1, 2, 2, 2, 2],
  },
  emberStore: {
    name: "Урна углей",
    role: "Хранит угли и защищает их от воров.",
    emoji: "🪔",
    maxLevel: 8,
    unique: false,
    hp: 400,
    capacity: [0, 2000, 4000, 7500, 12000, 19000, 28000, 42000, 60000],
    protect: [0, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48, 0.55],
    buildGold: 400,
    upgradeGold: [0, 350, 900, 1800, 3500, 6500, 11000, 18000],
    upgradeMs: [0, 30_000, 80_000, 200_000, 480_000, 900_000, 1_800_000, 3_200_000],
    unlocksAt: 2,
    maxCount: [0, 0, 1, 1, 1, 2, 2, 2, 2],
  },
  barracks: {
    name: "Казармы",
    role: "Обучает воинов. Уровень открывает новые типы войск.",
    emoji: "⛺",
    maxLevel: 8,
    unique: true,
    hp: 360,
    buildGold: 250,
    upgradeGold: [0, 300, 800, 1700, 3200, 6000, 10000, 16000],
    upgradeMs: [0, 25_000, 70_000, 180_000, 420_000, 840_000, 1_600_000, 3_000_000],
    unlocksAt: 1,
    maxCount: [0, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  tower: {
    name: "Сторожка",
    role: "Стреляет по врагам во время рейда.",
    emoji: "🗼",
    maxLevel: 8,
    unique: false,
    hp: 480,
    dps: [0, 14, 18, 24, 31, 40, 50, 62, 76],
    range: 3.2,
    buildGold: 500,
    upgradeGold: [0, 450, 1000, 2100, 4000, 7500, 12000, 19000],
    upgradeMs: [0, 35_000, 90_000, 220_000, 500_000, 1_000_000, 2_000_000, 3_600_000],
    unlocksAt: 2,
    maxCount: [0, 0, 1, 1, 2, 2, 3, 3, 3],
  },
  catapult: {
    name: "Катапульта",
    role: "Дальнобойная защита с разбросом.",
    emoji: "🪨",
    maxLevel: 8,
    unique: false,
    hp: 400,
    dps: [0, 22, 28, 36, 46, 58, 72, 88, 108],
    range: 4.2,
    splash: true,
    buildGold: 900,
    upgradeGold: [0, 700, 1500, 3000, 5500, 9500, 15000, 24000],
    upgradeMs: [0, 50_000, 120_000, 280_000, 620_000, 1_200_000, 2_200_000, 4_000_000],
    unlocksAt: 4,
    maxCount: [0, 0, 0, 0, 1, 1, 2, 2, 2],
  },
  wall: {
    name: "Частокол",
    role: "Задерживает войска, пока они ломают дерево.",
    emoji: "🪵",
    maxLevel: 8,
    unique: false,
    hp: 220,
    buildGold: 80,
    upgradeGold: [0, 120, 250, 500, 900, 1600, 2800, 4500],
    upgradeMs: [0, 8_000, 20_000, 45_000, 90_000, 180_000, 360_000, 720_000],
    unlocksAt: 2,
    maxCount: [0, 0, 8, 12, 16, 20, 24, 28, 32],
  },
  lab: {
    name: "Горн",
    role: "Улучшает войска: больше здоровья и урона.",
    emoji: "⚒️",
    maxLevel: 8,
    unique: true,
    hp: 340,
    buildGold: 700,
    upgradeGold: [0, 600, 1400, 2800, 5000, 8500, 14000, 22000],
    upgradeMs: [0, 40_000, 100_000, 240_000, 540_000, 1_100_000, 2_000_000, 3_600_000],
    unlocksAt: 3,
    maxCount: [0, 0, 0, 1, 1, 1, 1, 1, 1],
  },
};

export const UNIT_UPGRADE_EMBER = {
  scout: [0, 200, 500, 1100, 2200, 4000],
  warrior: [0, 280, 700, 1500, 3000, 5500],
  archer: [0, 260, 650, 1400, 2800, 5200],
  berserker: [0, 500, 1200, 2500, 4800, 8000],
  golem: [0, 800, 1800, 3600, 6500, 11000],
};

export const UNIT_UPGRADE_MS = [0, 40_000, 90_000, 200_000, 450_000, 900_000];

export function hearthLevel(player) {
  const h = player.buildings.find((b) => b.type === "hearth");
  return h?.level || 1;
}

export function builderCount(player) {
  return hearthLevel(player) >= 3 ? 2 : BUILDERS_BASE;
}

export function goldCapacity(player) {
  let cap = 1500 + hearthLevel(player) * 400;
  for (const b of player.buildings) {
    if (b.type === "goldStore") cap += BUILDINGS.goldStore.capacity[b.level] || 0;
  }
  return cap;
}

export function emberCapacity(player) {
  let cap = 1200 + hearthLevel(player) * 350;
  for (const b of player.buildings) {
    if (b.type === "emberStore") cap += BUILDINGS.emberStore.capacity[b.level] || 0;
  }
  return cap;
}

export function protectionFactor(player, kind) {
  const type = kind === "gold" ? "goldStore" : "emberStore";
  let p = 0.08;
  for (const b of player.buildings) {
    if (b.type === type) p = Math.max(p, BUILDINGS[type].protect[b.level] || 0);
  }
  const walls = player.buildings.filter((b) => b.type === "wall").length;
  p += Math.min(0.12, walls * 0.004);
  return Math.min(0.7, p);
}

export function barracksLevel(player) {
  return player.buildings.find((b) => b.type === "barracks")?.level || 0;
}

export function armyCap(player) {
  return 15 + barracksLevel(player) * 6 + hearthLevel(player) * 2;
}

export function labLevel(player) {
  return player.buildings.find((b) => b.type === "lab")?.level || 0;
}

export function countBuildings(player, type) {
  return player.buildings.filter((b) => b.type === type).length;
}

export function maxBuildings(player, type) {
  const def = BUILDINGS[type];
  if (!def.maxCount) return def.unique ? 1 : 99;
  return def.maxCount[hearthLevel(player)] || 0;
}

export function armyPower(player) {
  let p = 0;
  for (const [id, unit] of Object.entries(UNITS)) {
    const n = player.army?.[id] || 0;
    const lvl = player.unitLevels?.[id] || 1;
    const m = 1 + (lvl - 1) * 0.12;
    p += n * (unit.hp + unit.dps * 8) * m;
  }
  return p;
}

export function defensePower(player) {
  let p = 0;
  for (const b of player.buildings) {
    const def = BUILDINGS[b.type];
    if (!def) continue;
    const hp = (def.hp || 200) * b.level;
    const dps = Array.isArray(def.dps) ? def.dps[b.level] || 0 : 0;
    p += hp + dps * 14;
  }
  return p;
}

export function stealableLoot(player) {
  const goldStored = player.buildings
    .filter((b) => b.type === "mine")
    .reduce((s, b) => s + (b.stored || 0), 0);
  const emberStored = player.buildings
    .filter((b) => b.type === "altar")
    .reduce((s, b) => s + (b.stored || 0), 0);
  const gold = Math.floor(
    goldStored * 0.5 + player.gold * (1 - protectionFactor(player, "gold")) * 0.28
  );
  const embers = Math.floor(
    emberStored * 0.5 + player.embers * (1 - protectionFactor(player, "embers")) * 0.28
  );
  return { gold, embers };
}

export function formatDuration(ms) {
  if (ms <= 0) return "готово";
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}ч ${m}м`;
  if (m > 0) return `${m}м ${sec}с`;
  return `${sec}с`;
}

export function publicPlayer(p, now = Date.now()) {
  const loot = stealableLoot(p);
  return {
    id: p.id,
    nickname: p.nickname,
    hearth: hearthLevel(p),
    trophies: p.trophies,
    online: now - p.lastSeenAt < 45_000,
    shieldUntil: p.shieldUntil || 0,
    lastRaidAt: p.lastRaidAt || 0,
    loot,
    armyPower: armyPower(p),
    defensePower: defensePower(p),
  };
}

export function starterBuildings() {
  return [
    { id: "b-hearth", type: "hearth", level: 1, x: 3, y: 3, stored: 0, lastTick: Date.now() },
    { id: "b-mine", type: "mine", level: 1, x: 2, y: 3, stored: 40, lastTick: Date.now() },
    { id: "b-altar", type: "altar", level: 1, x: 4, y: 3, stored: 30, lastTick: Date.now() },
    { id: "b-barracks", type: "barracks", level: 1, x: 3, y: 4, stored: 0, lastTick: Date.now() },
  ];
}
