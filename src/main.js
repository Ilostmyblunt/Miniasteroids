// ============================
// MAIN (shared screen helpers + game over buttons)
// ============================

// ==============================
// GLOBAL NUMBER FORMATTER
// ==============================

window.formatNumber = function (num) {
  if (num === null || num === undefined) return "0";

  const n = Number(num);

  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1).replace(/\.0$/, "") + "B";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";

  return n.toString();
};

(function () {
  // NOTE: wrapped in an IIFE so we don't leak top-level const/let names
  // that would collide across separate <script> tags.

  function buildScreensMap() {
    return {
      title: document.getElementById("title-screen"),
      character: document.getElementById("character-screen"),
      leaderboard: document.getElementById("leaderboard"),
      multiplayer: document.getElementById("multiplayer-screen"),
      achievements: document.getElementById("achievements-screen"),
      shop: document.getElementById("shop-screen"),
      game: document.getElementById("game-screen"),
      gameover: document.getElementById("gameover-screen")
    };
  }

  // Make sure window.screens exists and has the latest ids.
  window.screens = window.screens || {};
  const fresh = buildScreensMap();
  for (const k in fresh) {
    if (!window.screens[k]) window.screens[k] = fresh[k];
  }

  // Provide showScreen if another script hasn't already.
  if (typeof window.showScreen !== "function") {
    window.showScreen = function showScreen(name) {
      const screens = window.screens || {};
      Object.values(screens).forEach(s => {
        if (s && s.classList) s.classList.remove("active");
      });
      const target = screens[name];
      if (target && target.classList) target.classList.add("active");
    };
  }

  // Game over buttons (safe binding)
  window.gameOverMode = "pve";

  window.setGameOverMode = function setGameOverMode(mode) {
    const next = mode === "multiplayer" ? "multiplayer" : "pve";
    window.gameOverMode = next;

    const retryBtn = document.getElementById("retry-btn");
    if (retryBtn) {
      retryBtn.style.display = next === "multiplayer" ? "none" : "inline-block";
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    const retryBtn = document.getElementById("retry-btn");
    if (retryBtn) {
      retryBtn.onclick = () => {
        if (window.gameOverMode === "multiplayer") return;
        if (typeof window.startGame === "function") window.startGame();
      };
    }

    const quitBtn = document.getElementById("quit-btn");
    if (quitBtn) {
      quitBtn.onclick = () => {
        if (
          window.gameOverMode === "multiplayer" &&
          window.Multiplayer &&
          typeof window.Multiplayer.openLobby === "function"
        ) {
          window.Multiplayer.openLobby();
          return;
        }

        window.showScreen("character");
      };
    }

    window.setGameOverMode("pve");
  });
})();




