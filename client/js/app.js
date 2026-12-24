import {
  BUILDINGS,
  UNITS,
  UNIT_UPGRADE_EMBER,
  UNIT_UPGRADE_MS,
  formatDuration,
  maxBuildings,
  countBuildings,
  hearthLevel,
} from "/shared/config.js";
import { api, connectSocket, savedNick, saveNick, serverUrl, saveServer, KEY } from "./api.js";
import { renderIsland, buildingBody } from "./village.js";
import { playRaid } from "./battle.js";

const app = document.getElementById("app");

const ui = {
  tab: "base",
  sheet: null,
  toast: "",
  buildType: null,
  scout: null,
  battle: null,
  result: null,
  recover: false,
};

let state = null;
let clockOffset = 0;
let battleHandle = null;

function nowMs() {
  return Date.now() + clockOffset;
}

function beep(freq = 420, dur = 0.08) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    o.type = "triangle";
    g.gain.value = 0.04;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {
    /* ignore */
  }
}

function toast(msg) {
  ui.toast = msg;
  render();
  setTimeout(() => {
    if (ui.toast === msg) {
      ui.toast = "";
      render();
    }
  }, 2400);
}

function applyState(data) {
  state = data;
  if (data.now) clockOffset = data.now - Date.now();
  if (data.me?.nickname) saveNick(data.me.nickname);
}

async function boot() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
  render();
  const nick = savedNick();
  if (!nick) return;
  try {
    const data = await api.register(nick);
    applyState(data);
    afterLogin();
  } catch (e) {
    toast(e.message);
    render();
  }
}

function afterLogin() {
  connectSocket((type, payload) => {
    if (type === "raid") {
      toast(`${payload.attacker} напал на ${payload.defender}`);
      refresh();
    }
    if (type === "pulse") refresh();
  }).catch(() => {});
  render();
  showRecoveryOnce();
}

function showRecoveryOnce() {
  if (!state?.me?.recoveryCode) return;
  if (localStorage.getItem(KEY.seenCode) === state.me.nickname) return;
  localStorage.setItem(KEY.seenCode, state.me.nickname);
  ui.sheet = "code";
  render();
}

async function refresh() {
  if (!state || ui.battle) return;
  const panel = document.querySelector(".panel");
  const top = panel?.scrollTop || 0;
  try {
    applyState(await api.state());
    render();
    const again = document.querySelector(".panel");
    if (again) again.scrollTop = top;
  } catch {
    render();
  }
}

function nav(active) {
  const items = [
    ["base", "🔥", "База"],
    ["players", "⚔️", "Игроки"],
    ["army", "🛡️", "Армия"],
    ["log", "📜", "Лента"],
  ];
  return `<nav class="nav">${items
    .map(
      ([id, ico, name]) =>
        `<button class="${id === active ? "on" : ""}" data-act="tab" data-tab="${id}"><span>${ico}</span>${name}</button>`
    )
    .join("")}</nav>`;
}

function resources() {
  const me = state.me;
  return `<div class="topbar">
    <div class="res">
      <div class="pill"><i class="dot gold"></i><b>◆ ${me.gold}</b><span class="tiny">/${me.goldCap}</span></div>
      <div class="pill"><i class="dot ember"></i><b>✦ ${me.embers}</b><span class="tiny">/${me.emberCap}</span></div>
      <div class="pill trophy">🏆 ${me.trophies}</div>
    </div>
  </div>`;
}

