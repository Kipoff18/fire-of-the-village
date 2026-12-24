import {
  BUILDINGS,
  UNITS,
  UNIT_UPGRADE_EMBER,
  UNIT_UPGRADE_MS,
  GRID,
  RAID_COOLDOWN_MS,
  SHIELD_MS,
  goldCapacity,
  emberCapacity,
  hearthLevel,
  builderCount,
  barracksLevel,
  labLevel,
  countBuildings,
  maxBuildings,
  stealableLoot,
  armyCap,
} from "../shared/config.js";

export function tickPlayer(player, now = Date.now()) {
  if (!player) return player;

  for (const b of player.buildings) {
    if (b.upgradeFinishAt && b.upgradeFinishAt <= now) {
      if (b.constructing) {
        b.level = 1;
        b.constructing = false;
      } else {
        b.level += 1;
      }
      b.upgradeFinishAt = null;
      b.lastTick = now;
    }
    const def = BUILDINGS[b.type];
    if (def?.perHour && !b.upgradeFinishAt) {
      const elapsedH = Math.max(0, (now - (b.lastTick || now)) / 3_600_000);
      const rate = def.perHour[b.level] || 0;
      const cap = def.storeCap[b.level] || 0;
      b.stored = Math.min(cap, (b.stored || 0) + elapsedH * rate);
      b.lastTick = now;
    } else {
      b.lastTick = now;
    }
  }

  if (player.labUpgrade && player.labUpgrade.finishAt <= now) {
    const u = player.labUpgrade.unit;
    player.unitLevels[u] = (player.unitLevels[u] || 1) + 1;
    player.labUpgrade = null;
  }

  const queue = player.trainQueue || [];
  while (queue.length && queue[0].finishAt <= now) {
    const job = queue.shift();
    player.army[job.unit] = (player.army[job.unit] || 0) + 1;
  }
  player.trainQueue = queue;

  player.gold = clamp(player.gold, 0, goldCapacity(player));
  player.embers = clamp(player.embers, 0, emberCapacity(player));
  return player;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

export function busyBuilders(player, now = Date.now()) {
  let n = player.buildings.filter((b) => b.upgradeFinishAt && b.upgradeFinishAt > now).length;
  if (player.pendingBuild && player.pendingBuild.finishAt > now) n += 1;
  return n;
}

export function collectBuilding(player, buildingId) {
  const b = player.buildings.find((x) => x.id === buildingId);
  if (!b) return { error: "Нет такой постройки" };
  const def = BUILDINGS[b.type];
  if (!def?.perHour) return { error: "Здесь нечего собирать" };
  const amount = Math.floor(b.stored || 0);
  if (amount <= 0) return { error: "Пусто. Подожди немного." };
  if (b.type === "mine") {
    const room = goldCapacity(player) - player.gold;
    const take = Math.min(amount, room);
    if (take <= 0) return { error: "Сокровищница забита" };
    player.gold += take;
    b.stored = amount - take;
  } else {
    const room = emberCapacity(player) - player.embers;
    const take = Math.min(amount, room);
    if (take <= 0) return { error: "Урна переполнена" };
    player.embers += take;
    b.stored = amount - take;
  }
  return { ok: true, amount: amount - Math.floor(b.stored || 0) };
}

export function collectAll(player) {
  let gold = 0;
  let embers = 0;
  for (const b of player.buildings) {
    const def = BUILDINGS[b.type];
    if (!def?.perHour) continue;
    const res = collectBuilding(player, b.id);
    if (res.ok) {
      if (b.type === "mine") gold += res.amount;
      else embers += res.amount;
    }
  }
  return { gold, embers };
}

export function startUpgrade(player, buildingId, now = Date.now()) {
  const b = player.buildings.find((x) => x.id === buildingId);
  if (!b) return { error: "Нет такой постройки" };
  const def = BUILDINGS[b.type];
  if (b.constructing || b.level < 1) return { error: "Ещё строится" };
  if (b.upgradeFinishAt) return { error: "Уже улучшается" };
  if (b.level >= def.maxLevel) return { error: "Максимальный уровень" };
  if (b.type !== "hearth" && b.level >= hearthLevel(player)) {
    return { error: "Сначала улучши Очаг" };
  }
  if (busyBuilders(player, now) >= builderCount(player)) {
    return { error: "Все строители заняты" };
  }
  const cost = def.upgradeGold[b.level];
  if (cost == null) return { error: "Нельзя улучшить" };
  if (player.gold < cost) return { error: "Не хватает золота" };
  player.gold -= cost;
  b.upgradeFinishAt = now + def.upgradeMs[b.level];
  b.stored = 0;
  return { ok: true, finishAt: b.upgradeFinishAt };
}

export function startBuild(player, type, x, y, newId, now = Date.now()) {
  const def = BUILDINGS[type];
  if (!def || type === "hearth") return { error: "Так построить нельзя" };
  if (hearthLevel(player) < def.unlocksAt) {
    return { error: `Нужен Очаг ${def.unlocksAt} уровня` };
  }
  if (countBuildings(player, type) >= maxBuildings(player, type)) {
    return { error: "Лимит таких построек" };
  }
  x = Number(x);
  y = Number(y);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= GRID || y >= GRID) {
    return { error: "Клетка вне острова" };
  }
  if (player.buildings.some((b) => b.x === x && b.y === y)) {
    return { error: "Клетка занята" };
  }
  if (busyBuilders(player, now) >= builderCount(player)) {
    return { error: "Все строители заняты" };
  }
  const cost = def.buildGold || 0;
  if (player.gold < cost) return { error: "Не хватает золота" };
  player.gold -= cost;
  const buildMs = Math.max(12_000, Math.floor((def.upgradeMs[1] || 20_000) * 0.6));
  player.buildings.push({
    id: newId,
    type,
    level: 0,
    x,
    y,
    stored: 0,
    lastTick: now,
    upgradeFinishAt: now + buildMs,
    constructing: true,
  });
  return { ok: true };
}

