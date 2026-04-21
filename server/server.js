const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 10000);
const MAX_PLAYERS = 4;
const KILL_TARGET = 10;
const ROUND_DURATION_MS = 3 * 60 * 1000;
const RESPAWN_MS = 2500;
const SPAWN_INVINCIBLE_MS = 1800;
const ROOM_BROADCAST_MIN_MS = 25;
const ROOM_TICK_MS = 33;
const PLAYER_HIT_RADIUS = 15;
const BULLET_ABSORB_TTL_MS = 2200;
const SPAWN_POINTS = [
  { x: 120, y: 100 },
  { x: 680, y: 100 },
  { x: 120, y: 500 },
  { x: 680, y: 500 }
];

const rooms = new Map();
const WEB_ROOT = path.resolve(__dirname, "..");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wav": "audio/wav",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function nowMs() {
  return Date.now();
}

function distSq(ax, ay, bx, by) {
  const dx = (Number(ax) || 0) - (Number(bx) || 0);
  const dy = (Number(ay) || 0) - (Number(by) || 0);
  return dx * dx + dy * dy;
}

function genRoomId() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function safeName(raw, playerId) {
  const s = String(raw || "").trim();
  if (s) return s.slice(0, 16);
  return "Pilot" + String(playerId || "").slice(-4).toUpperCase();
}

function safeShipId(raw) {
  return String(raw || "classic").slice(0, 24);
}

function safeNum(raw, fallback = 0) {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function safeInt(raw, fallback = 0) {
  return Math.round(safeNum(raw, fallback));
}

function sanitizeBulletList(raw) {
  const arr = Array.isArray(raw) ? raw : [];
  const out = [];
  const start = Math.max(0, arr.length - 20);
  for (let i = start; i < arr.length; i++) {
    const b = arr[i];
    if (!b || !b.id) continue;
    out.push({
      id: String(b.id),
      x: safeInt(b.x, 0),
      y: safeInt(b.y, 0),
      vx: safeNum(b.vx, 0),
      vy: safeNum(b.vy, 0),
      life: Math.max(0, Math.min(120, safeInt(b.life, 0)))
    });
  }
  return out;
}

function send(ws, payload) {
  if (!ws || ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function emitError(ws, message) {
  send(ws, { type: "error", message: String(message || "Unknown error") });
}

function serveStatic(req, res) {
  let urlPath = "/";
  try {
    urlPath = decodeURIComponent(String((req && req.url) || "/").split("?")[0]);
  } catch (_) {
    res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
    res.end("Bad request\n");
    return;
  }

  if (urlPath === "/") urlPath = "/index.html";

  const rootLower = WEB_ROOT.toLowerCase();
  const target = path.resolve(WEB_ROOT, "." + urlPath);
  const targetLower = target.toLowerCase();
  if (!(targetLower === rootLower || targetLower.startsWith(rootLower + path.sep.toLowerCase()))) {
    res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
    res.end("Forbidden\n");
    return;
  }

  fs.stat(target, (err, stat) => {
    if (err || !stat) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found\n");
      return;
    }

    const filePath = stat.isDirectory() ? path.join(target, "index.html") : target;
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found\n");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";
      res.writeHead(200, { "content-type": contentType });
      res.end(data);
    });
  });
}

function baseRoomState(room) {
  return {
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    status: room.status,
    visibility: room.visibility,
    createdAt: room.createdAt,
    killTarget: room.killTarget,
    roundDurationMs: room.roundDurationMs,
    roundEndsAt: room.roundEndsAt,
    winnerId: room.winnerId,
    winnerName: room.winnerName,
    endReason: room.endReason,
    endedAt: room.endedAt
  };
}

function sortedPlayers(room) {
  const arr = Array.from(room.players.values());
  const hostId = room.hostId;
  arr.sort((a, b) => {
    const ah = a.id === hostId;
    const bh = b.id === hostId;
    if (ah && !bh) return -1;
    if (!ah && bh) return 1;
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return String(a.id).localeCompare(String(b.id));
  });
  return arr;
}

function getSpawnPointForPlayer(room, playerId) {
  const ordered = sortedPlayers(room);
  const idx = Math.max(0, ordered.findIndex(p => p.id === playerId));
  return SPAWN_POINTS[idx % SPAWN_POINTS.length];
}