function gate() {
  const nick = savedNick();
  const server = localStorage.getItem(KEY.server) || (location.protocol.startsWith("http") ? location.origin : "");
  return `<div class="screen gate">
    <div class="fire">
      <div class="flame"></div>
      ${Array.from({ length: 12 }, (_, i) => `<i class="ember-dot" style="left:${8 + i * 7}%;animation-delay:${i * 0.25}s"></i>`).join("")}
    </div>
    <div class="brand">
      <h1>Огнище</h1>
      <p>Держи огонь. Отбирай чужой.</p>
    </div>
    <form class="card" data-act="login">
      <p class="muted">Ник запоминается на этом телефоне. Друзья увидят тебя во вкладке «Игроки».</p>
      <label>Никнейм</label>
      <input name="nickname" maxlength="16" placeholder="Например, Кирилл" value="${esc(nick)}" required />
      <label>Адрес сервера</label>
      <input name="server" placeholder="http://192.168.0.10:3000" value="${esc(server)}" />
      <p class="err" id="gate-err"></p>
      <button class="btn" type="submit">Разжечь очаг</button>
      <button class="btn ghost" type="button" data-act="toggle-recover">У меня есть код восстановления</button>
      ${
        ui.recover
          ? `<label>Код из 6 цифр</label><input name="code" inputmode="numeric" maxlength="6" placeholder="000000" />
             <button class="btn ghost" type="submit" data-recover="1">Восстановить деревню</button>`
          : ""
      }
    </form>
  </div>`;
}

function baseScreen() {
  const me = state.me;
  const now = nowMs();
  const raidLeft = me.lastRaidAt ? me.raidReadyAt - now : 0;
  return `<div class="screen">
    ${resources()}
    <div class="world">
      <div class="island-wrap">${renderIsland(me, { buildType: ui.buildType, now })}</div>
    </div>
    <div class="hud">
      <span>Очаг ${hearthLevel(me)} ур. · строители ${me.builders.busy}/${me.builders.total}</span>
      <span>${raidLeft > 0 ? "рейд через " + formatDuration(raidLeft) : "рейд готов"}</span>
    </div>
    <div class="row" style="padding:0 12px 8px">
      <button class="btn" data-act="collect-all">Собрать всё</button>
      <button class="btn ghost" data-act="build-open">Построить</button>
    </div>
    ${nav("base")}
  </div>`;
}

function playersScreen() {
  const list = state.players || [];
  const now = nowMs();
  const raidLeft = state.me.lastRaidAt ? state.me.raidReadyAt - now : 0;
  return `<div class="screen">
    ${resources()}
    <div class="panel">
      <h2 class="sec">Живые очаги</h2>
      <p class="hint">Рейд — раз в 2,5 часа. После налёта у жертвы час щита. Это игра для своих, так что не круглосуточный фарм.</p>
      ${raidLeft > 0 ? `<p class="hint">Твой следующий рейд через ${formatDuration(raidLeft)}</p>` : ""}
      ${
        list.length
          ? `<div class="list">${list.map((p) => playerCard(p, now)).join("")}</div>`
          : `<div class="empty-state">Пока никого нет. Позови друга: пусть откроет тот же сервер и введёт ник.</div>`
      }
    </div>
    ${nav("players")}
  </div>`;
}

function playerCard(p, now) {
  const shield = (p.shieldUntil || 0) > now;
  const color = colorFor(p.nickname);
  return `<article class="player">
    <div class="ava" style="background:${color}">${p.nickname.slice(0, 1).toUpperCase()}</div>
    <div>
      <h3><i class="online ${p.online ? "" : "off"}"></i>${esc(p.nickname)}</h3>
      <p>Очаг ${p.hearth} · 🏆 ${p.trophies} · добыча ◆ ${p.loot.gold} ✦ ${p.loot.embers}</p>
      <p>${shield ? "щит " + formatDuration(p.shieldUntil - now) : "можно напасть"}</p>
    </div>
    <button class="btn small ${shield ? "ghost" : "danger"}" data-act="scout" data-id="${p.id}">${shield ? "Щит" : "Рейд"}</button>
  </article>`;
}