export function finishConstructFlags(player, now = Date.now()) {
  for (const b of player.buildings) {
    if (b.constructing && (!b.upgradeFinishAt || b.upgradeFinishAt <= now)) {
      b.constructing = false;
    }
  }
}

export function enqueueTrain(player, unit, count = 1, now = Date.now()) {
  const def = UNITS[unit];
  if (!def) return { error: "Нет такого войска" };
  count = Math.max(1, Math.min(20, Number(count) || 1));
  if (barracksLevel(player) < def.barracksMin) {
    return { error: `Нужны казармы ${def.barracksMin} ур.` };
  }
  const totalCost = def.cost * count;
  if (player.embers < totalCost) return { error: "Не хватает углей" };
  const armySize = Object.values(player.army).reduce((s, n) => s + n, 0);
  const queued = (player.trainQueue || []).length;
  if (armySize + queued + count > armyCap(player)) {
    return { error: "Армия слишком большая. Сходи в рейд." };
  }
  player.embers -= totalCost;
  player.trainQueue ||= [];
  let cursor = Math.max(now, player.trainQueue.at(-1)?.finishAt || now);
  for (let i = 0; i < count; i++) {
    cursor += def.trainMs;
    player.trainQueue.push({ unit, finishAt: cursor });
  }
  return { ok: true };
}

export function startUnitUpgrade(player, unit, now = Date.now()) {
  if (!UNITS[unit]) return { error: "Нет такого войска" };
  if (!labLevel(player)) return { error: "Сначала построй Горн" };
  if (player.labUpgrade) return { error: "Горн уже занят" };
  const lvl = player.unitLevels[unit] || 1;
  if (lvl >= labLevel(player)) return { error: "Сначала улучши Горн" };
  if (lvl >= 6) return { error: "Максимум для этого войска" };
  const cost = UNIT_UPGRADE_EMBER[unit][lvl];
  if (cost == null) return { error: "Нельзя улучшить" };
  if (player.embers < cost) return { error: "Не хватает углей" };
  player.embers -= cost;
  player.labUpgrade = { unit, finishAt: now + UNIT_UPGRADE_MS[lvl] };
  return { ok: true };
}

