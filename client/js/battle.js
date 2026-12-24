import { BUILDINGS } from "/shared/config.js";

export function playRaid(canvas, replay, onDone) {
  const ctx = canvas.getContext("2d");
  const snaps = replay.snapshots || [];
  if (!snaps.length) {
    onDone?.();
    return { stop() {} };
  }

  const fit = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();

  const world = 7 * 48;
  let i = 0;
  let last = performance.now();
  let acc = 0;
  let stopped = false;

  function drawSnap(a, b, t) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const scale = Math.min(w, h) / (world + 24);
    const ox = (w - world * scale) / 2;
    const oy = (h - world * scale) / 2;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#152414";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.fillStyle = "#2d5a27";
    roundRect(ctx, 0, 0, world, world, 28);
    ctx.fill();

    const buildings = lerpList(a.buildings, b.buildings, t, "id");
    for (const bd of buildings) {
      if (bd.destroyed && bd.hp <= 0) {
        ctx.globalAlpha = 0.35;
      }
      const def = BUILDINGS[bd.type] || {};
      ctx.fillStyle = bd.type === "hearth" ? "#c45a12" : "#3a2a1c";
      roundRect(ctx, bd.x - 16, bd.y - 16, 32, 32, 8);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(def.emoji || "🏠", bd.x, bd.y + 6);
      if (bd.maxHp > 0 && !bd.destroyed) {
        ctx.fillStyle = "#000";
        ctx.fillRect(bd.x - 14, bd.y - 22, 28, 4);
        ctx.fillStyle = "#6ee07a";
        ctx.fillRect(bd.x - 14, bd.y - 22, 28 * (bd.hp / bd.maxHp), 4);
      }
    }

    const units = lerpList(a.units, b.units, t, "id");
    for (const u of units) {
      if (!u.alive && u.hp <= 0) continue;
      ctx.beginPath();
      ctx.fillStyle = "#f6d36a";
      ctx.arc(u.x, u.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "12px sans-serif";
      ctx.fillText(u.emoji || "•", u.x, u.y + 4);
    }
    ctx.restore();
  }

  function frame(now) {
    if (stopped) return;
    const dt = now - last;
    last = now;
    acc += dt;
    const step = Math.max(80, (snaps[i + 1]?.t || snaps[i].t) - snaps[i].t);
    while (acc > step && i < snaps.length - 1) {
      acc -= step;
      i += 1;
    }
    const a = snaps[i];
    const b = snaps[Math.min(i + 1, snaps.length - 1)];
    const t = i >= snaps.length - 1 ? 1 : Math.min(1, acc / step);
    drawSnap(a, b, t);
    if (i >= snaps.length - 1) {
      setTimeout(() => onDone?.(), 400);
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    stop() {
      stopped = true;
    },
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpList(a = [], b = [], t, key) {
  const mapB = new Map(b.map((x) => [x[key], x]));
  return a.map((item) => {
    const other = mapB.get(item[key]) || item;
    return {
      ...other,
      x: lerp(item.x, other.x, t),
      y: lerp(item.y, other.y, t),
      hp: lerp(item.hp, other.hp, t),
    };
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
