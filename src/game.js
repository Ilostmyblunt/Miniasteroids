// ======================================================
// GLOBAL COINS (SHARED ACROSS GAME + SHOP)
// ======================================================
window.coins = Number(localStorage.getItem("coins")) || 0;

window.addCoins = function (amount) {
  window.coins += amount;
  localStorage.setItem("coins", String(window.coins));

  const total = Number(localStorage.getItem("totalCoinsEarned")) || 0;
  const newTotal = total + amount;
  localStorage.setItem("totalCoinsEarned", String(newTotal));

  if (typeof checkAchievement === "function") {
    const milestones = [
      250, 1000, 5000, 10000, 25000, 50000,
      100000, 250000, 500000, 1000000, 2500000, 5000000,
      10000000, 25000000, 50000000, 100000000, 250000000,
      500000000, 750000000, 1000000000
    ];

    milestones.forEach(m => {
      if (newTotal >= m) checkAchievement(`coins_${m}`);
    });
  }
};

// ======================================================
// CANVAS + UI
// ======================================================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const mobileControls = document.getElementById("mobile-controls");

const livesEl = document.getElementById("lives");
const scoreEl = document.getElementById("score");
const waveEl = document.getElementById("wave");
const mpScoreboardEl = document.getElementById("mp-scoreboard");
const controllerStatusEl = document.getElementById("controller-status");

// ======================================================
// AUDIO
// ======================================================
const sfxShoot = new Audio("sounds/shoot.wav");
const sfxExplosion = new Audio("sounds/explosion.wav");
const sfxHit = new Audio("sounds/hit.wav");

[sfxShoot, sfxExplosion, sfxHit].forEach(a => {
  a.volume = 0.0008;
  a.preload = "auto";
});

// ======================================================
// GAME STATE
// ======================================================
let gameRunning = false;
let keys = {};
let bullets = [];
let particles = [];
let lastShot = 0;
let fireHeld = false;
let remotePlayers = [];
let remoteDeathCounts = {};
let absorbedBulletIds = Object.create(null);
let lastAuthorityLives = 4;
let lastMatchEndKey = "";
let remoteRenderState = Object.create(null);
let mpLastSyncMs = 0;
let mpLastBulletSyncMs = 0;
let activeGamepadIndex = null;
let lastGamepadConnected = null;
let lastGamepadStatusLabel = "";
const MP_SYNC_MIN_MS = 35;
const MP_BULLET_SYNC_MIN_MS = 60;
const MP_SYNC_BULLET_LIMIT = 12;
const MP_RENDER_DELAY_MS = 40;
const MP_EXTRAPOLATE_MAX_MS = 220;
const MP_HISTORY_LIMIT = 10;
const MP_TELEPORT_SNAP_DIST = 180;
const SERVER_AUTHORITATIVE_HITS = true;

// ======================================================
// ACHIEVEMENT / STATS TRACKING
// ======================================================
let runStartMs = 0;
let waveStartMs = 0;
let waveTookHit = false;
let consecutiveNoHitWaves = 0;

let lastKillMs = 0;
let rapidKillCount = 0;

let spinMs = 0;
let panicFireMs = 0;

// ======================================================
// SCREEN SHAKE
// ======================================================
let shakeTime = 2;
let shakeStrength = 1;

// ======================================================
// MOBILE TUNING
// ======================================================
const JOY_DEADZONE = 0.15;
const JOY_ROTATE_SPEED = 0.08;
const JOY_THRUST_POWER = 0.13;
const GP_STICK_DEADZONE = 0.22;
const GP_TRIGGER_DEADZONE = 0.2;
const GP_ROTATE_SPEED = 0.06;
const GP_THRUST_POWER = 0.15;
const GP_BRAKE_DECEL = 0.045;
const GP_BRAKE_STOP_EPS = 0.008;

// ======================================================
// PLAYER STATE
// ======================================================
let lives = 4;
let score = 0;
let invincible = false;
let invincibleTimer = 0;

// ======================================================
// PLAYER
// ======================================================
const player = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  angle: 0,
  vx: 0,
  vy: 0,
  radius: 12
};

// ======================================================
// MULTIPLAYER HELPERS
// ======================================================
function isMultiplayerArena() {
  return !!(window.Multiplayer && typeof window.Multiplayer.isArenaMode === "function" && window.Multiplayer.isArenaMode());
}

function getRoomStateSafe() {
  if (!window.Multiplayer || typeof window.Multiplayer.getRoomState !== "function") return null;
  return window.Multiplayer.getRoomState();
}

function isHostSafe() {
  return !!(window.Multiplayer && typeof window.Multiplayer.isHost === "function" && window.Multiplayer.isHost());
}

function getAllPlayersSafe() {
  if (!window.Multiplayer || typeof window.Multiplayer.getAllPlayers !== "function") return [];
  return window.Multiplayer.getAllPlayers();
}

function getRemotePlayersSafe() {
  if (!window.Multiplayer || typeof window.Multiplayer.getRemotePlayers !== "function") return [];
  return window.Multiplayer.getRemotePlayers();
}

function getLocalPlayerIdSafe() {
  if (!window.Multiplayer || typeof window.Multiplayer.getLocalPlayerId !== "function") return null;
  return window.Multiplayer.getLocalPlayerId();
}

function getLocalPlayerStateSafe() {
  if (!window.Multiplayer || typeof window.Multiplayer.getLocalPlayerState !== "function") return null;
  return window.Multiplayer.getLocalPlayerState();
}

function getSpawnPointSafe(playerId) {
  if (!window.Multiplayer || typeof window.Multiplayer.getSpawnPoint !== "function") {
    return { x: canvas.width / 2, y: canvas.height / 2 };
  }
  return window.Multiplayer.getSpawnPoint(playerId);
}

function serializeLocalBullets() {
  const start = Math.max(0, bullets.length - MP_SYNC_BULLET_LIMIT);
  return bullets.slice(start).map(b => ({
    id: b.id,
    x: Math.round(b.x),
    y: Math.round(b.y),
    vx: Number(b.vx.toFixed(2)),
    vy: Number(b.vy.toFixed(2)),
    life: b.life
  }));
}