function serializePlayerFull(p) {
  return {
    id: p.id,
    name: p.name,
    shipId: p.shipId,
    ready: !!p.ready,
    connected: !!p.connected,
    inGame: !!p.inGame,
    x: Number(p.x) || 0,
    y: Number(p.y) || 0,
    angle: Number(p.angle) || 0,
    vx: Number(p.vx) || 0,
    vy: Number(p.vy) || 0,
    lives: Number(p.lives) || 0,
    score: Number(p.score) || 0,
    kills: Number(p.kills) || 0,
    deathCount: Number(p.deathCount) || 0,
    lastHitBy: p.lastHitBy || null,
    respawnAt: Number(p.respawnAt) || 0,
    invincibleUntil: Number(p.invincibleUntil) || 0,
    bullets: Array.isArray(p.bullets) ? p.bullets : [],
    joinedAt: Number(p.joinedAt) || 0,
    updatedAt: Number(p.updatedAt) || 0
  };
}

function serializePlayerCompact(p) {
  return {
    id: p.id,
    name: p.name,
    connected: !!p.connected,
    inGame: !!p.inGame,
    x: Number(p.x) || 0,
    y: Number(p.y) || 0,
    angle: Number(p.angle) || 0,
    vx: Number(p.vx) || 0,
    vy: Number(p.vy) || 0,
    lives: Number(p.lives) || 0,
    score: Number(p.score) || 0,
    kills: Number(p.kills) || 0,
    deathCount: Number(p.deathCount) || 0,
    lastHitBy: p.lastHitBy || null,
    respawnAt: Number(p.respawnAt) || 0,
    invincibleUntil: Number(p.invincibleUntil) || 0,
    bullets: Array.isArray(p.bullets) ? p.bullets : [],
    joinedAt: Number(p.joinedAt) || 0,
    updatedAt: Number(p.updatedAt) || 0
  };
}

function roomSnapshot(room, options) {
  const compact = !!(options && options.compact);
  const players = sortedPlayers(room).map(p => (compact ? serializePlayerCompact(p) : serializePlayerFull(p)));

  return {
    roomId: room.id,
    room: baseRoomState(room),
    players
  };
}

function flushBroadcast(room, options) {
  const snap = roomSnapshot(room, options);
  for (const p of room.players.values()) {
    send(p.ws, { type: "state", ...snap });
  }
  room._lastBroadcastMs = nowMs();
}

function broadcastRoom(room, immediate = true, options) {
  if (!room) return;
  const compact = !!(options && options.compact);

  if (immediate || room.status !== "in_game") {
    if (room._broadcastTimer) {
      clearTimeout(room._broadcastTimer);
      room._broadcastTimer = null;
      room._pendingBroadcastCompact = false;
    }
    flushBroadcast(room, options);
    return;
  }

  const lastMs = Number(room._lastBroadcastMs) || 0;
  const elapsed = nowMs() - lastMs;
  const waitMs = Math.max(0, ROOM_BROADCAST_MIN_MS - elapsed);

  if (waitMs <= 0) {
    flushBroadcast(room, options);
    return;
  }

  if (room._broadcastTimer) {
    if (!compact) room._pendingBroadcastCompact = false;
    return;
  }

  room._pendingBroadcastCompact = compact;
  room._broadcastTimer = setTimeout(() => {
    const useCompact = !!room._pendingBroadcastCompact;
    room._broadcastTimer = null;
    room._pendingBroadcastCompact = false;
    flushBroadcast(room, useCompact ? { compact: true } : undefined);
  }, waitMs);
}

function attachClientToRoom(client, room) {
  room.players.set(client.playerId, {
    id: client.playerId,
    ws: client.ws,
    name: safeName(client.playerName, client.playerId),
    shipId: safeShipId(client.shipId),
    ready: false,
    connected: true,
    inGame: false,
    x: 400,
    y: 300,
    angle: 0,
    vx: 0,
    vy: 0,
    lives: 4,
    score: 0,
    kills: 0,
    deathCount: 0,
    lastHitBy: null,
    respawnAt: 0,
    invincibleUntil: 0,
    bullets: [],
    joinedAt: nowMs(),
    updatedAt: nowMs()
  });
  client.roomId = room.id;
}

function leaveRoom(client) {
  const roomId = client.roomId;
  if (!roomId) return;
  const room = rooms.get(roomId);
  client.roomId = null;
  if (!room) return;

  room.players.delete(client.playerId);

  if (!room.players.size) {
    if (room._broadcastTimer) {
      clearTimeout(room._broadcastTimer);
      room._broadcastTimer = null;
    }
    room._pendingBroadcastCompact = false;
    rooms.delete(room.id);
    return;
  }

  if (room.hostId === client.playerId) {
    room.hostId = sortedPlayers(room)[0].id;
  }

  broadcastRoom(room);
}

