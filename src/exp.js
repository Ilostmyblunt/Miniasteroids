// ===== EXP SYSTEM =====

// Persistent data
let playerLevel = Number(localStorage.getItem("playerLevel")) || 1;
let playerXP = Number(localStorage.getItem("playerXP")) || 0;

// EXP curve
function getRequiredXP(level = playerLevel) {
  return 100 + (level - 1) * 50;
}

// Add EXP
function addXP(amount) {
  playerXP += amount;

  while (playerXP >= getRequiredXP()) {
    playerXP -= getRequiredXP();
    playerLevel++;

    // Level-based achievements (auto)
    if (typeof checkAchievement === "function") {
      checkAchievement(`level_${playerLevel}`);

      // Back-compat explicit calls (harmless if duplicate)
      if (playerLevel === 5) checkAchievement("level_5");
      if (playerLevel === 10) checkAchievement("level_10");
    }
  }

  localStorage.setItem("playerXP", playerXP);
  localStorage.setItem("playerLevel", playerLevel);

  updateXPUI();
}

// UI update
function updateXPUI() {
  const xpEl = document.getElementById("xp");
  const xpFill = document.getElementById("xp-fill");
  if (!xpEl) return;

  const needed = getRequiredXP();
  xpEl.textContent = `Lv ${playerLevel} — XP ${playerXP}/${needed}`;

  if (xpFill) {
    const pct = Math.min(1, playerXP / needed);
    xpFill.style.width = `${pct * 100}%`;
  }
}

function addWaveXP(waveNumber) {
  const bonusXP = 10 + (waveNumber * 2) + playerLevel;
  addXP(bonusXP);
}

// Expose helpers
function getPlayerLevel() {
  return playerLevel;
}

function resetXP() {
  playerLevel = 1;
  playerXP = 0;
  localStorage.setItem("playerXP", 0);
  localStorage.setItem("playerLevel", 1);
  updateXPUI();
}

// Init on load
updateXPUI();