function armyScreen() {
  const me = state.me;
  const queued = {};
  for (const q of me.trainQueue || []) queued[q.unit] = (queued[q.unit] || 0) + 1;
  const armyN = Object.values(me.army).reduce((s, n) => s + n, 0);
  const units = Object.entries(UNITS)
    .map(([id, u]) => {
      const have = me.army[id] || 0;
      const q = queued[id] || 0;
      const lvl = me.unitLevels[id] || 1;
      const locked = (me.buildings.find((b) => b.type === "barracks")?.level || 0) < u.barracksMin;
      return `<article class="unit">
        <div class="ico">${u.emoji}</div>
        <div>
          <b>${u.name} · ${have} шт.</b>
          <div class="tiny">${u.hint} · ур. ${lvl}${q ? " · в очереди " + q : ""}</div>
          <div class="tiny">✦ ${u.cost} · ${formatDuration(u.trainMs)}</div>
        </div>
        <button class="btn small" data-act="train" data-unit="${id}" ${locked ? "disabled" : ""}>${locked ? "казармы " + u.barracksMin : "+1"}</button>
      </article>`;
    })
    .join("");

  const lab = me.buildings.find((b) => b.type === "lab");
  const labBlock = lab
    ? Object.entries(UNITS)
        .map(([id, u]) => {
          const lvl = me.unitLevels[id] || 1;
          const cost = UNIT_UPGRADE_EMBER[id][lvl];
          const busy = me.labUpgrade;
          const can = !busy && cost != null && lvl < (lab.level || 1);
          return `<article class="unit">
            <div class="ico">${u.emoji}</div>
            <div>
              <b>${u.name} ур. ${lvl}</b>
              <div class="tiny">${busy?.unit === id ? "куётся " + formatDuration(busy.finishAt - nowMs()) : cost ? "✦ " + cost + " · " + formatDuration(UNIT_UPGRADE_MS[lvl]) : "максимум"}</div>
            </div>
            <button class="btn small" data-act="lab" data-unit="${id}" ${can ? "" : "disabled"}>Горн</button>
          </article>`;
        })
        .join("")
    : `<p class="muted">Построй Горн, чтобы качать войска.</p>`;

  const nextTrain = me.trainQueue?.[0];
  return `<div class="screen">
    ${resources()}
    <div class="panel">
      <h2 class="sec">Армия ${armyN}/${me.armyCap}</h2>
      ${nextTrain ? `<p class="hint">Сейчас учится ${UNITS[nextTrain.unit].name} · ${formatDuration(nextTrain.finishAt - nowMs())}</p>` : ""}
      <div class="list">${units}</div>
      <h2 class="sec" style="margin-top:18px">Горн</h2>
      <div class="list">${labBlock}</div>
    </div>
    ${nav("army")}
  </div>`;
}

function logScreen() {
  const raids = state.raids || [];
  const me = state.me.nickname;
  const items = raids.length
    ? raids
        .map((r) => {
          const mine = r.attacker === me;
          return `<article class="log-item">
            <div>${mine ? "Ты напал на" : "На тебя напал"} <b>${esc(mine ? r.defender : r.attacker)}</b></div>
            <div class="tiny">${"★".repeat(r.stars)}${"☆".repeat(3 - r.stars)} · ◆ ${r.gold} · ✦ ${r.embers} · ${new Date(r.at).toLocaleString("ru")}</div>
          </article>`;
        })
        .join("")
    : `<div class="empty-state">Пока тихо. Первый рейд появится здесь.</div>`;
  return `<div class="screen">
    ${resources()}
    <div class="panel">
      <h2 class="sec">Лента налётов</h2>
      <div class="list">${items}</div>
    </div>
    ${nav("log")}
  </div>`;
}

