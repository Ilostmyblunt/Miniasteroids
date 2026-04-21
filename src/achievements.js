// ===== Background System =====
let achBgInitialized = false;
let achCanvas = null;
let achCtx = null;
let achStars = [];
let achComets = [];

// ============================
// ACHIEVEMENTS DATA
// ============================

const achievements = {

// ===== WAVES ===== //
// 🥉 BRONZE (5)
  wave_1:  { name: "First Wave",         description: "Complete your first wave", tier: "bronze", unlocked: false },
  wave_5:  { name: "Getting Warmed Up",  description: "Reach Wave 5", tier: "bronze", unlocked: false },
  wave_10: { name: "Space Survivor",     description: "Reach Wave 10", tier: "bronze", unlocked: false },
  wave_15: { name: "Holding the Line",   description: "Reach Wave 15", tier: "bronze", unlocked: false },
  wave_20: { name: "Deep Space",         description: "Reach Wave 20", tier: "bronze", unlocked: false },
// 🥈 SILVER (3)
  wave_25: { name: "No Turning Back",    description: "Reach Wave 25", tier: "silver", unlocked: false },
  wave_30: { name: "Asteroid Storm",     description: "Reach Wave 30", tier: "silver", unlocked: false },
  wave_40: { name: "Unstoppable",        description: "Reach Wave 40", tier: "silver", unlocked: false },
// 🥇 GOLD (1)
  wave_50: { name: "Legend of the Void", description: "Reach Wave 50", tier: "gold", unlocked: false },

// ===== LEVELS =====//
// 🥉 BRONZE (10)
  level_2:   { name: "Rookie Pilot",        description: "Reach Level 2",   unlocked: false, tier: "bronze" },
  level_5:   { name: "Learning the Ropes",  description: "Reach Level 5",   unlocked: false, tier: "bronze" },
  level_10:  { name: "Getting Stronger",    description: "Reach Level 10",  unlocked: false, tier: "bronze" },
  level_20:  { name: "Space Cadet",         description: "Reach Level 20",  unlocked: false, tier: "bronze" },
  level_30:  { name: "Rising Ace",          description: "Reach Level 30",  unlocked: false, tier: "bronze" },
  level_40:  { name: "Star Operator",       description: "Reach Level 40",  unlocked: false, tier: "bronze" },
  level_50:  { name: "Veteran Pilot",       description: "Reach Level 50",  unlocked: false, tier: "bronze" },
  level_75:  { name: "Elite Flyer",         description: "Reach Level 75",  unlocked: false, tier: "bronze" },
  level_100: { name: "Centurion",           description: "Reach Level 100", unlocked: false, tier: "bronze" },
  level_150: { name: "Deep Space Ace",      description: "Reach Level 150", unlocked: false, tier: "bronze" },
// 🥈 SILVER (7)
  level_200: { name: "Void Commander",      description: "Reach Level 200", unlocked: false, tier: "silver" },
  level_300: { name: "Galaxy Breaker",      description: "Reach Level 300", unlocked: false, tier: "silver" },
  level_400: { name: "Cosmic Architect",    description: "Reach Level 400", unlocked: false, tier: "silver" },
  level_500: { name: "Halfway to Immortal", description: "Reach Level 500", unlocked: false, tier: "silver" },
  level_650: { name: "Astral Overlord",     description: "Reach Level 650", unlocked: false, tier: "silver" },
  level_800: { name: "Stellar Dominator",   description: "Reach Level 800", unlocked: false, tier: "silver" },
  level_900: { name: "Almost Untouchable",  description: "Reach Level 900", unlocked: false, tier: "silver" },
// 🥇 GOLD (1)
  level_1000:{ name: "Ascended Beyond Stars", description: "Reach Level 1000", unlocked: false, tier: "gold" },

// ===== COMBAT ===== //
// 🥉 BRONZE (8)
  first_kill:     { name: "First Shot",           description: "Destroy your first asteroid", tier: "bronze", unlocked: false },
  kills_25:       { name: "Warming Up",           description: "Destroy 25 asteroids", tier: "bronze", unlocked: false },
  kills_100:      { name: "Rock Breaker",         description: "Destroy 100 asteroids", tier: "bronze", unlocked: false },
  kills_500:      { name: "Field Cleaner",        description: "Destroy 500 asteroids", tier: "bronze", unlocked: false },
  kills_2000:     { name: "Belt Disruptor",       description: "Destroy 2,000 asteroids", tier: "bronze", unlocked: false },
  kills_10000:    { name: "Asteroid Hunter",      description: "Destroy 10,000 asteroids", tier: "bronze", unlocked: false },
  kills_50000:    { name: "Orbital Eraser",       description: "Destroy 50,000 asteroids", tier: "bronze", unlocked: false },
  kills_100000:   { name: "Debris Architect",     description: "Destroy 100,000 asteroids", tier: "bronze", unlocked: false },
// 🥈 SILVER (6)
  kills_250000:   { name: "Belt Devastator",      description: "Destroy 250,000 asteroids", tier: "silver", unlocked: false }, 
  kills_500000:   { name: "Void Reaper",          description: "Destroy 500,000 asteroids", tier: "silver", unlocked: false },
  kills_750000:   { name: "System Purifier",      description: "Destroy 750,000 asteroids", tier: "silver", unlocked: false },
  kills_1000000:  { name: "Galactic Cleanser",    description: "Destroy 1,000,000 asteroids", tier: "silver", unlocked: false },
  kills_2500000:  { name: "Cosmic Extinction",    description: "Destroy 2,500,000 asteroids", tier: "silver", unlocked: false },
  kills_5000000:  { name: "Endless Obliteration", description: "Destroy 5,000,000 asteroids", tier: "silver", unlocked: false },
// 🥇 GOLD (1)
  kills_10000000: { name: "Legend of the Void",   description: "Destroy 10,000,000 asteroids", tier: "gold", unlocked: false },

// ===== ECONOMY ===== //
// 🥉 BRONZE (6)
  first_skin: { name: "Fresh Paint",          description: "Buy your first skin", tier: "bronze", unlocked: false },
  skins_5:    { name: "Customizer",           description: "Own 5 skins", tier: "bronze", unlocked: false },
  skins_10:   { name: "Style Starter",        description: "Own 10 skins", tier: "bronze", unlocked: false },
  skins_20:   { name: "Collector",            description: "Own 20 skins", tier: "bronze", unlocked: false },
  skins_30:   { name: "Paint Locker",         description: "Own 30 skins", tier: "bronze", unlocked: false },
  skins_40:   { name: "Wardrobe Growing",     description: "Own 40 skins", tier: "bronze", unlocked: false },
  skins_60:   { name: "Fleet Stylist",        description: "Own 60 skins", tier: "bronze", unlocked: false },
// 🥈 SILVER (3)
  skins_80:   { name: "Palette Commander",    description: "Own 80 skins", tier: "silver", unlocked: false },
  skins_100:  { name: "Style Architect",      description: "Own 100 skins", tier: "silver", unlocked: false },
  skins_125:  { name: "Galactic Collector",   description: "Own 125 skins", tier: "silver", unlocked: false },
  skins_150:  { name: "Vault Keeper",         description: "Own 150 skins", tier: "silver", unlocked: false },
  skins_175:  { name: "Legendary Curator",    description: "Own 175 skins", tier: "silver", unlocked: false },
  skins_190:  { name: "Master of Cosmetics",  description: "Own 190 skins", tier: "silver", unlocked: false },
// 🥇 GOLD (1)
  skins_200:  { name: "Omni Collector",       description: "Own all 200 skins", tier: "gold", unlocked: false },

// ===== RUNS ===== //
// 🥉 BRONZE (5)
  play_1_run:    { name: "First Flight",     description: "Play 1 run", tier: "bronze", unlocked: false },
  play_5_runs:   { name: "Persistent",       description: "Play 5 runs", tier: "bronze", unlocked: false },
  play_10_runs:  { name: "Getting Serious",  description: "Play 10 runs", tier: "bronze", unlocked: false },
  play_20_runs:  { name: "Dedicated Pilot",  description: "Play 20 runs", tier: "bronze", unlocked: false },
  play_30_runs:  { name: "Committed",        description: "Play 30 runs", tier: "bronze", unlocked: false },
// 🥈 SILVER (4)
  play_50_runs:  { name: "Endurance Test",   description: "Play 50 runs", tier: "silver", unlocked: false },
  play_75_runs:  { name: "No Days Off",      description: "Play 75 runs", tier: "silver", unlocked: false },
  play_100_runs: { name: "Centurion Pilot",  description: "Play 100 runs", tier: "silver", unlocked: false },
  play_200_runs: { name: "Warp Veteran",     description: "Play 200 runs", tier: "silver", unlocked: false },
// 🥇 GOLD (1)
  play_500_runs: { name: "Void Addict",      description: "Play 500 runs", tier: "gold", unlocked: false },

  // ===== COINS (LIFETIME EARNED) =====
// 🥉 BRONZE (11)
  coins_250:        { name: "Pocket Change",      description: "Earn 250 coins", tier: "bronze", unlocked: false },
  coins_1000:       { name: "Getting Started",    description: "Earn 1,000 coins", tier: "bronze", unlocked: false },
  coins_5000:       { name: "Small Fortune",      description: "Earn 5,000 coins", tier: "bronze", unlocked: false },
  coins_10000:      { name: "Stacking Credits",   description: "Earn 10,000 coins", tier: "bronze", unlocked: false },
  coins_25000:      { name: "Wealth Builder",     description: "Earn 25,000 coins", tier: "bronze", unlocked: false },
  coins_50000:      { name: "High Roller",        description: "Earn 50,000 coins", tier: "bronze", unlocked: false },
  coins_100000:     { name: "Credit Collector",   description: "Earn 100,000 coins", tier: "bronze", unlocked: false },
  coins_250000:     { name: "Galactic Trader",    description: "Earn 250,000 coins", tier: "bronze", unlocked: false },
  coins_500000:     { name: "Orbital Investor",   description: "Earn 500,000 coins", tier: "bronze", unlocked: false },
  coins_1000000:    { name: "Millionaire Pilot",  description: "Earn 1,000,000 coins", tier: "bronze", unlocked: false },
  coins_2500000:    { name: "Void Financier",     description: "Earn 2,500,000 coins", tier: "bronze", unlocked: false }, 
// 🥈 SILVER (8)
  coins_5000000:    { name: "Astro Mogul",           description: "Earn 5,000,000 coins", tier: "silver", unlocked: false },
  coins_10000000:   { name: "Cosmic Tycoon",         description: "Earn 10,000,000 coins", tier: "silver", unlocked: false },
  coins_25000000:   { name: "Stellar Magnate",       description: "Earn 25,000,000 coins", tier: "silver", unlocked: false },
  coins_50000000:   { name: "Nebula Baron",          description: "Earn 50,000,000 coins", tier: "silver", unlocked: false },
  coins_100000000:  { name: "Galactic Banker",       description: "Earn 100,000,000 coins", tier: "silver", unlocked: false },
  coins_250000000:  { name: "Void Mogul",            description: "Earn 250,000,000 coins", tier: "silver", unlocked: false },
  coins_500000000:  { name: "Half-Billion Overlord", description: "Earn 500,000,000 coins", tier: "silver", unlocked: false },
  coins_750000000:  { name: "Empire of Credits",     description: "Earn 750,000,000 coins", tier: "silver", unlocked: false },
// 🥇 GOLD (1)
  coins_1000000000: { name: "Credit Singularity",    description: "Earn 1,000,000,000 coins", tier: "gold", unlocked: false },

  glow_lord:  { name: "Glow Lord",            description: "Equip a glowing skin", tier: "silver", unlocked: false },
  no_hit_wave: { name: "Untouchable", description: "Clear a wave without taking damage", unlocked: false },
  three_no_hit_waves: { name: "Ghost Ship", description: "Clear 3 waves in a row without taking damage", unlocked: false },

// ===== FUN =====
  default_forever: { name: "Pure Classic",  description: "Play 5 runs with default skin", tier: "bronze", unlocked: false },
  spin_master: { name: "Spin Master", description: "Rotate nonstop for 10 seconds", unlocked: false },
  panic_fire: { name: "Panic Mode", description: "Fire continuously for 5 seconds", unlocked: false },

  // ===== COMBAT EXTENSIONS =====
  multi_kill_3: { name: "Triple Threat", description: "Kill 3 asteroids rapidly", tier: "silver", unlocked: false },
  multi_kill_5: { name: "Chain Reaction", description: "Kill 5 asteroids rapidly", tier: "gold", unlocked: false },
  point_blank: { name: "Point Blank", description: "Destroy asteroid at close range", tier: "silver", unlocked: false },

  // ===== SURVIVAL =====
  survivor_10min: { name: "Iron Will", description: "Survive 10 minutes", tier: "elite", unlocked: false },

  // ===== WAVE BONUS =====
  first_wave: { name: "First Wave", description: "Complete your first wave", tier: "bronze", unlocked: false },
  last_life_clear: { name: "Last Stand", description: "Clear wave on 1 life", tier: "gold", unlocked: false },
  lucky_escape: { name: "Lucky Escape", description: "Survive near death", tier: "gold", unlocked: false },
  screen_clear: { name: "Screen Cleaner", description: "Clear large wave", tier: "silver", unlocked: false },
  fast_clear: { name: "Speed Runner", description: "Clear wave in under 11 seconds", tier: "gold", unlocked: false },

  // ===== GAME OVER =====
  first_game_over: { name: "First Crash", description: "Game over for the first time", tier: "bronze", unlocked: false }
}