function sanitizeNumber(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function lerpNumber(from, to, t) {
  return from + (to - from) * t;
}

function lerpAngle(from, to, t) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}


function buildRemoteSnapshot(remote, ts) {
  return {
    t: ts,
    x: sanitizeNumber(remote && remote.x, 400),
    y: sanitizeNumber(remote && remote.y, 300),
    angle: sanitizeNumber(remote && remote.angle, 0),
    vx: sanitizeNumber(remote && remote.vx, 0),
    vy: sanitizeNumber(remote && remote.vy, 0),
    bullets: (Array.isArray(remote && remote.bullets) ? remote.bullets : []).map((b, idx) => ({
      id: b && b.id ? String(b.id) : "idx_" + idx,
      x: sanitizeNumber(b && b.x, 0),
      y: sanitizeNumber(b && b.y, 0),
      vx: sanitizeNumber(b && b.vx, 0),
      vy: sanitizeNumber(b && b.vy, 0),
      life: sanitizeNumber(b && b.life, 0)
    }))
  };
}

function interpolateRemoteSnapshot(prev, next, tMs) {
  const a = prev || next;
  const b = next || prev;
  if (!a || !b) return null;

  const span = Math.max(1, b.t - a.t);
  const t = Math.max(0, Math.min(1, (tMs - a.t) / span));

  const x = lerpNumber(a.x, b.x, t);
  const y = lerpNumber(a.y, b.y, t);
  const angle = lerpAngle(a.angle, b.angle, t);
  const vx = lerpNumber(a.vx, b.vx, t);
  const vy = lerpNumber(a.vy, b.vy, t);

  const aBullets = Object.create(null);
  for (let i = 0; i < a.bullets.length; i++) aBullets[a.bullets[i].id] = a.bullets[i];

  const bullets = [];
  for (let i = 0; i < b.bullets.length; i++) {
    const bb = b.bullets[i];
    const ab = aBullets[bb.id] || bb;
    bullets.push({
      id: bb.id,
      x: lerpNumber(ab.x, bb.x, t),
      y: lerpNumber(ab.y, bb.y, t),
      vx: bb.vx,
      vy: bb.vy,
      life: Math.round(lerpNumber(ab.life, bb.life, t))
    });
  }

  return { x, y, angle, vx, vy, bullets };
}

function extrapolateRemoteSnapshot(last, prev, renderAtMs) {
  if (!last) return null;
  if (!prev || renderAtMs <= last.t) {
    return {
      x: last.x,
      y: last.y,
      angle: last.angle,
      vx: sanitizeNumber(last.vx, 0),
      vy: sanitizeNumber(last.vy, 0),
      bullets: last.bullets.slice()
    };
  }

  const dt = Math.max(1, last.t - prev.t);
  const ex = Math.min(MP_EXTRAPOLATE_MAX_MS, Math.max(0, renderAtMs - last.t));

  let vx = sanitizeNumber(last.vx, NaN);
  let vy = sanitizeNumber(last.vy, NaN);
  if (!Number.isFinite(vx) || !Number.isFinite(vy)) {
    vx = (last.x - prev.x) / dt;
    vy = (last.y - prev.y) / dt;
  }
  const angleVel = Math.atan2(Math.sin(last.angle - prev.angle), Math.cos(last.angle - prev.angle)) / dt;

  const frameScale = ex / (1000 / 60);
  const bullets = last.bullets.map(b => ({
    ...b,
    x: b.x + b.vx * frameScale,
    y: b.y + b.vy * frameScale,
    life: Math.max(0, b.life - Math.round(frameScale))
  }));

  return {
    x: last.x + vx * ex,
    y: last.y + vy * ex,
    angle: last.angle + angleVel * ex,
    vx,
    vy,
    bullets
  };
}
function updateRemotePlayersRenderState(dtMs, multiplayerArena) {
  if (!multiplayerArena) {
    remotePlayers = [];
    remoteRenderState = Object.create(null);
    return;
  }

  const incoming = getRemotePlayersSafe();
  const seen = Object.create(null);
  const nextRemotePlayers = [];
  const now = Date.now();
  const renderAt = now - MP_RENDER_DELAY_MS;

  for (let i = 0; i < incoming.length; i++) {
    const remote = incoming[i];
    if (!remote || !remote.id) continue;
    const id = remote.id;
    seen[id] = true;

    const state = remoteRenderState[id] || { history: [], lastSeen: 0, lastSourceStamp: 0 };
    const history = Array.isArray(state.history) ? state.history : [];
    const sourceStamp = sanitizeNumber(remote && remote.updatedAt, 0);
    const snapshotStamp = sourceStamp > 0 ? sourceStamp : now;

    const incomingX = sanitizeNumber(remote && remote.x, 400);
    const incomingY = sanitizeNumber(remote && remote.y, 300);
    const latestSnapshot = history.length ? history[history.length - 1] : null;
    if (latestSnapshot) {
      const teleportDistSq = distSq(latestSnapshot.x, latestSnapshot.y, incomingX, incomingY);
      if (teleportDistSq > MP_TELEPORT_SNAP_DIST * MP_TELEPORT_SNAP_DIST) {
        history.length = 0;
      }
    }

    if (!history.length || snapshotStamp > (state.lastSourceStamp || 0)) {
      history.push(buildRemoteSnapshot(remote, snapshotStamp));
      while (history.length > MP_HISTORY_LIMIT) history.shift();
      state.lastSourceStamp = snapshotStamp;
    }

    let prev = null;
    let next = null;
    for (let j = 0; j < history.length; j++) {
      const s = history[j];
      if (s.t <= renderAt) prev = s;
      if (s.t > renderAt) {
        next = s;
        break;
      }
    }

    const latest = history[history.length - 1] || null;
    const beforeLatest = history.length > 1 ? history[history.length - 2] : null;
    const interpolated = interpolateRemoteSnapshot(prev, next, renderAt);
    const rendered = interpolated || extrapolateRemoteSnapshot(latest, beforeLatest, renderAt);

    remoteRenderState[id] = {
      history,
      lastSeen: now,
      lastSourceStamp: state.lastSourceStamp || 0
    };

    if (!rendered) continue;

    nextRemotePlayers.push({
      ...remote,
      x: rendered.x,
      y: rendered.y,
      angle: rendered.angle,
      vx: rendered.vx,
      vy: rendered.vy,
      bullets: rendered.bullets
    });
  }

  const staleMs = 2200;
  const ids = Object.keys(remoteRenderState);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!seen[id] && now - (remoteRenderState[id].lastSeen || 0) > staleMs) {
      delete remoteRenderState[id];
    }
  }

  remotePlayers = nextRemotePlayers;
}
function getFlattenedRemoteBullets() {
  const list = [];
  for (let i = 0; i < remotePlayers.length; i++) {
    const remote = remotePlayers[i];
    const arr = Array.isArray(remote.bullets) ? remote.bullets : [];
    for (let j = 0; j < arr.length; j++) {
      list.push({ ...arr[j], ownerId: remote.id, ownerName: remote.name });
    }
  }
  return list;
}

