import express from "express";
import cors from "cors";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import { randomUUID } from "crypto";
import { loadWorld, scheduleSave, newBuildingId } from "./store.js";
import {
  tickPlayer,
  collectBuilding,
  collectAll,
  startUpgrade,
  startBuild,
  finishConstructFlags,
  enqueueTrain,
  startUnitUpgrade,
  canRaid,
  simulateRaid,
  applyRaid,
  sanitizeNickname,
  busyBuilders,
} from "./engine.js";
import os from "os";
import {
  publicPlayer,
  starterBuildings,
  RAID_COOLDOWN_MS,
  GRID,
  goldCapacity,
  emberCapacity,
  armyPower,
  stealableLoot,
  armyCap,
  builderCount,
} from "../shared/config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const world = loadWorld();

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });

app.use(cors({ origin: true }));
app.use(express.json({ limit: "200kb" }));
app.use("/shared", express.static(path.join(__dirname, "..", "shared")));
app.use(express.static(path.join(__dirname, "..", "client")));

function playerByDevice(deviceId) {
  return Object.values(world.players).find((p) => p.deviceId === deviceId);
}

function auth(req, res, next) {
  const deviceId = String(req.headers["x-device-id"] || "");
  if (!deviceId) return res.status(401).json({ error: "Нет устройства" });
  const player = playerByDevice(deviceId);
  if (!player) return res.status(401).json({ error: "Сначала войди" });
  tickPlayer(player);
  finishConstructFlags(player);
  player.lastSeenAt = Date.now();
  req.player = player;
  scheduleSave(world);
  next();
}

function snapshot(player) {
  tickPlayer(player);
  finishConstructFlags(player);
  const now = Date.now();
  return {
    me: {
      id: player.id,
      nickname: player.nickname,
      gold: Math.floor(player.gold),
      embers: Math.floor(player.embers),
      goldCap: goldCapacity(player),
      emberCap: emberCapacity(player),
      trophies: player.trophies,
      buildings: player.buildings,
      army: player.army,
      unitLevels: player.unitLevels,
      trainQueue: player.trainQueue,
      labUpgrade: player.labUpgrade,
      lastRaidAt: player.lastRaidAt || 0,
      shieldUntil: player.shieldUntil || 0,
      raidCooldownMs: RAID_COOLDOWN_MS,
      raidReadyAt: (player.lastRaidAt || 0) + RAID_COOLDOWN_MS,
      recoveryCode: player.recoveryCode,
      armyCap: armyCap(player),
      builders: {
        busy: busyBuilders(player),
        total: builderCount(player),
      },
    },
    players: Object.values(world.players)
      .filter((p) => p.id !== player.id)
      .map((p) => {
        tickPlayer(p);
        return publicPlayer(p, now);
      })
      .sort((a, b) => b.trophies - a.trophies),
    raids: world.raids
      .filter((r) => r.attackerId === player.id || r.defenderId === player.id)
      .slice(0, 30),
    now,
    grid: GRID,
  };
}

function emitWorld() {
  io.emit("pulse", { at: Date.now(), count: Object.keys(world.players).length });
}

app.post("/api/register", (req, res) => {
  const deviceId = String(req.body.deviceId || "");
  const nickname = sanitizeNickname(req.body.nickname);
  if (!deviceId || deviceId.length < 8) {
    return res.status(400).json({ error: "Сломанный идентификатор устройства" });
  }
  if (!nickname) {
    return res.status(400).json({ error: "Ник 2–16 символов: буквы, цифры, пробел" });
  }

  const existing = playerByDevice(deviceId);
  if (existing) {
    existing.lastSeenAt = Date.now();
    scheduleSave(world);
    return res.json({ ok: true, ...snapshot(existing) });
  }

  const taken = Object.values(world.players).some(
    (p) => p.nickname.toLowerCase() === nickname.toLowerCase()
  );
  if (taken) return res.status(409).json({ error: "Такой ник уже занят" });

  const player = {
    id: randomUUID(),
    deviceId,
    nickname,
    recoveryCode: String(Math.floor(100000 + Math.random() * 900000)),
    gold: 700,
    embers: 420,
    trophies: 0,
    buildings: starterBuildings(),
    army: { scout: 4, warrior: 2, archer: 0, berserker: 0, golem: 0 },
    unitLevels: { scout: 1, warrior: 1, archer: 1, berserker: 1, golem: 1 },
    trainQueue: [],
    labUpgrade: null,
    lastRaidAt: 0,
    shieldUntil: 0,
    lastSeenAt: Date.now(),
    createdAt: Date.now(),
  };
  world.players[player.id] = player;
  scheduleSave(world);
  emitWorld();
  res.json({ ok: true, ...snapshot(player) });
});