export function canRaid(attacker, defender, now = Date.now()) {
  if (attacker.id === defender.id) return "Нельзя напасть на себя";
  const left = RAID_COOLDOWN_MS - (now - (attacker.lastRaidAt || 0));
  if (attacker.lastRaidAt && left > 0) {
    return "Рейд ещё не готов";
  }
  if ((defender.shieldUntil || 0) > now) return "У игрока щит после налёта";
  const army = Object.values(attacker.army).reduce((s, n) => s + n, 0);
  if (army <= 0) return "Нет войск. Обучи их в казармах.";
  if (hearthLevel(attacker) < 1) return "Очаг слишком слаб";
  return null;
}

function unitStats(player, type) {
  const def = UNITS[type];
  const lvl = player.unitLevels?.[type] || 1;
  const m = 1 + (lvl - 1) * 0.12;
  return {
    type,
    hp: def.hp * m,
    maxHp: def.hp * m,
    dps: def.dps * m,
    speed: def.speed,
    emoji: def.emoji,
  };
}

export function simulateRaid(attacker, defender) {
  const cell = 48;
  const buildings = defender.buildings.map((b) => {
    const def = BUILDINGS[b.type];
    return {
      id: b.id,
      type: b.type,
      level: b.level,
      x: b.x * cell + cell / 2,
      y: b.y * cell + cell / 2,
      hp: (def.hp || 200) * b.level,
      maxHp: (def.hp || 200) * b.level,
      dps: Array.isArray(def.dps) ? def.dps[b.level] || 0 : 0,
      range: (def.range || 0) * cell,
      splash: !!def.splash,
      destroyed: false,
    };
  });

  const units = [];
  let uid = 0;
  const sides = [
    { x: 20, y: GRID * cell * 0.5 },
    { x: GRID * cell - 20, y: GRID * cell * 0.5 },
    { x: GRID * cell * 0.5, y: 20 },
    { x: GRID * cell * 0.5, y: GRID * cell - 20 },
  ];
  let si = 0;
  for (const [type, n] of Object.entries(attacker.army)) {
    for (let i = 0; i < n; i++) {
      const side = sides[si++ % sides.length];
      const jitter = () => (Math.random() - 0.5) * 36;
      units.push({
        id: uid++,
        ...unitStats(attacker, type),
        x: side.x + jitter(),
        y: side.y + jitter(),
        target: null,
        alive: true,
      });
    }
  }

  const snapshots = [];
  const tick = 120;
  let t = 0;
  const maxT = 26_000;

  const snap = () => {
    snapshots.push({
      t,
      units: units.map((u) => ({
        id: u.id,
        type: u.type,
        x: u.x,
        y: u.y,
        hp: u.hp,
        maxHp: u.maxHp,
        alive: u.alive,
        emoji: u.emoji,
      })),
      buildings: buildings.map((b) => ({
        id: b.id,
        type: b.type,
        x: b.x,
        y: b.y,
        hp: b.hp,
        maxHp: b.maxHp,
        destroyed: b.destroyed,
        level: b.level,
      })),
    });
  };
  snap();

  while (t < maxT) {
    t += tick;
    const aliveU = units.filter((u) => u.alive);
    const aliveB = buildings.filter((b) => !b.destroyed);
    if (!aliveU.length || !aliveB.length) break;

    for (const d of aliveB) {
      if (d.dps <= 0) continue;
      const inRange = aliveU.filter((u) => dist(u, d) <= d.range);
      if (!inRange.length) continue;
      inRange.sort((a, b) => dist(a, d) - dist(b, d));
      const dmg = d.dps * (tick / 1000);
      const hit = inRange.slice(0, d.splash ? 3 : 1);
      for (const u of hit) {
        u.hp -= dmg;
        if (u.hp <= 0) u.alive = false;
      }
    }

    for (const u of units.filter((x) => x.alive)) {
      if (!u.target || u.target.destroyed) {
        u.target = closest(u, buildings.filter((b) => !b.destroyed));
      }
      if (!u.target) continue;
      const d = dist(u, u.target);
      if (d < 22) {
        u.target.hp -= u.dps * (tick / 1000);
        if (u.target.hp <= 0) u.target.destroyed = true;
      } else {
        const sp = u.speed * 0.085 * tick;
        u.x += ((u.target.x - u.x) / d) * sp;
        u.y += ((u.target.y - u.y) / d) * sp;
      }
    }

    if (t % 240 === 0) snap();
  }
  snap();

  const total = buildings.length;
  const destroyed = buildings.filter((b) => b.destroyed).length;
  const destruction = total ? destroyed / total : 0;
  const hearthDown = buildings.some((b) => b.type === "hearth" && b.destroyed);
  let stars = 0;
  if (destruction >= 0.5) stars += 1;
  if (hearthDown) stars += 1;
  if (destruction >= 0.99) stars += 1;
  stars = Math.min(3, stars);

  const loot = stealableLoot(defender);
  const factor = stars === 0 ? (destruction > 0.04 ? 0.1 : 0) : 0.38 + stars * 0.18;
  const goldStolen = Math.floor(loot.gold * factor);
  const embersStolen = Math.floor(loot.embers * factor);

  return {
    snapshots,
    duration: t,
    destruction,
    stars,
    goldStolen,
    embersStolen,
    hearthDown,
    unitsLeft: units.filter((u) => u.alive).length,
    unitsSent: units.length,
  };
}

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function closest(u, list) {
  let best = null;
  let bestD = Infinity;
  for (const b of list) {
    const d = dist(u, b);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function applyRaid(attacker, defender, result, now = Date.now()) {
  let goldNeed = result.goldStolen;
  let emberNeed = result.embersStolen;
  for (const b of defender.buildings) {
    if (b.type === "mine") {
      const take = Math.min(b.stored || 0, goldNeed);
      b.stored = (b.stored || 0) - take;
      goldNeed -= take;
    }
    if (b.type === "altar") {
      const take = Math.min(b.stored || 0, emberNeed);
      b.stored = (b.stored || 0) - take;
      emberNeed -= take;
    }
  }
  const goldFromWallet = Math.min(defender.gold, goldNeed);
  const embersFromWallet = Math.min(defender.embers, emberNeed);
  defender.gold -= goldFromWallet;
  defender.embers -= embersFromWallet;
  const gold = result.goldStolen - goldNeed + goldFromWallet;
  const embers = result.embersStolen - emberNeed + embersFromWallet;
  attacker.gold = Math.min(goldCapacity(attacker), attacker.gold + gold);
  attacker.embers = Math.min(emberCapacity(attacker), attacker.embers + embers);

  const trophyMap = { 0: [-4, 2], 1: [6, -4], 2: [11, -7], 3: [16, -11] };
  const [plus, minus] = trophyMap[result.stars] || [0, 0];
  attacker.trophies = Math.max(0, attacker.trophies + plus);
  defender.trophies = Math.max(0, defender.trophies + minus);

  attacker.army = { scout: 0, warrior: 0, archer: 0, berserker: 0, golem: 0 };
  attacker.lastRaidAt = now;
  defender.shieldUntil = now + SHIELD_MS;
  defender.lastAttackedBy = attacker.nickname;
  defender.lastAttackedAt = now;

  return { gold, embers, trophies: plus };
}

export function sanitizeNickname(raw) {
  const name = String(raw || "")
    .replace(/\s+/g, " ")
    .trim();
  if (name.length < 2 || name.length > 16) return null;
  if (!/^[\p{L}\p{N} _-]+$/u.test(name)) return null;
  return name;
}