function syncMultiplayerState(force) {
  if (!window.Multiplayer || typeof window.Multiplayer.updateLocalPlayer !== "function") return;

  const now = Date.now();
  if (!force && now - mpLastSyncMs < MP_SYNC_MIN_MS) return;

  const payload = {
    x: Number(player.x.toFixed(1)),
    y: Number(player.y.toFixed(1)),
    angle: Number(player.angle.toFixed(3)),
    vx: Number(player.vx.toFixed(3)),
    vy: Number(player.vy.toFixed(3))
  };

  if (force || now - mpLastBulletSyncMs >= MP_BULLET_SYNC_MIN_MS || bullets.length === 0) {
    payload.bullets = serializeLocalBullets();
    mpLastBulletSyncMs = now;
  }

  mpLastSyncMs = now;
  // Host authority owns combat stats; clients only publish movement + bullets.
  window.Multiplayer.updateLocalPlayer(payload, force ? { force: true } : undefined);
}

function setPlayerStateSafe(playerId, patch, force) {
  if (!window.Multiplayer || typeof window.Multiplayer.setPlayerState !== "function") return;
  window.Multiplayer.setPlayerState(playerId, patch, force ? { force: true } : undefined);
}

function applyAuthoritativeHitSafe(targetId, attackerId, bulletId) {
  if (!window.Multiplayer || typeof window.Multiplayer.applyAuthoritativeHit !== "function") return;
  window.Multiplayer.applyAuthoritativeHit(targetId, attackerId, bulletId);
}

function finishMatchSafe(reason, winner) {
  if (!window.Multiplayer || typeof window.Multiplayer.finishMatch !== "function") return;
  window.Multiplayer.finishMatch(reason, winner);
}

function reconcileLocalPlayerFromAuthority() {
  const localNet = getLocalPlayerStateSafe();
  if (!localNet) return;

  const authorityLives = Number(localNet.lives) || 0;
  const authorityScore = Number(localNet.score) || 0;
  const authorityX = typeof localNet.x === "number" ? localNet.x : player.x;
  const authorityY = typeof localNet.y === "number" ? localNet.y : player.y;
  const authorityAngle = typeof localNet.angle === "number" ? localNet.angle : player.angle;
  const invincibleUntil = Number(localNet.invincibleUntil) || 0;

  if (authorityScore !== score) score = authorityScore;

  if (authorityLives !== lastAuthorityLives) {
    if (authorityLives < lastAuthorityLives) {
      sfxHit.currentTime = 0;
      sfxHit.play();
      shakeTime = 15;
      shakeStrength = 8;
    }

    if (authorityLives <= 0) {
      bullets = [];
      fireHeld = false;
      player.vx = 0;
      player.vy = 0;
    } else if (lastAuthorityLives <= 0 && authorityLives > 0) {
      player.x = authorityX;
      player.y = authorityY;
      player.angle = authorityAngle;
      player.vx = 0;
      player.vy = 0;
    }

    lives = authorityLives;
    lastAuthorityLives = authorityLives;
    updateHUD();
  }

  if (authorityLives <= 0) {
    player.x = authorityX;
    player.y = authorityY;
  }

  if (invincibleUntil > Date.now()) {
    invincible = true;
    invincibleTimer = Math.max(invincibleTimer, Math.ceil((invincibleUntil - Date.now()) / 16));
  }
}

function runHostAuthorityTick() {
  if (!isMultiplayerArena() || !isHostSafe()) return;

  const room = getRoomStateSafe();
  const playersNet = getAllPlayersSafe();
  const now = Date.now();
  const bulletSeen = {};

  for (let i = 0; i < playersNet.length; i++) {
    const attacker = playersNet[i];
    if (!attacker || !attacker.inGame || (attacker.lives || 0) <= 0) continue;

    const attackerBullets = Array.isArray(attacker.bullets) ? attacker.bullets : [];
    for (let j = 0; j < attackerBullets.length; j++) {
      const bullet = attackerBullets[j];
      if (!bullet || !bullet.id || bulletSeen[bullet.id]) continue;
      bulletSeen[bullet.id] = true;

      for (let k = 0; k < playersNet.length; k++) {
        const target = playersNet[k];
        if (!target || target.id === attacker.id || !target.inGame) continue;
        if ((target.lives || 0) <= 0) continue;
        if ((target.invincibleUntil || 0) > now) continue;

        const r = player.radius + 3;
        if (distSq(bullet.x, bullet.y, target.x || 0, target.y || 0) < r * r) {
          applyAuthoritativeHitSafe(target.id, attacker.id, bullet.id);
          break;
        }
      }
    }
  }

  const killTarget = (room && room.killTarget) || 10;
  const roundEndsAt = room && room.roundEndsAt ? room.roundEndsAt : 0;
  let leader = null;

  for (let i = 0; i < playersNet.length; i++) {
    const p = playersNet[i];
    if (!p || !p.inGame) continue;
    if (!leader || (p.kills || 0) > (leader.kills || 0) || ((p.kills || 0) === (leader.kills || 0) && (p.score || 0) > (leader.score || 0))) {
      leader = p;
    }
  }

  if (leader && (leader.kills || 0) >= killTarget) {
    finishMatchSafe("kill_target", leader);
    return;
  }

  if (roundEndsAt && now >= roundEndsAt) {
    finishMatchSafe("time", leader);
  }
}

