// ==============================
// WAVE SYSTEM (ENEMY-SYSTEM DRIVEN)
// ==============================

let currentWave = 0;
let waveActive = false;
let currentWaveSpawnCount = 0;

// After wave 12 we lock spawn count
let wave12SpawnCap = null;

function resetWaves() {
  currentWave = 0;
  waveActive = false;
  currentWaveSpawnCount = 0;
  wave12SpawnCap = null;
}

function updateWaves() {
  const isClear =
    (window.EnemySystem && typeof window.EnemySystem.isClear === "function")
      ? window.EnemySystem.isClear()
      : true;

  if (waveActive) {
    if (isClear) {
      waveActive = false;

      // passive XP for completed wave
      if (typeof addWaveXP === "function") addWaveXP(currentWave);

      // let game.js handle wave timers/ach tracking
      if (typeof window.onWaveCompleted === "function") {
        window.onWaveCompleted(currentWave, currentWaveSpawnCount);
      }

      // wave achievements (completion)
      if (typeof checkAchievement === "function") {
        if (currentWave === 1) {
          checkAchievement("first_wave");
          checkAchievement("wave_1");
        }

        if (currentWave >= 5) checkAchievement("wave_5");
        if (currentWave >= 10) checkAchievement("wave_10");
        if (currentWave >= 15) checkAchievement("wave_15");
        if (currentWave >= 20) checkAchievement("wave_20");
        if (currentWave >= 25) checkAchievement("wave_25");
        if (currentWave >= 30) checkAchievement("wave_30");
        if (currentWave >= 40) checkAchievement("wave_40");
        if (currentWave >= 50) checkAchievement("wave_50");
      }
    }
    return;
  }

  // start next wave when clear
  if (isClear) startNextWave();
}

function startNextWave() {
  currentWave++;

  // original scaling formula
  let calculatedSpawn = 3 + Math.floor((currentWave - 1) / 2);

  // lock at wave 12
  if (currentWave === 12) wave12SpawnCap = calculatedSpawn;

  if (currentWave > 12 && wave12SpawnCap !== null) {
    currentWaveSpawnCount = wave12SpawnCap;
  } else {
    currentWaveSpawnCount = calculatedSpawn;
  }

  if (window.EnemySystem && typeof window.EnemySystem.spawnWave === "function") {
    window.EnemySystem.spawnWave(currentWave, currentWaveSpawnCount);
  }

  console.log(`Wave ${currentWave} → ${currentWaveSpawnCount} enemies(base)`);

  if (typeof updateHUD === "function") updateHUD();
  waveActive = true;
}

function getCurrentWave() {
  return currentWave;
}

// expose to window (so game.js can call resetWaves/getCurrentWave)
window.resetWaves = resetWaves;
window.updateWaves = updateWaves;
window.getCurrentWave = getCurrentWave;