function sheets() {
  if (ui.sheet === "code") {
    return box(`<h2>Код деревни</h2>
      <p class="muted">Запиши. Если снесёшь приложение, этим кодом вернёшь ник и базу.</p>
      <div class="stat"><b style="font-size:28px;letter-spacing:8px">${state.me.recoveryCode}</b></div>
      <button class="btn" data-act="close">Понятно</button>`);
  }
  if (ui.sheet === "build") {
    const me = state.me;
    const items = Object.entries(BUILDINGS)
      .filter(([id]) => id !== "hearth")
      .map(([id, def]) => {
        const have = countBuildings(me, id);
        const max = maxBuildings(me, id);
        const locked = hearthLevel(me) < def.unlocksAt;
        return `<button class="build-item" data-act="build-pick" data-type="${id}" ${locked || have >= max ? "disabled" : ""}>
          <b>${def.emoji} ${def.name}</b>
          <span class="tiny">${have}/${max} · ◆ ${def.buildGold || 0}</span>
          <span class="tiny">${locked ? "нужен очаг " + def.unlocksAt : def.role}</span>
        </button>`;
      })
      .join("");
    return box(`<h2>Новая постройка</h2>
      <p class="muted">Выбери здание, затем ткни свободную клетку на острове.</p>
      <div class="build-list">${items}</div>
      <div style="height:10px"></div>
      <button class="btn ghost" data-act="close">Отмена</button>`);
  }
  if (ui.sheet === "building" && ui.buildingId) {
    const b = state.me.buildings.find((x) => x.id === ui.buildingId);
    if (!b) return "";
    return box(buildingBody(b, state.me, nowMs()));
  }
  if (ui.sheet === "scout" && ui.scout) {
    const s = ui.scout;
    const p = s.player;
    const army = Object.entries(s.myArmy)
      .filter(([, n]) => n)
      .map(([id, n]) => `${UNITS[id].emoji} ${n}`)
      .join("  ") || "нет войск";
    return box(`<h2>Налёт на ${esc(p.nickname)}</h2>
      <p class="muted">Очаг ${p.hearth} · 🏆 ${p.trophies} · защита ${Math.round(p.defensePower)}</p>
      <div class="statgrid">
        <div class="stat">Можно украсть золото<b>◆ ${s.loot.gold}</b></div>
        <div class="stat">Можно украсть угли<b>✦ ${s.loot.embers}</b></div>
      </div>
      <p class="tiny">Твоя армия: ${army}</p>
      ${s.blocked ? `<p class="err">${s.blocked}</p>` : `<p class="muted">Войска уйдут в бой целиком. Потом учи заново.</p>`}
      <button class="btn danger" data-act="attack" data-id="${p.id}" ${s.blocked ? "disabled" : ""}">В атаку</button>
      <div style="height:8px"></div>
      <button class="btn ghost" data-act="close">Назад</button>`);
  }
  return "";
}

function box(html) {
  return `<div class="sheet" data-act="backdrop"><div class="box" data-stop="1">${html}</div></div>`;
}

function battleScreen() {
  const r = ui.battle;
  if (ui.result) {
    const stars = "★".repeat(ui.result.stars) + "☆".repeat(3 - ui.result.stars);
    return `<div class="battle">
      <header><span>${esc(ui.result.defenderName)}</span><span class="stars">${stars}</span></header>
      <div class="result">
        <h2 class="sec">${ui.result.stars ? "Очаг дрогнул" : "Отбили"}</h2>
        <div class="statgrid">
          <div class="stat">Золото<b>◆ ${ui.result.gold}</b></div>
          <div class="stat">Угли<b>✦ ${ui.result.embers}</b></div>
          <div class="stat">Трофеи<b>${ui.result.trophies > 0 ? "+" : ""}${ui.result.trophies}</b></div>
          <div class="stat">Разрушение<b>${Math.round(ui.result.destruction * 100)}%</b></div>
        </div>
        <p class="muted">Следующий рейд через 2,5 часа. Армию нужно обучить снова.</p>
        <button class="btn" data-act="battle-close">На базу</button>
      </div>
    </div>`;
  }
  return `<div class="battle">
    <header><span>Рейд · ${esc(r.defenderName)}</span><span>бой</span></header>
    <canvas id="raid"></canvas>
  </div>`;
}