function renderMultiplayerBoard() {
  if (!mpScoreboardEl) return;

  if (!isMultiplayerArena()) {
    mpScoreboardEl.style.display = "none";
    return;
  }

  const room = getRoomStateSafe();
  const playersNet = getAllPlayersSafe()
    .filter(p => !!p.inGame)
    .sort((a, b) => {
      const killDiff = (b.kills || 0) - (a.kills || 0);
      if (killDiff) return killDiff;
      return (b.score || 0) - (a.score || 0);
    });

  const timeLeft = room && room.roundEndsAt ? Math.max(0, room.roundEndsAt - Date.now()) : 0;
  const timeLabel = room && room.roundEndsAt
    ? Math.ceil(timeLeft / 1000) + "s"
    : "--";
  const killTarget = (room && room.killTarget) || 10;

  mpScoreboardEl.style.display = "block";
  mpScoreboardEl.innerHTML =
    '<div style="font-weight:800;margin-bottom:6px;">FFA Scoreboard</div>' +
    '<div style="opacity:0.85;margin-bottom:8px;">First to ' + killTarget + ' | ' + timeLabel + '</div>' +
    playersNet.map((p, idx) => {
      const you = p.id === getLocalPlayerIdSafe() ? ' (You)' : '';
      return '<div style="display:flex;justify-content:space-between;gap:8px;margin:3px 0;">' +
        '<span>' + (idx + 1) + '. ' + p.name + you + '</span>' +
        '<span>K ' + (p.kills || 0) + ' / D ' + (p.deathCount || 0) + '</span>' +
      '</div>';
    }).join('');
}

// ======================================================
// SHIP + SKIN SYSTEM
// ======================================================
function getSelectedShip() {
  let id =
    window.selectedShipId ||
    window.selectedCharacter || // legacy name
    localStorage.getItem("selectedShipId") ||
    localStorage.getItem("selectedCharacter"); // legacy support

  const idxRaw = localStorage.getItem("selectedShipIndex");
  const idx = idxRaw !== null ? Number(idxRaw) : NaN;

  if (!id && Number.isFinite(idx) && ships[idx]) return ships[idx];

  const ship = ships.find(s => s.id === id);
  return ship || ships[0];
}

function getSafeSkin() {
  if (typeof getSelectedSkin === "function") return getSelectedSkin();
  return { color: "white", glow: false, type: "solid" };
}

// ======================================================
// INPUT (KEYBOARD)
// ======================================================
window.addEventListener("keydown", e => {
  keys[e.code] = true;
  if (e.code === "Space") e.preventDefault();
});
window.addEventListener("keyup", e => (keys[e.code] = false));

// ======================================================
// MOBILE JOYSTICK
// ======================================================
const joystick = document.getElementById("joystick");
const stick = document.getElementById("stick");

let joyActive = false;
let joyX = 0;
let joyY = 0;
let joystickTouchId = null;

joystick.addEventListener(
  "touchstart",
  e => {
    joystickTouchId = e.changedTouches[0].identifier;
    joyActive = true;
    e.preventDefault();
  },
  { passive: false }
);

joystick.addEventListener(
  "touchmove",
  e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joystickTouchId) {
        const rect = joystick.getBoundingClientRect();
        const x = t.clientX - rect.left - rect.width / 2;
        const y = t.clientY - rect.top - rect.height / 2;
        const max = rect.width / 2 - 20;

        const dist = Math.min(max, Math.hypot(x, y));
        const a = Math.atan2(y, x);

        joyX = Math.cos(a) * (dist / max);
        joyY = Math.sin(a) * (dist / max);

        stick.style.left = rect.width / 2 - 30 + joyX * max + "px";
        stick.style.top = rect.height / 2 - 30 + joyY * max + "px";
      }
    }
    e.preventDefault();
  },
  { passive: false }
);

joystick.addEventListener("touchend", () => {
  joyActive = false;
  joyX = joyY = 0;
  joystickTouchId = null;
  stick.style.left = "42px";
  stick.style.top = "42px";
});

// ======================================================
// MOBILE FIRE
// ======================================================
const fireBtn = document.getElementById("fire-btn");
fireBtn.addEventListener(
  "touchstart",
  e => {
    fireHeld = true;
    e.preventDefault();
  },
  { passive: false }
);
fireBtn.addEventListener("touchend", () => (fireHeld = false));

function getGamepadButtonValue(pad, idx) {
  if (!pad || !pad.buttons || !pad.buttons[idx]) return 0;
  const btn = pad.buttons[idx];
  if (typeof btn.value === "number") return btn.value;
  return btn.pressed ? 1 : 0;
}

function gamepadButtonPressed(pad, idx) {
  return !!(pad && pad.buttons && pad.buttons[idx] && pad.buttons[idx].pressed);
}

function trimGamepadLabel(rawId) {
  const id = String(rawId || "").trim();
  if (!id) return "Connected";
  const cleaned = id.replace(/\(.*?\)/g, "").trim();
  return (cleaned || id).slice(0, 42);
}

function isPlayStationPad(pad) {
  const id = String((pad && pad.id) || "").toLowerCase();
  return id.includes("playstation") || id.includes("dualshock") || id.includes("dualsense") || id.includes("wireless controller");
}

function setControllerStatus(connected, label) {
  if (!controllerStatusEl) return;

  const isConnected = !!connected;
  const text = isConnected ? `Controller: ${label || "Connected"}` : "Controller: Not connected";

  if (lastGamepadConnected === isConnected && lastGamepadStatusLabel === text) return;
  lastGamepadConnected = isConnected;
  lastGamepadStatusLabel = text;

  controllerStatusEl.style.display = "block";
  controllerStatusEl.textContent = text;
  controllerStatusEl.style.borderColor = isConnected ? "rgba(98,255,150,0.7)" : "rgba(255,255,255,0.25)";
  controllerStatusEl.style.color = isConnected ? "#b8ffd0" : "rgba(255,255,255,0.82)";
}

