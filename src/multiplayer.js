// ============================
// MULTIPLAYER (WEBSOCKET AUTHORITATIVE)
// ============================
(function () {
  const fallbackApi = {
    isJoined: () => false,
    isArenaMode: () => false,
    isHost: () => false,
    getRoomState: () => null,
    getAllPlayers: () => [],
    getRemotePlayers: () => [],
    getLocalPlayerId: () => null,
    getLocalPlayerState: () => null,
    getSpawnPoint: () => ({ x: 400, y: 300 }),
    updateLocalPlayer: async () => {},
    setPlayerState: async () => {},
    applyAuthoritativeHit: async () => false,
    finishMatch: async () => {},
    leaveRoom: async () => {},
    openLobby: () => {}
  };

  if (typeof WebSocket === "undefined") {
    window.Multiplayer = fallbackApi;
    return;
  }

  const MAX_PLAYERS = 4;
  const STORAGE_KEY = "miniAsteroidsPlayerId";
  const WS_OVERRIDE_STORAGE_KEY = "miniAsteroidsMpWsUrl";
  const REMOTE_FALLBACK_WS_URL = "wss://miniasteroids.onrender.com";
  const SAME_ORIGIN_WS_URL = (
    window.location && window.location.host
      ? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`
      : "ws://localhost:10000"
  );
  const WS_URL = resolveWsUrl();
  const LOCAL_PUBLISH_MIN_MS = 32;

  const ui = {
    status: document.getElementById("mp-status"),
    roomActions: document.getElementById("mp-room-actions"),
    roomPanel: document.getElementById("mp-room-panel"),
    roomCodeInput: document.getElementById("mp-room-code-input"),
    roomCode: document.getElementById("mp-room-code"),
    playerCount: document.getElementById("mp-player-count"),
    playerList: document.getElementById("mp-player-list"),
    createBtn: document.getElementById("mp-create-btn"),
    joinBtn: document.getElementById("mp-join-btn"),
    searchBtn: document.getElementById("mp-search-btn"),
    privateBtn: document.getElementById("mp-private-btn"),
    privateControls: document.getElementById("mp-private-controls"),
    readyBtn: document.getElementById("mp-ready-btn"),
    startBtn: document.getElementById("mp-start-btn"),
    leaveBtn: document.getElementById("mp-leave-btn")
  };

  const state = {
    socket: null,
    connected: false,
    connectTimeout: null,
    reconnectTimer: null,
    pingTimer: null,
    manualClose: false,
    pendingMessages: [],
    roomId: null,
    roomData: null,
    players: [],
    startedGame: false,
    lastPublishMs: 0,
    lastPublishSignature: "",
    privatePanelOpen: false,
    playerId: getOrCreatePlayerId()
  };

  function wsHostLabel(url) {
    try {
      return new URL(String(url || "")).host || String(url || "");
    } catch (_) {
      return String(url || "");
    }
  }

  function sanitizeWsUrl(raw) {
    const value = String(raw || "").trim();
    if (!value) return "";
    if (!/^wss?:\/\//i.test(value)) return "";
    return value;
  }

  function getQueryWsOverride() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      return sanitizeWsUrl(params.get("ws") || "");
    } catch (_) {
      return "";
    }
  }

  function isLikelyLocalHost(hostname) {
    const host = String(hostname || "").toLowerCase();
    if (!host) return true;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") return true;
    if (host.endsWith(".local")) return true;
    if (host.startsWith("10.")) return true;
    if (host.startsWith("192.168.")) return true;
    if (host.startsWith("172.")) {
      const parts = host.split(".");
      const second = Number(parts[1]);
      if (Number.isFinite(second) && second >= 16 && second <= 31) return true;
    }
    return false;
  }

  function resolveWsUrl() {
    const queryOverride = getQueryWsOverride();
    if (queryOverride) {
      try { localStorage.setItem(WS_OVERRIDE_STORAGE_KEY, queryOverride); } catch (_) {}
      return queryOverride;
    }

    const globalOverride = sanitizeWsUrl(window.MP_WS_URL || "");
    if (globalOverride) return globalOverride;

    let storageOverride = "";
    try {
      storageOverride = sanitizeWsUrl(localStorage.getItem(WS_OVERRIDE_STORAGE_KEY) || "");
    } catch (_) {
      storageOverride = "";
    }
    if (storageOverride) return storageOverride;

    const host = (window.location && window.location.hostname) ? String(window.location.hostname).toLowerCase() : "";
    if (isLikelyLocalHost(host)) return SAME_ORIGIN_WS_URL;

    if (host.endsWith(".netlify.app") || host === "netlify.app") {
      return REMOTE_FALLBACK_WS_URL || "";
    }

    return SAME_ORIGIN_WS_URL;
  }

  function nowMs() {
    return Date.now();
  }

  function getOrCreatePlayerId() {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = "p" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  }

  function getPlayerName() {
    const saved = (localStorage.getItem("lastPlayerName") || "").trim();
    if (saved) return saved;
    return "Pilot" + state.playerId.slice(-4).toUpperCase();
  }

  function getShipId() {
    return (
      window.selectedShipId ||
      window.selectedCharacter ||
      localStorage.getItem("selectedShipId") ||
      localStorage.getItem("selectedCharacter") ||
      "classic"
    );
  }

  function showStatus(message) {
    if (ui.status) ui.status.textContent = message;
  }

  function setPrivatePanelOpen(open) {
    state.privatePanelOpen = !!open;
    if (ui.privateControls) {
      ui.privateControls.style.display = state.privatePanelOpen ? "flex" : "none";
    }
  }

  function refreshLobbyUi() {
    const joined = !!state.roomId;
    if (ui.roomActions) ui.roomActions.style.display = joined ? "none" : "flex";
    if (ui.roomPanel) ui.roomPanel.style.display = joined ? "block" : "none";

    if (!joined) {
      setPrivatePanelOpen(state.privatePanelOpen);
      return;
    }

    const players = state.players.slice();
    const local = getLocalPlayerState();
    const readyCount = players.filter(p => !!p.ready).length;

    if (ui.roomCode) ui.roomCode.textContent = "Room: " + state.roomId;
    if (ui.playerCount) ui.playerCount.textContent = "Players: " + players.length + "/" + MAX_PLAYERS;

    if (ui.playerList) {
      ui.playerList.innerHTML = players.length
        ? players.map(p => {
            const tag = p.id === (state.roomData && state.roomData.hostId) ? " [Host]" : "";
            const you = p.id === state.playerId ? " (You)" : "";
            const status = state.roomData && state.roomData.status === "in_game"
              ? "K " + (p.kills || 0) + " / D " + (p.deathCount || 0)
              : (p.ready ? "Ready" : "Not Ready");
            return '<div class="leaderboard-row"><span class="leader-name">' + p.name + you + tag + '</span><span class="leader-score">' + status + '</span></div>';
          }).join("")
        : "<div>No players yet.</div>";
    }

    if (ui.readyBtn) {
      ui.readyBtn.style.display = state.roomData && state.roomData.status === "lobby" ? "inline-block" : "none";
      ui.readyBtn.textContent = local && local.ready ? "Unready" : "Ready Up";
    }

    if (ui.startBtn) {
      const canStart = isHost() && state.roomData && state.roomData.status === "lobby";
      ui.startBtn.style.display = canStart ? "inline-block" : "none";
      ui.startBtn.disabled = !(canStart && players.length >= 2 && readyCount === players.length);
    }
  }

  function resetState() {
    state.roomId = null;
    state.roomData = null;
    state.players = [];
    state.startedGame = false;
    state.lastPublishMs = 0;
    state.lastPublishSignature = "";
    state.privatePanelOpen = false;
    refreshLobbyUi();
  }

  function buildLocalPublishSignature(patch) {
    const bullets = Array.isArray(patch && patch.bullets) ? patch.bullets : [];
    const bulletSig = bullets.map(b => {
      if (!b || !b.id) return "";
      return [
        b.id,
        Math.round(Number(b.x) || 0),
        Math.round(Number(b.y) || 0),
        Math.round(Number(b.life) || 0)
      ].join(":");
    }).join("|");

    const x = Math.round((Number(patch && patch.x) || 0) * 10) / 10;
    const y = Math.round((Number(patch && patch.y) || 0) * 10) / 10;
    const angle = Math.round((Number(patch && patch.angle) || 0) * 1000) / 1000;
    const vx = Math.round((Number(patch && patch.vx) || 0) * 1000) / 1000;
    const vy = Math.round((Number(patch && patch.vy) || 0) * 1000) / 1000;
    return [x, y, angle, vx, vy, bulletSig].join(";");
  }

  function getRoomState() {
    return state.roomData;
  }

  function isHost() {
    return !!(state.roomData && state.roomData.hostId === state.playerId);
  }

  function getAllPlayers() {
    return state.players.slice();
  }

  function getLocalPlayerState() {
    return state.players.find(p => p.id === state.playerId) || null;
  }

  function getRemotePlayers() {
    return state.players.filter(p => p.id !== state.playerId && !!p.inGame);
  }

  function getSpawnOrder() {
    const hostId = state.roomData && state.roomData.hostId;
    return state.players.slice().sort((a, b) => {
      const aHost = a.id === hostId;
      const bHost = b.id === hostId;
      if (aHost && !bHost) return -1;
      if (!aHost && bHost) return 1;
      const aJoined = Number(a.joinedAt) || 0;
      const bJoined = Number(b.joinedAt) || 0;
      if (aJoined !== bJoined) return aJoined - bJoined;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function getSpawnPoint(playerId) {
    const points = [
      { x: 120, y: 100 },
      { x: 680, y: 100 },
      { x: 120, y: 500 },
      { x: 680, y: 500 }
    ];
    const targetId = playerId || state.playerId;
    const ordered = getSpawnOrder();
    const idx = Math.max(0, ordered.findIndex(p => p.id === targetId));
    return points[idx % points.length];
  }

  function enqueueMessage(type, payload) {
    state.pendingMessages.push({ type, payload: payload || {} });
  }

  function flushPendingMessages() {
    if (!state.connected || !state.socket) return;
    while (state.pendingMessages.length) {
      const msg = state.pendingMessages.shift();
      state.socket.send(JSON.stringify(msg));
    }
  }

  function sendMessage(type, payload) {
    if (state.connected && state.socket && state.socket.readyState === WebSocket.OPEN) {
      state.socket.send(JSON.stringify({ type, payload: payload || {} }));
      return;
    }

    enqueueMessage(type, payload);
    connectSocket();
  }

  function handleServerState(payload) {
    const prevStatus = state.roomData && state.roomData.status;

    state.roomId = payload.roomId || null;
    state.roomData = payload.room || null;
    state.players = Array.isArray(payload.players) ? payload.players : [];

    refreshLobbyUi();

    if (state.roomData && state.roomData.status === "in_game" && !state.startedGame) {
      state.startedGame = true;
      showStatus("Match in progress.");
      if (typeof window.startGame === "function") window.startGame();
    }

    if (state.roomData && state.roomData.status === "finished" && prevStatus !== "finished") {
      state.startedGame = false;
      if (typeof window.onMultiplayerMatchEnded === "function") {
        window.onMultiplayerMatchEnded(state.roomData);
      }
    }

    if (state.roomData && state.roomData.status === "lobby") {
      state.startedGame = false;
    }
  }

  function scheduleReconnect() {
    if (state.reconnectTimer) return;
    state.reconnectTimer = setTimeout(() => {
      state.reconnectTimer = null;
      connectSocket();
    }, 1400);
  }

  function connectSocket() {
    if (!WS_URL) {
      showStatus("Multiplayer server not configured. Use ?ws=wss://your-render-service.onrender.com");
      return;
    }

    if (state.socket && (state.socket.readyState === WebSocket.OPEN || state.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    state.manualClose = false;

    try {
      showStatus(`Connecting to ${wsHostLabel(WS_URL)}...`);
      state.socket = new WebSocket(WS_URL);
    } catch (err) {
      console.error(err);
      showStatus(`Could not open multiplayer connection (${wsHostLabel(WS_URL)}).`);
      scheduleReconnect();
      return;
    }

    if (state.connectTimeout) clearTimeout(state.connectTimeout);
    state.connectTimeout = setTimeout(() => {
      if (!state.socket || state.socket.readyState !== WebSocket.CONNECTING) return;
      showStatus(`Multiplayer server unreachable (${wsHostLabel(WS_URL)}). Retrying...`);
      try { state.socket.close(); } catch (_) {}
    }, 7000);

    state.socket.onopen = () => {
      if (state.connectTimeout) {
        clearTimeout(state.connectTimeout);
        state.connectTimeout = null;
      }
      state.connected = true;
      showStatus(state.roomId ? "Connected." : "Multiplayer connected.");

      sendMessage("hello", {
        playerId: state.playerId,
        name: getPlayerName(),
        shipId: getShipId()
      });

      flushPendingMessages();

      if (state.pingTimer) clearInterval(state.pingTimer);
      state.pingTimer = setInterval(() => {
        if (state.connected) sendMessage("ping", { t: nowMs() });
      }, 10000);
    };

    state.socket.onmessage = evt => {
      let msg = null;
      try {
        msg = JSON.parse(String(evt.data || "{}"));
      } catch (_) {
        return;
      }

      if (!msg || !msg.type) return;

      if (msg.type === "error") {
        showStatus(msg.message || "Multiplayer error.");
        return;
      }

      if (msg.type === "state") {
        handleServerState(msg);
      }
    };

    state.socket.onclose = () => {
      if (state.connectTimeout) {
        clearTimeout(state.connectTimeout);
        state.connectTimeout = null;
      }
      state.connected = false;
      if (state.pingTimer) {
        clearInterval(state.pingTimer);
        state.pingTimer = null;
      }

      if (!state.manualClose) {
        showStatus(`Connection lost (${wsHostLabel(WS_URL)}). Reconnecting...`);
        scheduleReconnect();
      }
    };

    state.socket.onerror = () => {
      if (state.connectTimeout) {
        clearTimeout(state.connectTimeout);
        state.connectTimeout = null;
      }
      showStatus(`Multiplayer connection error (${wsHostLabel(WS_URL)}).`);
    };
  }

  async function createRoom(options) {
    const visibility = options && options.visibility === "private" ? "private" : "public";
    const hostReady = options && options.hostReady === false ? false : true;
    sendMessage("create_room", { visibility, hostReady });
  }

  async function joinRoom(roomIdArg) {
    const roomId = (roomIdArg || ((ui.roomCodeInput && ui.roomCodeInput.value) || "")).trim().toUpperCase();
    if (!roomId) {
      showStatus("Enter a room code.");
      return;
    }

    sendMessage("join_room", { roomId });
  }

  async function quickMatch() {
    showStatus("Quick Match: searching...");
    sendMessage("quick_match", {});
  }

  async function toggleReady() {
    if (!state.roomId) return;
    sendMessage("toggle_ready", {});
  }

  async function startMatch() {
    if (!state.roomId || !isHost()) return;
    sendMessage("start_match", {});
  }

  async function leaveRoom() {
    sendMessage("leave_room", {});
    resetState();
  }

  async function updateLocalPlayer(statePatch, options) {
    if (!state.roomId || !state.roomData || state.roomData.status !== "in_game") return;

    const force = !!(options && options.force);
    if (!force) {
      const now = nowMs();
      if (now - state.lastPublishMs < LOCAL_PUBLISH_MIN_MS) return;
      const sig = buildLocalPublishSignature(statePatch);
      if (sig === state.lastPublishSignature) return;
      state.lastPublishSignature = sig;
      state.lastPublishMs = now;
    }

    sendMessage("update_local", {
      patch: {
        ready: true,
        inGame: true,
        ...statePatch
      }
    });
  }

  async function setPlayerState(playerId, patch, options) {
    if (!state.roomId) return;

    const force = !!(options && options.force);
    if (playerId === state.playerId && !force) {
      const now = nowMs();
      if (now - state.lastPublishMs < LOCAL_PUBLISH_MIN_MS) return;
      const sig = buildLocalPublishSignature(patch);
      if (sig === state.lastPublishSignature) return;
      state.lastPublishSignature = sig;
      state.lastPublishMs = now;
    }

    sendMessage("set_player_state", {
      playerId,
      patch
    });
  }

  async function applyAuthoritativeHit(targetId, attackerId, bulletId) {
    sendMessage("apply_hit", { targetId, attackerId, bulletId });
    return true;
  }

  async function finishMatch(reason, winner) {
    sendMessage("finish_match", {
      reason,
      winnerId: winner && winner.id ? winner.id : null
    });
  }

  function openLobby() {
    if (typeof window.showScreen === "function") window.showScreen("multiplayer");
    refreshLobbyUi();
    connectSocket();
  }

  if (ui.createBtn) ui.createBtn.onclick = () => createRoom({ visibility: "private", hostReady: true });
  if (ui.joinBtn) ui.joinBtn.onclick = () => joinRoom();
  if (ui.searchBtn) ui.searchBtn.onclick = quickMatch;
  if (ui.privateBtn) {
    ui.privateBtn.onclick = () => {
      setPrivatePanelOpen(!state.privatePanelOpen);
      showStatus(state.privatePanelOpen ? "Private options opened." : "Private options hidden.");
    };
  }
  if (ui.readyBtn) ui.readyBtn.onclick = toggleReady;
  if (ui.startBtn) ui.startBtn.onclick = startMatch;
  if (ui.leaveBtn) ui.leaveBtn.onclick = leaveRoom;

  window.addEventListener("beforeunload", () => {
    state.manualClose = true;
    try { sendMessage("leave_room", {}); } catch (_) {}
    if (state.socket && state.socket.readyState === WebSocket.OPEN) {
      try { state.socket.close(); } catch (_) {}
    }
  });

  connectSocket();

  window.Multiplayer = {
    isJoined: () => !!state.roomId,
    isArenaMode: () => !!(state.roomId && state.roomData && state.roomData.status === "in_game"),
    isHost,
    getRoomState,
    getAllPlayers,
    getRemotePlayers,
    getLocalPlayerId: () => state.playerId,
    getLocalPlayerState,
    getSpawnPoint,
    updateLocalPlayer,
    setPlayerState,
    applyAuthoritativeHit,
    finishMatch,
    leaveRoom,
    openLobby
  };
})();
