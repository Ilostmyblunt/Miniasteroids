// ============================
// SCENES + CHARACTER SELECT + ACHIEVEMENTS PANEL
// ============================

(function () {
  const baseShowScreen = typeof window.showScreen === "function"
    ? window.showScreen
    : function (name) {
        const map = window.screens || {};
        Object.values(map).forEach(s => s && s.classList && s.classList.remove("active"));
        const t = map[name];
        if (t && t.classList) t.classList.add("active");
      };

  const SHIP_KEY = "selectedShipId";
  const LEGACY_KEY = "selectedCharacter";

  function getShipId() {
    return (
      window.selectedShipId ||
      window.selectedCharacter ||
      localStorage.getItem(SHIP_KEY) ||
      localStorage.getItem(LEGACY_KEY) ||
      (typeof ships !== "undefined" && ships[0] ? ships[0].id : "classic")
    );
  }

  function setShipId(id) {
    window.selectedShipId = id;
    window.selectedCharacter = id; // legacy support
    localStorage.setItem(SHIP_KEY, id);
    localStorage.setItem(LEGACY_KEY, id);
  }

  setShipId(getShipId());

  // --------- Skin paint helper (works for solid / dual / rainbow) ---------
  function applySkinPaint(ctx, skin, timeSec) {
    const fallback = "#ffffff";
    const glowOn = !!(skin && skin.glow);

    // Defaults
    let fill = fallback;
    let stroke = fallback;

    const type = skin && skin.type ? skin.type : "solid";

    if (type === "solid") {
      fill = skin.color || fallback;
      stroke = fill;
    } else if (type === "dual") {
      // 2-color gradient across the ship local space
      const c1 = skin.c1 || fallback;
      const c2 = skin.c2 || fallback;
      const g = ctx.createLinearGradient(-16, -16, 16, 16);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      fill = g;
      stroke = g;
    } else if (type === "rainbow") {
      // Animated rainbow sweep
      const shift = (timeSec * 0.35) % 1; // 0..1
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

      // shift stops (wrap)
      for (const [p, c] of stops) {
        let sp = p + shift;
        if (sp > 1) sp -= 1;
        g.addColorStop(sp, c);
      }

      fill = g;
      stroke = g;
    } else {
      // Backward compatibility: if old saves ever produce skin.color values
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

  // --------- Ship preview drawing ---------
  const previewCanvas = document.getElementById("ship-preview");
  const pctx = previewCanvas ? previewCanvas.getContext("2d") : null;

  function drawShipPreview() {
    if (!pctx || !previewCanvas) return;
    if (typeof ships === "undefined" || !ships.length) return;

    const w = previewCanvas.width;
    const h = previewCanvas.height;
    pctx.clearRect(0, 0, w, h);

    const shipId = getShipId();
    const ship = ships.find(s => s.id === shipId) || ships[0];

    const skin = (typeof getSelectedSkin === "function")
      ? getSelectedSkin()
      : { type: "solid", color: "#ffffff", glow: false };

    pctx.save();
    pctx.translate(w / 2, h / 2);
    pctx.scale(4, 4);

    applySkinPaint(pctx, skin, Date.now() / 1000);

    // ship.draw already fills+strokes (via renderShipShape)
    ship.draw(pctx);

    pctx.restore();
  }

  // --------- Buttons ---------
  const startBtn = document.getElementById("start-btn");
  const playBtn = document.getElementById("character-play-btn");
  const leftBtn = document.getElementById("ship-left");
  const rightBtn = document.getElementById("ship-right");

  if (startBtn) {
    startBtn.onclick = () => {
      baseShowScreen("character");
      drawShipPreview();
      if (typeof updateXPUI === "function") updateXPUI();
    };
  }

  if (playBtn) {
    playBtn.onclick = () => {
      if (typeof window.startGame === "function") window.startGame();
    };
  }

  function cycleShip(dir) {
    if (typeof ships === "undefined" || !ships.length) return;

    const current = getShipId();
    const idx = Math.max(0, ships.findIndex(s => s.id === current));
    const next = (idx + dir + ships.length) % ships.length;

    setShipId(ships[next].id);
    drawShipPreview();
  }

  if (leftBtn) leftBtn.onclick = () => cycleShip(-1);
  if (rightBtn) rightBtn.onclick = () => cycleShip(1);

  // --------- Leaderboard screen wiring ---------
  const openLeaderboardBtn = document.getElementById("open-leaderboard-btn");
  const closeLeaderboardBtn = document.getElementById("close-leaderboard-btn");

  if (openLeaderboardBtn) {
    openLeaderboardBtn.onclick = () => {
      window.showScreen("leaderboard");

      if (typeof window.renderLeaderboard === "function") {
        window.renderLeaderboard();
      }

      if (typeof window.initLeaderboardBackground === "function") {
        window.initLeaderboardBackground();
      }
    };
  }

  if (closeLeaderboardBtn) {
    closeLeaderboardBtn.onclick = () => {
      window.showScreen("character");
    };
  }

  // --------- Multiplayer screen wiring ---------
  const openMultiplayerBtn = document.getElementById("open-multiplayer-btn");
  const closeMultiplayerBtn = document.getElementById("close-multiplayer-btn");

  if (openMultiplayerBtn) {
    openMultiplayerBtn.onclick = () => {
      if (window.Multiplayer && typeof window.Multiplayer.openLobby === "function") {
        window.Multiplayer.openLobby();
      } else {
        baseShowScreen("multiplayer");
      }
    };
  }

  if (closeMultiplayerBtn) {
    closeMultiplayerBtn.onclick = () => {
      baseShowScreen("character");
      drawShipPreview();
    };
  }

  // --------- Achievements screen wiring ---------
  const openAchBtn = document.getElementById("open-achievements-btn");
  const closeAchBtn = document.getElementById("close-achievements-btn");

  if (openAchBtn) {
    openAchBtn.onclick = () => {
      baseShowScreen("achievements");
      if (typeof renderAchievements === "function") renderAchievements();
    };
  }

  if (closeAchBtn) {
    closeAchBtn.onclick = () => {
      baseShowScreen("character");
      drawShipPreview();
    };
  }

  // --------- Menu controller navigation ---------
  const MENU_NAV_STICK_DEADZONE = 0.55;
  const MENU_NAV_INITIAL_MS = 210;
  const MENU_NAV_REPEAT_MS = 120;
  const MENU_SCROLL_STICK_DEADZONE = 0.2;
  const MENU_SCROLL_MAX_PX_PER_FRAME = 26;
  const menuPadState = {
    focusedEl: null,
    holdDir: "",
    nextMoveAt: 0,
    lastScreenKey: "",
    prevButtons: Object.create(null)
  };

  function isGameScreenActive() {
    const gameScreen = document.getElementById("game-screen");
    return !!(gameScreen && gameScreen.classList.contains("active"));
  }

  function isVisibleInteractable(el) {
    if (!el || !el.isConnected) return false;
    if (el.disabled) return false;
    const style = window.getComputedStyle(el);
    if (!style || style.display === "none" || style.visibility === "hidden" || style.pointerEvents === "none") {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function getActiveMenuRoot() {
    const confirm = document.querySelector(".confirm-overlay.active");
    if (confirm) return confirm;
    return document.querySelector(".screen.active");
  }

  function getMenuScreenKey() {
    const root = getActiveMenuRoot();
    return root ? (root.id || root.className || "menu") : "menu";
  }

  function getMenuCandidates() {
    const root = getActiveMenuRoot();
    if (!root) return [];

    const nodes = root.querySelectorAll("button, input, .skin-card");
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (!isVisibleInteractable(el)) continue;
      if (el.tagName === "INPUT" && String(el.type || "").toLowerCase() === "hidden") continue;
      out.push(el);
    }

    out.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const dy = ra.top - rb.top;
      if (Math.abs(dy) > 18) return dy;
      return ra.left - rb.left;
    });

    return out;
  }

  function clearMenuFocus() {
    if (menuPadState.focusedEl && menuPadState.focusedEl.classList) {
      menuPadState.focusedEl.classList.remove("gp-focus");
    }
    menuPadState.focusedEl = null;
  }

  function setMenuFocus(el) {
    if (!el || !isVisibleInteractable(el)) {
      clearMenuFocus();
      return;
    }
    if (menuPadState.focusedEl === el) return;
    if (menuPadState.focusedEl && menuPadState.focusedEl.classList) {
      menuPadState.focusedEl.classList.remove("gp-focus");
    }
    menuPadState.focusedEl = el;
    if (el.classList) el.classList.add("gp-focus");
  }

  function centerOf(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function isScrollableElement(el) {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (!style) return false;
    const overflowY = String(style.overflowY || "").toLowerCase();
    const canScrollY = overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay";
    if (!canScrollY) return false;
    return (el.scrollHeight - el.clientHeight) > 2;
  }

  function getMenuScrollTarget(root) {
    if (!root) return null;

    const focused = menuPadState.focusedEl;
    if (focused && root.contains(focused)) {
      let cur = focused;
      while (cur) {
        if (isScrollableElement(cur)) return cur;
        if (cur === root) break;
        cur = cur.parentElement;
      }
    }

    const preferredIds = ["achievements-list", "leaderboard-list", "shop-screen", "multiplayer-screen"];
    for (let i = 0; i < preferredIds.length; i++) {
      const id = preferredIds[i];
      const candidate = root.id === id ? root : root.querySelector("#" + id);
      if (candidate && isScrollableElement(candidate)) return candidate;
    }

    if (isScrollableElement(root)) return root;

    const nodes = root.querySelectorAll("*");
    for (let i = 0; i < nodes.length; i++) {
      if (isScrollableElement(nodes[i])) return nodes[i];
    }

    return null;
  }

  function applyMenuStickScroll(target, stickY) {
    if (!target) return false;
    const absY = Math.abs(stickY);
    if (absY < MENU_SCROLL_STICK_DEADZONE) return false;

    const before = target.scrollTop;
    const intensity = Math.max(0, Math.min(1, (absY - MENU_SCROLL_STICK_DEADZONE) / (1 - MENU_SCROLL_STICK_DEADZONE)));
    const step = (3 + intensity * MENU_SCROLL_MAX_PX_PER_FRAME) * (stickY > 0 ? 1 : -1);
    target.scrollTop = before + step;
    return Math.abs(target.scrollTop - before) > 0.1;
  }

  function pickDirectionalCandidate(items, current, dir) {
    if (!items.length) return null;
    if (!current || items.indexOf(current) === -1) return items[0];

    const from = centerOf(current);
    let best = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 0; i < items.length; i++) {
      const candidate = items[i];
      if (candidate === current) continue;
      const to = centerOf(candidate);
      const dx = to.x - from.x;
      const dy = to.y - from.y;

      let primary = 0;
      let secondary = 0;
      if (dir === "up") {
        if (dy >= -8) continue;
        primary = -dy;
        secondary = Math.abs(dx);
      } else if (dir === "down") {
        if (dy <= 8) continue;
        primary = dy;
        secondary = Math.abs(dx);
      } else if (dir === "left") {
        if (dx >= -8) continue;
        primary = -dx;
        secondary = Math.abs(dy);
      } else if (dir === "right") {
        if (dx <= 8) continue;
        primary = dx;
        secondary = Math.abs(dy);
      } else {
        continue;
      }

      const score = primary * 1000 + secondary;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    if (best) return best;
    if (dir === "up" || dir === "left") return items[items.length - 1];
    return items[0];
  }

  function moveMenuFocus(dir) {
    const items = getMenuCandidates();
    if (!items.length) {
      clearMenuFocus();
      return;
    }

    if (!menuPadState.focusedEl || !isVisibleInteractable(menuPadState.focusedEl)) {
      setMenuFocus(items[0]);
      return;
    }

    const next = pickDirectionalCandidate(items, menuPadState.focusedEl, dir);
    if (next) setMenuFocus(next);
  }

  function activateFocusedItem() {
    const items = getMenuCandidates();
    if (!items.length) return;

    if (!menuPadState.focusedEl || !isVisibleInteractable(menuPadState.focusedEl)) {
      setMenuFocus(items[0]);
      return;
    }

    const el = menuPadState.focusedEl;
    if (el.tagName === "INPUT") {
      try { el.focus(); } catch (_) {}
      return;
    }
    if (typeof el.click === "function") el.click();
  }

  function triggerMenuBack() {
    const cancelBuyBtn = document.getElementById("cancel-buy");
    if (cancelBuyBtn && isVisibleInteractable(cancelBuyBtn)) {
      cancelBuyBtn.click();
      return;
    }

    const active = document.querySelector(".screen.active");
    if (!active) return;

    if (active.id === "leaderboard") {
      const btn = document.getElementById("close-leaderboard-btn");
      if (btn && isVisibleInteractable(btn)) btn.click();
      return;
    }

    if (active.id === "multiplayer-screen") {
      const btn = document.getElementById("close-multiplayer-btn");
      if (btn && isVisibleInteractable(btn)) btn.click();
      return;
    }

    if (active.id === "achievements-screen") {
      const btn = document.getElementById("close-achievements-btn");
      if (btn && isVisibleInteractable(btn)) btn.click();
      return;
    }

    if (active.id === "shop-screen") {
      const btn = document.getElementById("close-shop-btn");
      if (btn && isVisibleInteractable(btn)) btn.click();
      return;
    }

    if (active.id === "gameover-screen") {
      const btn = document.getElementById("quit-btn");
      if (btn && isVisibleInteractable(btn)) btn.click();
      return;
    }

    if (active.id === "character-screen") {
      baseShowScreen("title");
    }
  }

  function getConnectedMenuPad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) return pads[i];
    }
    return null;
  }

  function buttonPressed(pad, idx) {
    if (!pad || !pad.buttons || !pad.buttons[idx]) return false;
    const b = pad.buttons[idx];
    return !!(b.pressed || (typeof b.value === "number" && b.value >= 0.6));
  }

  function buttonEdge(pad, idx) {
    const now = buttonPressed(pad, idx);
    const prev = !!menuPadState.prevButtons[idx];
    menuPadState.prevButtons[idx] = now;
    return now && !prev;
  }

  function clearPadEdges() {
    menuPadState.prevButtons = Object.create(null);
  }

  function readMenuDirection(pad, options) {
    if (!pad) return "";
    const suppressVerticalStick = !!(options && options.suppressVerticalStick);
    if (buttonPressed(pad, 12)) return "up";
    if (buttonPressed(pad, 13)) return "down";
    if (buttonPressed(pad, 14)) return "left";
    if (buttonPressed(pad, 15)) return "right";

    const axX = Number(pad.axes && pad.axes[0]) || 0;
    const axY = Number(pad.axes && pad.axes[1]) || 0;
    if (Math.abs(axX) < MENU_NAV_STICK_DEADZONE && Math.abs(axY) < MENU_NAV_STICK_DEADZONE) return "";
    if (Math.abs(axX) > Math.abs(axY)) return axX < 0 ? "left" : "right";
    if (suppressVerticalStick) return "";
    return axY < 0 ? "up" : "down";
  }

  function updateMenuControllerNavigation() {
    const inGame = isGameScreenActive();
    const pad = getConnectedMenuPad();
    const screenKey = getMenuScreenKey();

    if (screenKey !== menuPadState.lastScreenKey) {
      menuPadState.lastScreenKey = screenKey;
      menuPadState.holdDir = "";
      menuPadState.nextMoveAt = 0;
      clearMenuFocus();
    }

    if (inGame || !pad) {
      menuPadState.holdDir = "";
      menuPadState.nextMoveAt = 0;
      clearPadEdges();
      requestAnimationFrame(updateMenuControllerNavigation);
      return;
    }

    const root = getActiveMenuRoot();
    const items = getMenuCandidates();
    if (!items.length) {
      clearMenuFocus();
    } else if (!menuPadState.focusedEl || !isVisibleInteractable(menuPadState.focusedEl)) {
      setMenuFocus(items[0]);
    }

    const stickY = Number(pad.axes && pad.axes[1]) || 0;
    const scrollTarget = getMenuScrollTarget(root);
    const verticalStickScrollIntent = !!scrollTarget && Math.abs(stickY) >= MENU_SCROLL_STICK_DEADZONE;
    if (verticalStickScrollIntent) {
      applyMenuStickScroll(scrollTarget, stickY);
    }

    const dir = readMenuDirection(pad, { suppressVerticalStick: verticalStickScrollIntent });
    const now = Date.now();
    if (!dir) {
      menuPadState.holdDir = "";
      menuPadState.nextMoveAt = 0;
    } else if (menuPadState.holdDir !== dir) {
      moveMenuFocus(dir);
      menuPadState.holdDir = dir;
      menuPadState.nextMoveAt = now + MENU_NAV_INITIAL_MS;
    } else if (now >= menuPadState.nextMoveAt) {
      moveMenuFocus(dir);
      menuPadState.nextMoveAt = now + MENU_NAV_REPEAT_MS;
    }

    const activatePressed =
      buttonEdge(pad, 0) || // A / Cross
      buttonEdge(pad, 2) || // X / Square
      buttonEdge(pad, 7) || // RT / R2
      buttonEdge(pad, 9);   // Start / Options
    if (activatePressed) activateFocusedItem();

    const backPressed = buttonEdge(pad, 1) || buttonEdge(pad, 8); // B / Circle, Back / Share
    if (backPressed) triggerMenuBack();

    requestAnimationFrame(updateMenuControllerNavigation);
  }

  document.addEventListener("pointerdown", e => {
    const root = getActiveMenuRoot();
    if (!root || isGameScreenActive()) return;
    const target = e.target && e.target.closest ? e.target.closest("button, input, .skin-card") : null;
    if (!target || !root.contains(target) || !isVisibleInteractable(target)) return;
    setMenuFocus(target);
  });

  requestAnimationFrame(updateMenuControllerNavigation);

  // --------- Patch showScreen so preview stays correct ---------
  window.showScreen = function patchedShowScreen(name) {
    baseShowScreen(name);

    if (name === "character") {
      drawShipPreview();
    }

    if (name === "achievements") {
      if (typeof renderAchievements === "function") renderAchievements();
    }

    if (name === "game") {
      if (typeof updateXPUI === "function") updateXPUI();
    }
  };

  const characterScreen = document.getElementById("character-screen");
  if (characterScreen && characterScreen.classList.contains("active")) {
    drawShipPreview();
  }
})();