function readGamepadInput() {
  const neutral = { rotate: 0, thrust: 0, brake: 0, firing: false, connected: false };

  if (!navigator.getGamepads) {
    if (controllerStatusEl) controllerStatusEl.style.display = "none";
    return neutral;
  }

  const pads = navigator.getGamepads();
  let pad = activeGamepadIndex !== null ? pads[activeGamepadIndex] : null;

  if (!pad || !pad.connected) {
    pad = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        pad = pads[i];
        activeGamepadIndex = pad.index;
        break;
      }
    }
  }

  if (!pad) {
    activeGamepadIndex = null;
    setControllerStatus(false, "");
    return neutral;
  }

  setControllerStatus(true, trimGamepadLabel(pad.id));

  const leftStickX = Number(pad.axes && pad.axes[0]) || 0;
  const rightStickX = Number(pad.axes && pad.axes[2]) || 0;
  const rightStickY = Number(
    pad.axes && (typeof pad.axes[3] === "number" ? pad.axes[3] : pad.axes[5])
  ) || 0;

  // Left stick is split by the X axis only: left half turns left, right half turns right.
  const rotate = Math.abs(leftStickX) >= GP_STICK_DEADZONE ? leftStickX : 0;

  const rightMag = Math.hypot(rightStickX, rightStickY);
  const rightAngleDeg = (Math.atan2(rightStickY, rightStickX) * 180 / Math.PI + 360) % 360;
  const rightInBottomThree = rightAngleDeg >= 22.5 && rightAngleDeg <= 157.5;
  const thrust = rightMag >= GP_STICK_DEADZONE && !rightInBottomThree ? Math.min(1, rightMag) : 0;
  const brake = rightMag >= GP_STICK_DEADZONE && rightInBottomThree ? Math.min(1, rightMag) : 0;

  const psPad = isPlayStationPad(pad);
  const faceShootButton = psPad ? 0 : 2;
  const rightTrigger = getGamepadButtonValue(pad, 7);
  const firing =
    rightTrigger >= GP_TRIGGER_DEADZONE ||
    gamepadButtonPressed(pad, faceShootButton);

  return { rotate, thrust, brake, firing, connected: true };
}

window.addEventListener("gamepadconnected", e => {
  if (!e.gamepad) return;
  activeGamepadIndex = e.gamepad.index;
  setControllerStatus(true, trimGamepadLabel(e.gamepad.id));
});

window.addEventListener("gamepaddisconnected", e => {
  if (!e.gamepad) return;
  if (activeGamepadIndex === e.gamepad.index) activeGamepadIndex = null;
  readGamepadInput();
});

if (navigator.getGamepads) {
  setControllerStatus(false, "");
}

// ======================================================
// 60 FPS / FIXED TIMESTEP LOOP (prevents stacking)
// ======================================================
const FIXED_DT_MS = 1000 / 60;
let _lastRafMs = 0;
let _accumMs = 0;
const MAX_STEPS_PER_FRAME = 5;

function runGame(rafMs) {
  if (!gameRunning) return;

  if (!_lastRafMs) _lastRafMs = rafMs;
  let frameMs = rafMs - _lastRafMs;
  _lastRafMs = rafMs;

  if (frameMs > 250) frameMs = 250;

  _accumMs += frameMs;

  let steps = 0;
  while (_accumMs >= FIXED_DT_MS && steps < MAX_STEPS_PER_FRAME) {
    update(FIXED_DT_MS);
    _accumMs -= FIXED_DT_MS;
    steps++;
  }

  draw();
  requestAnimationFrame(runGame);
}

// ======================================================
// GAME FLOW
// ======================================================
function startGame() {
  const multiplayerArena = isMultiplayerArena();

  if (!multiplayerArena) {
    resetWaves();
  }

  showScreen("game");
  mobileControls.style.display = "flex";

  const runs = (Number(localStorage.getItem("totalRuns")) || 0) + 1;
  localStorage.setItem("totalRuns", String(runs));

  if (typeof checkAchievement === "function") {
    checkAchievement("play_1_run");
    if (runs >= 5) checkAchievement("play_5_runs");
    if (runs >= 10) checkAchievement("play_10_runs");
    if (runs >= 20) checkAchievement("play_20_runs");
    if (runs >= 30) checkAchievement("play_30_runs");
    if (runs >= 50) checkAchievement("play_50_runs");
    if (runs >= 75) checkAchievement("play_75_runs");
    if (runs >= 100) checkAchievement("play_100_runs");
    if (runs >= 200) checkAchievement("play_200_runs");
    if (runs >= 500) checkAchievement("play_500_runs");
  }

  try {
    const skin = typeof getSelectedSkin === "function" ? getSelectedSkin() : null;
    if (skin && skin.id === "default") {
      const dRuns = (Number(localStorage.getItem("defaultSkinRuns")) || 0) + 1;
      localStorage.setItem("defaultSkinRuns", String(dRuns));
      if (typeof checkAchievement === "function" && dRuns >= 5) checkAchievement("default_forever");
    }
  } catch (_) {}

  runStartMs = Date.now();
  waveStartMs = Date.now();
  waveTookHit = false;
  consecutiveNoHitWaves = 0;
  rapidKillCount = 0;
  lastKillMs = 0;
  spinMs = 0;
  panicFireMs = 0;

  gameRunning = true;
  lives = 4;
  score = 0;
  lastAuthorityLives = 4;

  bullets = [];
  particles = [];
  remotePlayers = [];
  remoteRenderState = Object.create(null);
  remoteDeathCounts = {};
  absorbedBulletIds = Object.create(null);

  resetPlayer(true);
  invincibleTimer = 180;

  if (multiplayerArena) {
    const localNet = getLocalPlayerStateSafe();
    const spawn = localNet ? { x: localNet.x || 400, y: localNet.y || 300 } : getSpawnPointSafe();
    player.x = spawn.x;
    player.y = spawn.y;
    player.angle = localNet && typeof localNet.angle === "number" ? localNet.angle : 0;
    invincible = true;
    invincibleTimer = 120;
    score = localNet && typeof localNet.score === "number" ? localNet.score : 0;
    lives = localNet && typeof localNet.lives === "number" ? localNet.lives : 4;
    lastAuthorityLives = lives;
  }

  lastShot = 0;
  fireHeld = false;
  mpLastSyncMs = 0;
  mpLastBulletSyncMs = 0;

  if (window.EnemySystem && typeof window.EnemySystem.reset === "function") {
    window.EnemySystem.reset();
  }

  _lastRafMs = 0;
  _accumMs = 0;

  updateHUD();
  renderMultiplayerBoard();
  if (multiplayerArena) updateHUD();
  if (multiplayerArena) syncMultiplayerState(true);
  requestAnimationFrame(runGame);
}

