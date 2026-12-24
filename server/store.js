import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
const dataFile = path.join(dataDir, "world.json");

function emptyWorld() {
  return { players: {}, raids: [], nextBuilding: 1 };
}

export function loadWorld() {
  try {
    const raw = fs.readFileSync(dataFile, "utf8");
    const world = JSON.parse(raw);
    world.players ||= {};
    world.raids ||= [];
    world.nextBuilding ||= 1;
    return world;
  } catch {
    return emptyWorld();
  }
}

let saveTimer = null;

export function saveWorld(world) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = dataFile + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(world, null, 2));
  fs.renameSync(tmp, dataFile);
}

export function scheduleSave(world) {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      saveWorld(world);
    } catch (err) {
      console.error("save failed", err);
    }
  }, 400);
}

export function newBuildingId(world) {
  const id = `b-${world.nextBuilding++}`;
  scheduleSave(world);
  return id;
}