function colorFor(name) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 70% 62%)`;
}

function esc(s) {
  return String(s || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}

function overlays() {
  return `${ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : ""}${sheets()}`;
}

function render() {
  if (ui.battle) {
    app.innerHTML = battleScreen();
    if (!ui.result) {
      requestAnimationFrame(() => {
        const canvas = document.getElementById("raid");
        if (canvas && !battleHandle) {
          battleHandle = playRaid(canvas, ui.battle, () => {
            ui.result = ui.battle;
            battleHandle = null;
            render();
          });
        }
      });
    }
    return;
  }
  if (!state) {
    app.innerHTML = gate();
    return;
  }
  let body = "";
  if (ui.tab === "base") body = baseScreen();
  else if (ui.tab === "players") body = playersScreen();
  else if (ui.tab === "army") body = armyScreen();
  else body = logScreen();
  app.innerHTML = body;
  const root = app.querySelector(".screen");
  if (root) root.insertAdjacentHTML("beforeend", overlays());
}

app.addEventListener("click", async (e) => {
  const stop = e.target.closest("[data-stop]");
  const el = e.target.closest("[data-act]");
  if (!el) return;
  if (el.dataset.act === "backdrop" && stop) return;
  const act = el.dataset.act;
  if (act === "tab") {
    ui.tab = el.dataset.tab;
    ui.sheet = null;
    ui.buildType = null;
    render();
    return;
  }
  if (act === "toggle-recover") {
    ui.recover = !ui.recover;
    render();
    return;
  }
  if (act === "close" || act === "backdrop") {
    ui.sheet = null;
    ui.buildType = null;
    ui.scout = null;
    render();
    return;
  }
  if (act === "build-open") {
    ui.sheet = "build";
    render();
    return;
  }
  if (act === "build-pick") {
    ui.buildType = el.dataset.type;
    ui.sheet = null;
    ui.tab = "base";
    toast("Ткни свободную клетку");
    return;
  }
  if (act === "cell" && ui.buildType) {
    try {
      applyState(await api.build(ui.buildType, el.dataset.x, el.dataset.y));
      ui.buildType = null;
      beep(380, 0.12);
      toast("Строитель вышел на клетку");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "bld") {
    ui.buildingId = el.dataset.id;
    ui.sheet = "building";
    render();
    return;
  }
  if (act === "collect") {
    e.stopPropagation();
    try {
      applyState(await api.collect(el.dataset.id));
      beep(640, 0.07);
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "collect-all") {
    try {
      applyState(await api.collect(null, true));
      beep(640, 0.07);
      toast("Собрано");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "upgrade") {
    try {
      applyState(await api.upgrade(el.dataset.id));
      ui.sheet = null;
      beep(300, 0.1);
      toast("Строитель занят");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "train") {
    try {
      applyState(await api.train(el.dataset.unit, 1));
      beep(500, 0.05);
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "lab") {
    try {
      applyState(await api.lab(el.dataset.unit));
      toast("Горн раскалён");
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "scout") {
    try {
      ui.scout = await api.scout(el.dataset.id);
      ui.sheet = "scout";
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "attack") {
    try {
      const data = await api.raid(el.dataset.id);
      applyState(data);
      ui.sheet = null;
      ui.battle = data.replay;
      ui.result = null;
      battleHandle = null;
      beep(180, 0.2);
      navigator.vibrate?.(80);
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }
  if (act === "battle-close") {
    ui.battle = null;
    ui.result = null;
    ui.tab = "base";
    render();
  }
});

app.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const nick = form.nickname.value.trim();
  const server = form.server.value.trim();
  const recover = e.submitter?.dataset.recover;
  const err = form.querySelector("#gate-err");
  try {
    if (server) saveServer(server);
    if (recover) {
      applyState(await api.recover(nick, form.code.value.trim()));
    } else {
      applyState(await api.register(nick));
    }
    afterLogin();
  } catch (ex) {
    if (err) err.textContent = ex.message;
  }
});

setInterval(() => {
  if (!state || ui.battle) return;
  if (ui.tab === "base" || ui.tab === "army") render();
}, 1000);

setInterval(() => {
  if (state && !ui.battle) {
    api.heartbeat().catch(() => {});
    refresh();
  }
}, 5000);

boot();