function gameOver() {
  gameRunning = false;
  mobileControls.style.display = "none";
  if (mpScoreboardEl) mpScoreboardEl.style.display = "none";

  if (window.Multiplayer && typeof window.Multiplayer.updateLocalPlayer === "function") {
    window.Multiplayer.updateLocalPlayer({ score, lives: 0, inGame: false });
  }

  if (typeof window.setGameOverMode === "function") {
    window.setGameOverMode("pve");
  }

  showScreen("gameover");

  if (typeof handleGameOverNameEntry === "function") {
    handleGameOverNameEntry(score);
  }

  const overs = (Number(localStorage.getItem("totalGameOvers")) || 0) + 1;
  localStorage.setItem("totalGameOvers", String(overs));

  if (typeof checkAchievement === "function" && overs === 1) {
    checkAchievement("first_game_over");
  }
}

function resetPlayer(initial = false) {
  player.x = canvas.width / 2;
  player.y = canvas.height / 2;
  player.vx = player.vy = 0;
  player.angle = 0;
  invincible = true;
  invincibleTimer = initial ? 0 : 120;
}

// ======================================================
// SHOOTING
// ======================================================
function shoot() {
  const now = Date.now();
  if (now - lastShot < 250) return;
  if (isMultiplayerArena() && lives <= 0) return;
  lastShot = now;

  sfxShoot.currentTime = 0;
  sfxShoot.play();

  bullets.push({
    id: "b_" + now + "_" + Math.random().toString(36).slice(2, 7),
    x: player.x,
    y: player.y,
    vx: Math.cos(player.angle) * 6,
    vy: Math.sin(player.angle) * 6,
    life: 60
  });

  if (isMultiplayerArena()) {
    mpLastBulletSyncMs = 0;
    syncMultiplayerState(false);
  }
}

// ======================================================
// PARTICLES
// ======================================================
function spawnDebris(x, y, vx, vy) {
  sfxExplosion.currentTime = 0;
  sfxExplosion.play();

  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = Math.random() * 2 + 1;
    particles.push({
      x,
      y,
      vx: vx * 0.3 + Math.cos(a) * s,
      vy: vy * 0.3 + Math.sin(a) * s,
      life: 40,
      angle: a
    });
  }
}