app.post("/api/recover", (req, res) => {
  const nickname = sanitizeNickname(req.body.nickname);
  const recoveryCode = String(req.body.recoveryCode || "").trim();
  const deviceId = String(req.body.deviceId || "");
  const player = Object.values(world.players).find(
    (p) => p.nickname.toLowerCase() === nickname?.toLowerCase() && p.recoveryCode === recoveryCode
  );
  if (!player) return res.status(404).json({ error: "Неверный ник или код" });
  player.deviceId = deviceId;
  player.lastSeenAt = Date.now();
  scheduleSave(world);
  res.json({ ok: true, ...snapshot(player) });
});

app.get("/api/state", auth, (req, res) => {
  res.json(snapshot(req.player));
});

app.post("/api/heartbeat", auth, (req, res) => {
  res.json({ ok: true, now: Date.now() });
});

app.post("/api/collect", auth, (req, res) => {
  const result = req.body.all ? collectAll(req.player) : collectBuilding(req.player, req.body.buildingId);
  if (result.error) return res.status(400).json(result);
  scheduleSave(world);
  res.json({ ...result, ...snapshot(req.player) });
});

app.post("/api/upgrade", auth, (req, res) => {
  const result = startUpgrade(req.player, req.body.buildingId);
  if (result.error) return res.status(400).json(result);
  scheduleSave(world);
  res.json({ ...result, ...snapshot(req.player) });
});

app.post("/api/build", auth, (req, res) => {
  const result = startBuild(
    req.player,
    req.body.type,
    req.body.x,
    req.body.y,
    newBuildingId(world)
  );
  if (result.error) return res.status(400).json(result);
  scheduleSave(world);
  res.json({ ...result, ...snapshot(req.player) });
});

app.post("/api/train", auth, (req, res) => {
  const result = enqueueTrain(req.player, req.body.unit, req.body.count);
  if (result.error) return res.status(400).json(result);
  scheduleSave(world);
  res.json({ ...result, ...snapshot(req.player) });
});

app.post("/api/lab", auth, (req, res) => {
  const result = startUnitUpgrade(req.player, req.body.unit);
  if (result.error) return res.status(400).json(result);
  scheduleSave(world);
  res.json({ ...result, ...snapshot(req.player) });
});

app.get("/api/players/:id", auth, (req, res) => {
  const other = world.players[req.params.id];
  if (!other) return res.status(404).json({ error: "Игрок не найден" });
  tickPlayer(other);
  const now = Date.now();
  res.json({
    player: publicPlayer(other, now),
    buildings: other.buildings.map((b) => ({
      id: b.id,
      type: b.type,
      level: b.level,
      x: b.x,
      y: b.y,
    })),
    loot: stealableLoot(other),
    blocked: canRaid(req.player, other, now),
    myArmy: req.player.army,
    myPower: armyPower(req.player),
  });
});

app.post("/api/raid/:id", auth, (req, res) => {
  const defender = world.players[req.params.id];
  if (!defender) return res.status(404).json({ error: "Игрок не найден" });
  tickPlayer(defender);
  const now = Date.now();
  const blocked = canRaid(req.player, defender, now);
  if (blocked) return res.status(400).json({ error: blocked });

  const armyBefore = { ...req.player.army };
  const sim = simulateRaid(req.player, defender);
  const transferred = applyRaid(req.player, defender, sim, now);
  const raid = {
    id: randomUUID(),
    at: now,
    attackerId: req.player.id,
    defenderId: defender.id,
    attacker: req.player.nickname,
    defender: defender.nickname,
    stars: sim.stars,
    destruction: sim.destruction,
    gold: transferred.gold,
    embers: transferred.embers,
    trophies: transferred.trophies,
  };
  world.raids.unshift(raid);
  world.raids = world.raids.slice(0, 200);
  scheduleSave(world);
  emitWorld();
  io.emit("raid", { attacker: raid.attacker, defender: raid.defender, stars: raid.stars });
  res.json({
    ok: true,
    raid,
    replay: {
      snapshots: sim.snapshots,
      duration: sim.duration,
      stars: sim.stars,
      destruction: sim.destruction,
      gold: transferred.gold,
      embers: transferred.embers,
      trophies: transferred.trophies,
      armyBefore,
      unitsLeft: sim.unitsLeft,
      unitsSent: sim.unitsSent,
      defenderName: defender.nickname,
    },
    ...snapshot(req.player),
  });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, players: Object.keys(world.players).length, name: "Огнище" });
});

io.on("connection", (socket) => {
  socket.emit("hello", { players: Object.keys(world.players).length });
});

function lanIPs() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) {
      if (n.family === "IPv4" && !n.internal) ips.push(n.address);
    }
  }
  return ips;
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Огнище горит на http://localhost:${PORT}`);
  for (const ip of lanIPs()) {
    console.log(`Телефоны в Wi‑Fi: http://${ip}:${PORT}`);
  }
});