function createRoom(client, visibility, hostReady) {
  leaveRoom(client);

  let id = genRoomId();
  while (rooms.has(id)) id = genRoomId();

  const room = {
    id,
    hostId: client.playerId,
    maxPlayers: MAX_PLAYERS,
    status: "lobby",
    visibility: visibility === "private" ? "private" : "public",
    createdAt: nowMs(),
    killTarget: KILL_TARGET,
    roundDurationMs: ROUND_DURATION_MS,
    roundEndsAt: 0,
    winnerId: null,
    winnerName: null,
    endReason: null,
    endedAt: 0,
    players: new Map()
  };

  rooms.set(id, room);
  attachClientToRoom(client, room);
  const p = room.players.get(client.playerId);
  p.ready = !!hostReady;

  broadcastRoom(room);
}

function joinRoom(client, roomId) {
  const id = String(roomId || "").trim().toUpperCase();
  if (!id) return emitError(client.ws, "Enter a room code.");

  const room = rooms.get(id);
  if (!room) return emitError(client.ws, "Room not found.");
  if (room.status !== "lobby") return emitError(client.ws, "That match is not joinable.");
  if (room.players.size >= room.maxPlayers) return emitError(client.ws, "Room is full.");

  leaveRoom(client);
  attachClientToRoom(client, room);
  broadcastRoom(room);
}

function quickMatch(client) {
  leaveRoom(client);

  const candidates = Array.from(rooms.values())
    .filter(r => r.visibility === "public" && r.status === "lobby" && r.players.size < r.maxPlayers)
    .sort((a, b) => {
      if (b.players.size !== a.players.size) return b.players.size - a.players.size;
      return b.createdAt - a.createdAt;
    });

  if (candidates.length) {
    attachClientToRoom(client, candidates[0]);
    broadcastRoom(candidates[0]);
    return;
  }

  createRoom(client, "public", true);
}

function patchPlayer(target, patch) {
  const next = { ...target, ...patch, updatedAt: nowMs() };
  next.name = safeName(next.name, target.id);
  next.shipId = safeShipId(next.shipId);
  next.x = safeNum(next.x, target.x || 0);
  next.y = safeNum(next.y, target.y || 0);
  next.angle = safeNum(next.angle, target.angle || 0);
  next.vx = safeNum(next.vx, target.vx || 0);
  next.vy = safeNum(next.vy, target.vy || 0);
  next.bullets = sanitizeBulletList(next.bullets);
  return next;
}

function getLeader(room) {
  return sortedPlayers(room)
    .filter(p => !!p.inGame)
    .sort((a, b) => {
      const killDiff = (Number(b.kills) || 0) - (Number(a.kills) || 0);
      if (killDiff) return killDiff;
      return (Number(b.score) || 0) - (Number(a.score) || 0);
    })[0] || null;
}

function getRoomAbsorbMap(room) {
  if (!room._absorbedBulletUntil) room._absorbedBulletUntil = Object.create(null);
  return room._absorbedBulletUntil;
}

function cleanupAbsorbedBullets(room, now) {
  const cache = getRoomAbsorbMap(room);
  const ids = Object.keys(cache);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if ((cache[id] || 0) <= now) delete cache[id];
  }
}

function isBulletAbsorbed(room, bulletId, now) {
  if (!bulletId) return false;
  const cache = getRoomAbsorbMap(room);
  return (cache[String(bulletId)] || 0) > now;
}

function markBulletAbsorbed(room, bulletId, now) {
  if (!bulletId) return;
  const cache = getRoomAbsorbMap(room);
  cache[String(bulletId)] = now + BULLET_ABSORB_TTL_MS;
}