// ======================================================
// UPDATE
// ======================================================
function update(dtMs) {
  const multiplayerArena = isMultiplayerArena();
  updateRemotePlayersRenderState(dtMs, multiplayerArena);

  if (multiplayerArena) {
    reconcileLocalPlayerFromAuthority();
    if (!SERVER_AUTHORITATIVE_HITS) runHostAuthorityTick();
  }

  const localNet = multiplayerArena ? getLocalPlayerStateSafe() : null;
  const canControl = !multiplayerArena || (localNet && (localNet.lives || 0) > 0);
  const gamepadInput = readGamepadInput();

  if (canControl) {
    let rotateInput = 0;
    if (keys["ArrowLeft"] || keys["KeyA"]) rotateInput -= 1;
    if (keys["ArrowRight"] || keys["KeyD"]) rotateInput += 1;
    rotateInput += gamepadInput.rotate;
    rotateInput = Math.max(-1, Math.min(1, rotateInput));
    if (rotateInput) player.angle += rotateInput * GP_ROTATE_SPEED;

    let thrustApplied = false;
    const thrustInput = Math.max((keys["ArrowUp"] || keys["KeyW"]) ? 1 : 0, gamepadInput.thrust);
    if (thrustInput > 0) {
      player.vx += Math.cos(player.angle) * GP_THRUST_POWER * thrustInput;
      player.vy += Math.sin(player.angle) * GP_THRUST_POWER * thrustInput;
      thrustApplied = true;
    }

    if (joyActive) {
      const mag = Math.hypot(joyX, joyY);
      if (mag > JOY_DEADZONE) {
        const target = Math.atan2(joyY, joyX);
        const d = Math.atan2(Math.sin(target - player.angle), Math.cos(target - player.angle));
        player.angle += d * JOY_ROTATE_SPEED;
        player.vx += Math.cos(player.angle) * mag * JOY_THRUST_POWER;
        player.vy += Math.sin(player.angle) * mag * JOY_THRUST_POWER;
        thrustApplied = true;
      }
    }

    if (!thrustApplied && gamepadInput.brake > 0) {
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 0) {
        const decel = GP_BRAKE_DECEL * gamepadInput.brake;
        const nextSpeed = Math.max(0, speed - decel);
        if (nextSpeed <= GP_BRAKE_STOP_EPS) {
          player.vx = 0;
          player.vy = 0;
        } else {
          const scale = nextSpeed / speed;
          player.vx *= scale;
          player.vy *= scale;
        }
      } else {
        player.vx = 0;
        player.vy = 0;
      }
    }

    if (keys["Space"] || fireHeld || gamepadInput.firing) shoot();

    player.x += player.vx;
    player.y += player.vy;
    player.vx *= 0.99;
    player.vy *= 0.99;
    wrap(player);
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    b.life--;
    wrap(b);
    if (b.life <= 0) bullets.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }

  if (!multiplayerArena && window.EnemySystem && typeof window.EnemySystem.update === "function") {
    window.EnemySystem.update(dtMs, {
      canvas,
      player,
      bullets,
      wrap,
      distSq,
      spawnDebris,
      onPlayerHit: () => {
        if (!invincible) {
          lives--;
          waveTookHit = true;
          updateHUD();
          sfxHit.currentTime = 0;
          sfxHit.play();
          shakeTime = 15;
          shakeStrength = 8;
          lives <= 0 ? gameOver() : resetPlayer();
        }
      },
      onEnemyKilled: (meta) => {
        if (meta && meta.kind === "asteroid") {
          const size = meta.size;
          addCoins(size === "large" ? 5 : size === "medium" ? 10 : 20);
          addXP(size === "large" ? 5 : size === "medium" ? 8 : 15);
          score += size === "large" ? 20 : size === "medium" ? 50 : 100;

          const totalKills = (Number(localStorage.getItem("totalKills")) || 0) + 1;
          localStorage.setItem("totalKills", String(totalKills));

          if (typeof checkAchievement === "function") {
            if (totalKills >= 1) checkAchievement("first_kill");
            if (totalKills >= 25) checkAchievement("kills_25");
            if (totalKills >= 100) checkAchievement("kills_100");
            if (totalKills >= 500) checkAchievement("kills_500");
            if (totalKills >= 2000) checkAchievement("kills_2000");
            if (totalKills >= 10000) checkAchievement("kills_10000");
            if (totalKills >= 50000) checkAchievement("kills_50000");
            if (totalKills >= 100000) checkAchievement("kills_100000");
            if (totalKills >= 250000) checkAchievement("kills_250000");
            if (totalKills >= 500000) checkAchievement("kills_500000");
            if (totalKills >= 750000) checkAchievement("kills_750000");
            if (totalKills >= 1000000) checkAchievement("kills_1000000");
            if (totalKills >= 2500000) checkAchievement("kills_2500000");
            if (totalKills >= 5000000) checkAchievement("kills_5000000");
            if (totalKills >= 10000000) checkAchievement("kills_10000000");
          }

          const nowScoreMs = Date.now();
          if (nowScoreMs - lastKillMs <= 1200) rapidKillCount++;
          else rapidKillCount = 1;
          lastKillMs = nowScoreMs;

          if (typeof checkAchievement === "function") {
            if (rapidKillCount >= 3) checkAchievement("multi_kill_3");
            if (rapidKillCount >= 5) checkAchievement("multi_kill_5");
          }

          if (meta && typeof meta.x === "number") {
            const closeR = player.radius + (meta.radius || 0) + 12;
            const close = distSq(player.x, player.y, meta.x, meta.y) <= closeR * closeR;
            if (close && typeof checkAchievement === "function") checkAchievement("point_blank");
          }

          updateHUD();
        } else if (meta && meta.kind === "sniper") {
          addCoins(25);
          addXP(25);
          score += 250;
          if (typeof checkAchievement === "function") checkAchievement("first_sniper_kill");
          updateHUD();
        } else if (meta && meta.kind === "orbital") {
          addCoins(35);
          addXP(35);
          score += 350;
          if (typeof checkAchievement === "function") checkAchievement("first_orbital_kill");
          updateHUD();
        } else if (meta && meta.kind === "boss") {
          const tier = Math.max(1, Number(meta.tier) || Math.floor((Number(meta.wave) || 10) / 10));
          addCoins(180 + tier * 45);
          addXP(160 + tier * 40);
          score += 1800 + tier * 600;

          const totalBossKills = (Number(localStorage.getItem("totalBossKills")) || 0) + 1;
          localStorage.setItem("totalBossKills", String(totalBossKills));

          updateHUD();
        }
      }
    });
  }

  if (!multiplayerArena) {
    updateWaves();
  } else {
    syncMultiplayerState(false);
  }

  renderMultiplayerBoard();
  if (multiplayerArena) updateHUD();

  if (typeof checkAchievement === "function" && runStartMs) {
    const aliveMs = Date.now() - runStartMs;
    if (aliveMs >= 10 * 60 * 1000) checkAchievement("survivor_10min");
  }

  const spinning =
    keys["ArrowLeft"] || keys["KeyA"] || keys["ArrowRight"] || keys["KeyD"] ||
    (joyActive && Math.hypot(joyX, joyY) > 0.35) ||
    Math.abs(gamepadInput.rotate) > 0.35;

  if (spinning && canControl) spinMs += dtMs;
  else spinMs = 0;

  if (spinMs >= 10000 && typeof checkAchievement === "function") checkAchievement("spin_master");

  const firing = keys["Space"] || fireHeld || gamepadInput.firing;
  if (firing && canControl) panicFireMs += dtMs;
  else panicFireMs = 0;

  if (panicFireMs >= 5000 && typeof checkAchievement === "function") checkAchievement("panic_fire");

  if (invincible && invincibleTimer-- <= 0) invincible = false;
  if (shakeTime > 0) shakeTime--;
}
// ======================================================
// UTIL
// ======================================================
function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function wrap(o) {
  if (o.x < 0) o.x = canvas.width;
  if (o.x > canvas.width) o.x = 0;
  if (o.y < 0) o.y = canvas.height;
  if (o.y > canvas.height) o.y = 0;
}

