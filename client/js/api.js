const KEY = {
  device: "ognische.deviceId",
  nick: "ognische.nickname",
  server: "ognische.server",
  seenCode: "ognische.seenCode",
};

export function deviceId() {
  let id = localStorage.getItem(KEY.device);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY.device, id);
  }
  return id;
}

export function savedNick() {
  return localStorage.getItem(KEY.nick) || "";
}

export function saveNick(n) {
  localStorage.setItem(KEY.nick, n);
}

export function serverUrl() {
  const stored = localStorage.getItem(KEY.server);
  if (stored) return stored.replace(/\/$/, "");
  if (location.protocol.startsWith("http")) return location.origin;
  return "";
}

export function saveServer(url) {
  localStorage.setItem(KEY.server, url.replace(/\/$/, ""));
}

function headers() {
  return {
    "Content-Type": "application/json",
    "x-device-id": deviceId(),
  };
}

async function req(path, opts = {}) {
  const base = serverUrl();
  if (!base) throw new Error("Укажи адрес сервера");
  const res = await fetch(base + path, {
    ...opts,
    headers: { ...headers(), ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Ошибка сети");
  return data;
}

export const api = {
  register: (nickname) =>
    req("/api/register", {
      method: "POST",
      body: JSON.stringify({ nickname, deviceId: deviceId() }),
    }),
  recover: (nickname, recoveryCode) =>
    req("/api/recover", {
      method: "POST",
      body: JSON.stringify({ nickname, recoveryCode, deviceId: deviceId() }),
    }),
  state: () => req("/api/state"),
  heartbeat: () => req("/api/heartbeat", { method: "POST", body: "{}" }),
  collect: (buildingId, all = false) =>
    req("/api/collect", {
      method: "POST",
      body: JSON.stringify({ buildingId, all }),
    }),
  upgrade: (buildingId) =>
    req("/api/upgrade", {
      method: "POST",
      body: JSON.stringify({ buildingId }),
    }),
  build: (type, x, y) =>
    req("/api/build", {
      method: "POST",
      body: JSON.stringify({ type, x, y }),
    }),
  train: (unit, count) =>
    req("/api/train", {
      method: "POST",
      body: JSON.stringify({ unit, count }),
    }),
  lab: (unit) =>
    req("/api/lab", {
      method: "POST",
      body: JSON.stringify({ unit }),
    }),
  scout: (id) => req("/api/players/" + id),
  raid: (id) => req("/api/raid/" + id, { method: "POST", body: "{}" }),
};

let socket = null;

export async function connectSocket(onEvent) {
  const base = serverUrl();
  if (!base) return;
  if (!window.io) {
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = base + "/socket.io/socket.io.js";
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  if (socket) socket.close();
  socket = window.io(base, { transports: ["websocket", "polling"] });
  socket.on("raid", (payload) => onEvent?.("raid", payload));
  socket.on("pulse", (payload) => onEvent?.("pulse", payload));
}

export { KEY };