// ============================
// SAVE / LOAD
// ============================

function loadAchievements() {
  const saved = JSON.parse(localStorage.getItem("achievements")) || {};
  Object.keys(achievements).forEach(id => {
    achievements[id].unlocked = !!saved[id];
  });
}

function saveAchievements() {
  const data = {};
  Object.keys(achievements).forEach(id => {
    data[id] = achievements[id].unlocked;
  });
  localStorage.setItem("achievements", JSON.stringify(data));
}

// ============================
// TOAST
// ============================

function showAchievementToast(title, desc, tier = "bronze") {
  const toast = document.getElementById("achievement-toast");
  if (!toast) return;

  const titleEl = document.getElementById("achievement-title");
  const descEl = document.getElementById("achievement-desc");

  titleEl.textContent = title;
  descEl.textContent = desc;

  // Reset tier classes
  toast.classList.remove("toast-bronze", "toast-silver", "toast-gold");

  // Apply tier
  toast.classList.add(`toast-${tier}`);

  toast.classList.add("show");

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// ============================
// UNLOCK
// ============================

function unlockAchievement(id) {
  const ach = achievements[id];
  if (!ach || ach.unlocked) return;

  ach.unlocked = true;
  saveAchievements();
  showAchievementToast(ach.name, ach.description, ach.tier || "bronze");
  showAchievementToast(ach.name, ach.description, ach.tier || "silver");
  showAchievementToast(ach.name, ach.description, ach.tier || "gold");
}

function checkAchievement(id) {
  unlockAchievement(id);
}

// ============================
// RENDER
// ============================

function renderAchievements() {
  const list = document.getElementById("achievements-list");
  const progress = document.getElementById("achievement-progress");
  if (!list) return;

  const total = Object.keys(achievements).length;
  const unlocked = Object.values(achievements).filter(a => a.unlocked).length;

  if (progress) {
    progress.textContent = `Unlocked ${unlocked} / ${total} Achievements`;
  }

  list.innerHTML = "";

  Object.keys(achievements).forEach(id => {
    const a = achievements[id];

    const card = document.createElement("div");
card.className = "achievement-card";

// Tier class (bronze / silver / gold)
if (a.tier) {
  card.classList.add(`tier-${a.tier}`);
}

// Unlock state
if (a.unlocked) {
  card.classList.add("unlocked");
}

    const name = document.createElement("div");
    name.textContent = a.name;

    const desc = document.createElement("div");
    desc.textContent = a.description;

    card.append(name, desc);
    list.appendChild(card);
  });

  initAchievementsBackground();
}

// ============================
// BACKGROUND SYSTEM
// ============================

function initAchievementsBackground() {
  if (achBgInitialized) return;
  achBgInitialized = true;

  const screen = document.getElementById("achievements-screen");
  if (!screen) return;

  achCanvas = document.createElement("canvas");
  achCanvas.style.position = "absolute";
  achCanvas.style.top = "-58px";
  achCanvas.style.left = "0";
  achCanvas.style.width = "100%";
  achCanvas.style.height = "calc(100% + 60px)";
  achCanvas.style.zIndex = "-1";
  achCanvas.style.pointerEvents = "none";

  screen.appendChild(achCanvas);
  achCtx = achCanvas.getContext("2d");

  resizeAchievementsCanvas();
  window.addEventListener("resize", resizeAchievementsCanvas);

  createAchievementsStars();
  requestAnimationFrame(animateAchievementsBg);
}

function resizeAchievementsCanvas() {
  achCanvas.width = achCanvas.offsetWidth;
  achCanvas.height = achCanvas.offsetHeight;
}

function createAchievementsStars() {
  achStars = [];
  for (let i = 0; i < 80; i++) {
    achStars.push({
      x: Math.random() * achCanvas.width,
      y: Math.random() * achCanvas.height,
      size: Math.random() * 2,
      speed: 0.2 + Math.random() * 0.3
    });
  }
}

function spawnAchievementComet() {
  achComets.push({
    x: -100,
    y: Math.random() * achCanvas.height * 0.6,
    speed: 4 + Math.random() * 2,
    length: 120
  });
}

function animateAchievementsBg() {
  if (!achCtx) return;

  achCtx.clearRect(0, 0, achCanvas.width, achCanvas.height);

  // Stars
  achCtx.fillStyle = "white";
  achStars.forEach(star => {
    star.y += star.speed;
    if (star.y > achCanvas.height) star.y = 0;
    achCtx.fillRect(star.x, star.y, star.size, star.size);
  });

  // Random comet spawn
  if (Math.random() < 0.002) spawnAchievementComet();

  achComets.forEach((comet, index) => {
    achCtx.strokeStyle = "rgba(238, 255, 0, 0.92)";
    achCtx.lineWidth = 2;

    achCtx.beginPath();
    achCtx.moveTo(comet.x, comet.y);
    achCtx.lineTo(comet.x - comet.length, comet.y);
    achCtx.stroke();

    comet.x += comet.speed;

    if (comet.x > achCanvas.width + 100) {
      achComets.splice(index, 1);
    }
  });

  requestAnimationFrame(animateAchievementsBg);
}

// Init load
loadAchievements();