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