function applyHitInRoom(room, targetId, attackerId, bulletId, now) {
  const target = room.players.get(targetId);
  const attacker = room.players.get(attackerId);
  if (!target || !attacker) return false;
  if (!target.inGame || (target.lives || 0) <= 0) return false;
  if ((target.invincibleUntil || 0) > now) return false;
  if (isBulletAbsorbed(room, bulletId, now)) return false;

  const bullets = Array.isArray(attacker.bullets) ? attacker.bullets : [];
  if (!bullets.some(b => b && b.id === bulletId)) return false;

  attacker.bullets = bullets.filter(b => !(b && b.id === bulletId));
  markBulletAbsorbed(room, bulletId, now);

  const nextLives = Math.max(0, (Number(target.lives) || 0) - 1);
  target.lastHitBy = attacker.id;
  target.bullets = [];
  target.vx = 0;
  target.vy = 0;
  target.lives = nextLives;
  target.updatedAt = now;

  if (nextLives <= 0) {
    target.deathCount = (Number(target.deathCount) || 0) + 1;
    target.respawnAt = now + RESPAWN_MS;
    target.invincibleUntil = 0;
    attacker.kills = (Number(attacker.kills) || 0) + 1;
    attacker.score = (Number(attacker.score) || 0) + 500;
  } else {
    target.invincibleUntil = now + 600;
    target.respawnAt = 0;
  }

  attacker.updatedAt = now;
  room.players.set(target.id, target);
  room.players.set(attacker.id, attacker);

  const winner = getLeader(room);
  if (winner && (winner.kills || 0) >= room.killTarget) {
    room.status = "finished";
    room.endReason = "kill_target";
    room.winnerId = winner.id;
    room.winnerName = winner.name;
    room.endedAt = now;
  }

  return true;
}

function processRoomMaintenance(room, now) {
  if (!room || room.status !== "in_game") return false;

  let changed = false;
  cleanupAbsorbedBullets(room, now);

  const fighters = sortedPlayers(room).filter(p => !!p.inGame);
  for (let i = 0; i < fighters.length; i++) {
    const attacker = fighters[i];
    if (!attacker || (attacker.lives || 0) <= 0) continue;

    const bullets = Array.isArray(attacker.bullets) ? attacker.bullets : [];
    for (let j = 0; j < bullets.length; j++) {
      const bullet = bullets[j];
      if (!bullet || !bullet.id || isBulletAbsorbed(room, bullet.id, now)) continue;

      for (let k = 0; k < fighters.length; k++) {
        const target = fighters[k];
        if (!target || target.id === attacker.id || (target.lives || 0) <= 0) continue;
        if ((target.invincibleUntil || 0) > now) continue;

        if (distSq(bullet.x, bullet.y, target.x || 0, target.y || 0) < PLAYER_HIT_RADIUS * PLAYER_HIT_RADIUS) {
          if (applyHitInRoom(room, target.id, attacker.id, bullet.id, now)) {
            changed = true;
          }
          break;
        }
      }
    }
  }

  for (const p of room.players.values()) {
    if (!p || !p.inGame) continue;
    const respawnAt = Number(p.respawnAt) || 0;
    const lives = Number(p.lives) || 0;
    if (lives > 0 || respawnAt <= 0 || now < respawnAt) continue;

    const sp = getSpawnPointForPlayer(room, p.id);
    room.players.set(p.id, patchPlayer(p, {
      x: sp.x,
      y: sp.y,
      angle: 0,
      vx: 0,
      vy: 0,
      lives: 4,
      respawnAt: 0,
      invincibleUntil: now + SPAWN_INVINCIBLE_MS,
      bullets: []
    }));
    changed = true;
  }

  if (room.roundEndsAt && now >= room.roundEndsAt) {
    const leader = getLeader(room);
    room.status = "finished";
    room.endReason = "time";
    room.winnerId = leader ? leader.id : null;
    room.winnerName = leader ? leader.name : null;
    room.endedAt = now;
    changed = true;
  }

  return changed;
}

function startMatch(client) {
  const room = rooms.get(client.roomId);
  if (!room) return;
  if (room.hostId !== client.playerId) return;
  if (room.status !== "lobby") return;

  const players = sortedPlayers(room);
  const ready = players.filter(p => !!p.ready);
  if (players.length < 2 || ready.length !== players.length) {
    return emitError(client.ws, "Need 2-4 ready players.");
  }

  const endsAt = nowMs() + room.roundDurationMs;
  room.roundEndsAt = endsAt;
  room.status = "in_game";
  room.winnerId = null;
  room.winnerName = null;
  room.endReason = null;
  room.endedAt = 0;

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const sp = SPAWN_POINTS[i % SPAWN_POINTS.length];
    room.players.set(p.id, patchPlayer(p, {
      ready: true,
      inGame: true,
      x: sp.x,
      y: sp.y,
      angle: 0,
      vx: 0,
      vy: 0,
      lives: 4,
      score: 0,
      kills: 0,
      deathCount: 0,
      lastHitBy: null,
      respawnAt: 0,
      invincibleUntil: nowMs() + SPAWN_INVINCIBLE_MS,
      bullets: []
    }));
  }

  broadcastRoom(room);
}