function applySkinPaint(ctx, skin, timeSec) {
  const fallback = "#ffffff";
  const glowOn = !!(skin && skin.glow);

  let fill = fallback;
  let stroke = fallback;

  const type = skin && skin.type ? skin.type : "solid";

  if (type === "solid") {
    fill = skin.color || fallback;
    stroke = fill;
  } else if (type === "dual") {
    const c1 = skin.c1 || fallback;
    const c2 = skin.c2 || fallback;
    const g = ctx.createLinearGradient(-16, -16, 16, 16);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    fill = g;
    stroke = g;
  } else if (type === "rainbow") {
    const shift = (timeSec * 0.35) % 1;
    const g = ctx.createLinearGradient(-18, 0, 18, 0);

    const stops = [
      [0.00, "hsl(0,100%,60%)"],
      [0.16, "hsl(60,100%,60%)"],
      [0.33, "hsl(120,100%,60%)"],
      [0.50, "hsl(180,100%,60%)"],
      [0.66, "hsl(240,100%,60%)"],
      [0.83, "hsl(280,100%,60%)"],
      [1.00, "hsl(320,100%,60%)"],
    ];

    for (const [p, c] of stops) {
      let sp = p + shift;
      if (sp > 1) sp -= 1;
      g.addColorStop(sp, c);
    }

    fill = g;
    stroke = g;
  } else {
    fill = (skin && skin.color && typeof skin.color === "string") ? skin.color : fallback;
    stroke = fill;
  }

  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;

  if (glowOn) {
    ctx.shadowColor = (typeof stroke === "string") ? stroke : fallback;
    ctx.shadowBlur = 10;
  } else {
    ctx.shadowBlur = 0;
  }

  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

function drawRemotePlayer(remote) {
  ctx.save();
  ctx.translate(remote.x, remote.y);
  ctx.rotate(remote.angle || 0);
  ctx.strokeStyle = "#68d8ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#68d8ff";
  ctx.font = "12px Orbitron, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(remote.name || "Pilot", remote.x, remote.y - 18);
  ctx.restore();
}

function drawRemoteBullets() {
  const remoteBullets = getFlattenedRemoteBullets();
  ctx.fillStyle = "#68d8ff";
  for (let i = 0; i < remoteBullets.length; i++) {
    const b = remoteBullets[i];
    ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
  }
}

// ======================================================
// DRAW
// ======================================================
function draw() {
  const multiplayerArena = isMultiplayerArena();
  const localNet = multiplayerArena ? getLocalPlayerStateSafe() : null;
  const localAlive = !multiplayerArena || (localNet && (localNet.lives || 0) > 0);

  ctx.save();

  if (shakeTime > 0) {
    ctx.translate(
      (Math.random() - 0.5) * shakeStrength,
      (Math.random() - 0.5) * shakeStrength
    );
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (localAlive && (!invincible || Math.floor(invincibleTimer / 10) % 2 === 0)) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);

    const ship = getSelectedShip();
    const skin = getSafeSkin();

    applySkinPaint(ctx, skin, Date.now() / 1000);
    ship.draw(ctx);
    ctx.restore();
  }

  for (let i = 0; i < remotePlayers.length; i++) {
    const remote = remotePlayers[i];
    if ((remote.lives || 0) <= 0) continue;
    drawRemotePlayer(remote);
  }

  if (multiplayerArena) drawRemoteBullets();

  ctx.fillStyle = "white";
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
  }

  if (!multiplayerArena && window.EnemySystem && typeof window.EnemySystem.draw === "function") {
    window.EnemySystem.draw(ctx);
  }

  ctx.strokeStyle = "white";
  ctx.lineWidth = 1;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - Math.cos(p.angle) * 6, p.y - Math.sin(p.angle) * 6);
    ctx.stroke();
  }

  ctx.restore();
}

// ======================================================
// HUD + WAVE HOOK
// ======================================================
function updateHUD() {
  if (!livesEl || !scoreEl || !waveEl) return;
  const formatNum = typeof window.formatNumber === "function"
    ? window.formatNumber
    : (n) => String(Number(n) || 0);
  if (isMultiplayerArena()) {
    const room = getRoomStateSafe();
    const local = getLocalPlayerStateSafe();
    const respawnAt = local && local.respawnAt ? local.respawnAt : 0;
    const respawnLeft = Math.max(0, respawnAt - Date.now());
    const kills = local && typeof local.kills === "number" ? local.kills : 0;
    const roundLeft = room && room.roundEndsAt ? Math.max(0, room.roundEndsAt - Date.now()) : 0;

    livesEl.textContent = lives > 0
      ? "\u2764\uFE0F".repeat(Math.max(0, lives))
      : `Respawn ${Math.max(1, Math.ceil(respawnLeft / 1000))}`;

    scoreEl.textContent = `Score: ${formatNum(score)} | Kills: ${formatNum(kills)} | Coins: ${formatNum(window.coins)}`;
    waveEl.textContent = `Arena ${Math.max(0, Math.ceil(roundLeft / 1000))}s`;
    return;
  }

  livesEl.textContent = "\u2764\uFE0F".repeat(Math.max(0, lives));
  scoreEl.textContent = `Score: ${formatNum(score)} | Coins: ${formatNum(window.coins)}`;
  waveEl.textContent = `Wave ${getCurrentWave()}`;
}
// called by waves.js on completion
window.onWaveCompleted = function (waveNumber, spawnCount) {
  if (!waveTookHit && typeof checkAchievement === "function") {
    checkAchievement("no_hit_wave");
    consecutiveNoHitWaves++;
    if (consecutiveNoHitWaves >= 3) checkAchievement("three_no_hit_waves");
  } else {
    consecutiveNoHitWaves = 0;
  }

  if (lives === 1 && typeof checkAchievement === "function") {
    checkAchievement("last_life_clear");
    checkAchievement("lucky_escape");
  }

  if (spawnCount >= 12 && typeof checkAchievement === "function") {
    checkAchievement("screen_clear");
  }

  const elapsed = Date.now() - waveStartMs;
  if (elapsed <= 11000 && typeof checkAchievement === "function") {
    checkAchievement("fast_clear");
  }

  waveStartMs = Date.now();
  waveTookHit = false;
};

window.onMultiplayerMatchEnded = function (roomData) {
  const key = JSON.stringify([roomData && roomData.winnerId, roomData && roomData.endedAt, roomData && roomData.endReason]);
  if (key === lastMatchEndKey) return;
  lastMatchEndKey = key;

  if (typeof window.setGameOverMode === "function") {
    window.setGameOverMode("multiplayer");
  }

  gameRunning = false;
  mobileControls.style.display = "none";
  if (mpScoreboardEl) mpScoreboardEl.style.display = "none";

  const summaryDiv = document.getElementById("score-summary");
  const nameWrapper = document.getElementById("name-entry-wrapper");
  const winnerName = roomData && roomData.winnerName ? roomData.winnerName : "No winner";
  const reason = roomData && roomData.endReason === "time" ? "Time limit" : "Kill target reached";

  if (summaryDiv) {
    summaryDiv.textContent = reason + ' | Winner: ' + winnerName + ' | Your Score: ' + score;
  }
  if (nameWrapper) nameWrapper.style.display = "none";

  showScreen("gameover");
};

// expose startGame for other scripts
window.startGame = startGame;

























