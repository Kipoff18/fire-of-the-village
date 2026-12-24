import { BUILDINGS, formatDuration, GRID } from "/shared/config.js";

function hash(x, y, seed) {
  return Math.abs(Math.sin(x * 12.9 + y * 78.1 + seed) * 10000) % 1;
}

export function renderIsland(me, { buildType, now }) {
  const occupied = new Set(me.buildings.map((b) => `${b.x},${b.y}`));
  const seed = me.nickname.length + me.trophies;
  const cells = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const b = me.buildings.find((p) => p.x === x && p.y === y);
      const key = `${x},${y}`;
      if (b) {
        cells.push(buildingCell(b, now));
        continue;
      }
      const n = hash(x, y, seed);
      const deco = n > 0.86 ? "tree" : n > 0.78 ? "rock" : "";
      const canBuild = buildType ? "build-on" : "";
      cells.push(
        `<div class="cell empty ${canBuild}" data-act="cell" data-x="${x}" data-y="${y}">
          ${deco ? `<i class="deco ${deco}"></i>` : ""}
        </div>`
      );
      occupied.add(key);
    }
  }
  return `<div class="island"><div class="grid">${cells.join("")}</div></div>`;
}

function buildingCell(b, now) {
  const def = BUILDINGS[b.type];
  const busy = b.upgradeFinishAt && b.upgradeFinishAt > now;
  const left = busy ? formatDuration(b.upgradeFinishAt - now) : "";
  const stored = Math.floor(b.stored || 0);
  const showLoot = def?.perHour && stored >= 8 && !busy;
  const lvl = b.constructing ? "…" : b.level;
  return `<div class="cell" data-act="bld" data-id="${b.id}">
    <div class="bld ${b.type}">
      <span class="art">${def?.emoji || "🏠"}</span>
      <span class="lvl">${lvl}</span>
      ${busy ? `<span class="timer">${b.constructing ? "стройка" : "ап"} ${left}</span>` : ""}
    </div>
    ${showLoot ? `<span class="bubble" data-act="collect" data-id="${b.id}">${b.type === "mine" ? "◆" : "✦"} ${stored}</span>` : ""}
  </div>`;
}

export function buildingBody(b, me, now) {
  const def = BUILDINGS[b.type];
  const busy = b.upgradeFinishAt && b.upgradeFinishAt > now;
  const nextCost = def.upgradeGold?.[b.level];
  const canUp = !busy && b.level < def.maxLevel && nextCost != null;
  const stats = [];
  if (def.perHour) {
    stats.push(`<div class="stat">Добыча в час<b>${def.perHour[b.level] || 0}</b></div>`);
    stats.push(`<div class="stat">В накопителе<b>${Math.floor(b.stored || 0)}</b></div>`);
  }
  if (def.capacity) stats.push(`<div class="stat">Вместимость<b>${def.capacity[b.level] || 0}</b></div>`);
  if (Array.isArray(def.dps)) stats.push(`<div class="stat">Урон/сек<b>${def.dps[b.level] || 0}</b></div>`);
  stats.push(`<div class="stat">Прочность<b>${(def.hp || 0) * Math.max(1, b.level)}</b></div>`);
  stats.push(`<div class="stat">Уровень<b>${b.constructing ? "стройка" : b.level + " / " + def.maxLevel}</b></div>`);

  return `
    <h2>${def.emoji} ${def.name}</h2>
    <p class="muted">${def.role}</p>
    <div class="statgrid">${stats.join("")}</div>
    ${busy ? `<p class="muted">Строитель занят ещё ${formatDuration(b.upgradeFinishAt - now)}</p>` : ""}
    ${def.perHour && (b.stored || 0) >= 1 ? `<button class="btn" data-act="collect" data-id="${b.id}">Собрать</button><div style="height:8px"></div>` : ""}
    ${
      canUp
        ? `<button class="btn" data-act="upgrade" data-id="${b.id}">Улучшить за ◆ ${nextCost} · ${formatDuration(def.upgradeMs[b.level])}</button>`
        : ""
    }
    <div style="height:8px"></div>
    <button class="btn ghost" data-act="close">Закрыть</button>
  `;
}