function finishMatch(client, reason, winnerId) {
  const room = rooms.get(client.roomId);
  if (!room) return;
  if (room.hostId !== client.playerId) return;

  const winner = winnerId ? room.players.get(winnerId) : null;
  room.status = "finished";
  room.endReason = reason || "completed";
  room.winnerId = winner ? winner.id : null;
  room.winnerName = winner ? winner.name : null;
  room.endedAt = nowMs();

  broadcastRoom(room);
}

function applyHit(client, targetId, attackerId, bulletId) {
  const room = rooms.get(client.roomId);
  if (!room) return;
  if (room.hostId !== client.playerId || room.status !== "in_game") return;
  const now = nowMs();
  if (!applyHitInRoom(room, targetId, attackerId, bulletId, now)) return;
  broadcastRoom(room, false, { compact: true });
}

function updateLocal(client, patch) {
  const room = rooms.get(client.roomId);
  if (!room || room.status !== "in_game") return;
  const p = room.players.get(client.playerId);
  if (!p) return;

  room.players.set(client.playerId, patchPlayer(p, {
    ready: true,
    inGame: true,
    ...patch
  }));

  broadcastRoom(room, false, { compact: true });
}

function setPlayerState(client, playerId, patch) {
  const room = rooms.get(client.roomId);
  if (!room) return;

  const actorIsHost = room.hostId === client.playerId;
  if (!actorIsHost && playerId !== client.playerId) return;

  const target = room.players.get(playerId);
  if (!target) return;
  room.players.set(playerId, patchPlayer(target, patch || {}));
  broadcastRoom(room, false, { compact: true });
}

function toggleReady(client) {
  const room = rooms.get(client.roomId);
  if (!room || room.status !== "lobby") return;
  const p = room.players.get(client.playerId);
  if (!p) return;
  p.ready = !p.ready;
  p.updatedAt = nowMs();
  room.players.set(p.id, p);
  broadcastRoom(room);
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  serveStatic(req, res);
});

const wss = new WebSocketServer({ server, perMessageDeflate: false });

wss.on("connection", ws => {
  if (ws._socket && typeof ws._socket.setNoDelay === "function") {
    ws._socket.setNoDelay(true);
  }

  const client = {
    ws,
    playerId: null,
    playerName: "",
    shipId: "classic",
    roomId: null
  };

  send(ws, { type: "hello", message: "connected" });

  ws.on("message", raw => {
    let msg = null;
    try {
      msg = JSON.parse(String(raw));
    } catch (_) {
      return;
    }

    const type = msg && msg.type;
    const payload = (msg && msg.payload) || {};

    if (type === "ping") {
      send(ws, { type: "pong", t: nowMs() });
      return;
    }

    if (type === "hello") {
      client.playerId = String(payload.playerId || "").trim() || ("p" + Math.random().toString(36).slice(2, 10));
      client.playerName = safeName(payload.name, client.playerId);
      client.shipId = safeShipId(payload.shipId);
      return;
    }

    if (!client.playerId) {
      emitError(ws, "Handshake required.");
      return;
    }

    switch (type) {
      case "create_room":
        createRoom(client, payload.visibility, payload.hostReady !== false);
        break;
      case "join_room":
        joinRoom(client, payload.roomId);
        break;
      case "quick_match":
        quickMatch(client);
        break;
      case "toggle_ready":
        toggleReady(client);
        break;
      case "start_match":
        startMatch(client);
        break;
      case "leave_room":
        leaveRoom(client);
        break;
      case "update_local":
        updateLocal(client, payload.patch || {});
        break;
      case "set_player_state":
        setPlayerState(client, payload.playerId, payload.patch || {});
        break;
      case "apply_hit":
        applyHit(client, payload.targetId, payload.attackerId, payload.bulletId);
        break;
      case "finish_match":
        finishMatch(client, payload.reason, payload.winnerId);
        break;
      default:
        break;
    }
  });

  ws.on("close", () => {
    leaveRoom(client);
  });
});

server.listen(PORT, () => {
  console.log(`Mini Asteroids WS server listening on :${PORT}`);
});

setInterval(() => {
  const now = nowMs();
  for (const room of rooms.values()) {
    if (processRoomMaintenance(room, now)) {
      broadcastRoom(room, false, { compact: true });
    }
  }
}, ROOM_TICK_MS);
