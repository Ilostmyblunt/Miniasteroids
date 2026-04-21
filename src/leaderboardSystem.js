// ======================================================
// PRODUCTION LEADERBOARD SYSTEM (ANTI-TAMPER EDITION)
// ======================================================

// =============================
// CONFIG
// =============================
const MAX_ENTRIES = 15;
const NAME_MIN = 3;
const NAME_MAX = 12;

// 🔑 Secret key (do NOT expose publicly in comments when shipping)
const SECRET_KEY = "MiniAsteroids_2026_Integrity";

// Expand anytime
const bannedWords = [
  "fuck","shit","bitch",
  "ass","damn","cunt",
  "dick","pussy","fag",
  "nigger","nigga", "1V"
];

// =============================
// STATE
// =============================
const leaderboardList = document.getElementById("leaderboard-list");

const defaultLeaderboard = [
  { name: "AcePilot", score: 12450 },
  { name: "StarLord", score: 11200 },
  { name: "NovaX", score: 10890 },
  { name: "AstroKid", score: 10420 },
  { name: "PixelComet", score: 9980 },
  { name: "VoidRunner", score: 9450 },
  { name: "Nebula99", score: 9120 },
  { name: "DarkOrbit", score: 8800 },
  { name: "SpaceWolf", score: 8450 },
  { name: "IonBlaster", score: 8100 },
  { name: "QuantumX", score: 7800 },
  { name: "RocketMan", score: 7500 },
  { name: "SolarFlare", score: 7200 },
  { name: "MeteorAce", score: 6900 },
  { name: "GalaxyPro", score: 6600 }
];

let leaderboard = loadLeaderboard();

// =============================
// HASH UTIL
// =============================
function generateHash(name, score) {
  return btoa(name + "|" + score + "|" + SECRET_KEY);
}

function validateEntry(entry) {
  if (!entry.hash) return false;
  return entry.hash === generateHash(entry.name, entry.score);
}

// =============================
// LOAD + VALIDATE
// =============================
function loadLeaderboard() {
  let stored = JSON.parse(localStorage.getItem("leaderboardData"));

  if (!stored) {
    return defaultLeaderboard.map(e => ({
      ...e,
      hash: generateHash(e.name, e.score)
    }));
  }

  // Validate integrity
  const valid = stored.every(validateEntry);

  if (!valid) {
    console.warn("Leaderboard integrity failed. Resetting.");
    localStorage.removeItem("leaderboardData");
    localStorage.removeItem("pbData");
    return defaultLeaderboard.map(e => ({
      ...e,
      hash: generateHash(e.name, e.score)
    }));
  }

  return stored;
}

function saveLeaderboard() {
  localStorage.setItem("leaderboardData", JSON.stringify(leaderboard));
}

// =============================
// PERSONAL BEST (ANTI-TAMPER)
// =============================
function getPersonalBest() {
  const encoded = localStorage.getItem("pbData");
  if (!encoded) return 0;

  try {
    const decoded = atob(encoded);
    const [scoreStr, hash] = decoded.split("|");
    const score = Number(scoreStr);

    if (hash !== generateHash("PB", score)) {
      localStorage.removeItem("pbData");
      return 0;
    }

    return score;
  } catch {
    localStorage.removeItem("pbData");
    return 0;
  }
}

function setPersonalBest(score) {
  const data = score + "|" + generateHash("PB", score);
  localStorage.setItem("pbData", btoa(data));
}

function getSavedName() {
  return localStorage.getItem("lastPlayerName") || "";
}

function setSavedName(name) {
  localStorage.setItem("lastPlayerName", name);
}

// =============================
// NAME SANITIZATION
// =============================
function sanitizeName(name) {
  name = name.replace(/[^a-zA-Z0-9]/g, "");

  if (name.length < NAME_MIN) return null;
  if (name.length > NAME_MAX) name = name.substring(0, NAME_MAX);

  const lower = name.toLowerCase();
  for (const word of bannedWords) {
    if (lower.includes(word)) return null;
  }

  return name;
}

async function renderLeaderboard() {
  if (!leaderboardList || !window.db) return;

  leaderboardList.innerHTML = "";

  const snapshot = await window.db
    .collection("leaderboard")
    .orderBy("score", "desc")
    .limit(15)
    .get();

  let index = 0;

  snapshot.forEach(doc => {
    const player = doc.data();
    const row = document.createElement("div");
    row.className = "leaderboard-row";

    let rankDisplay;
    if (index === 0) rankDisplay = "🥇";
    else if (index === 1) rankDisplay = "🥈";
    else if (index === 2) rankDisplay = "🥉";
    else rankDisplay = `#${index + 1}`;

    row.innerHTML = `
      <span class="leader-rank">${rankDisplay}</span>
      <span class="leader-name">${player.name}</span>
      <span class="leader-score">${player.score}</span>
    `;

    leaderboardList.appendChild(row);
    index++;
  });
}

async function addScoreToLeaderboard(name, score) {
  if (!window.db) return;

  await window.db.collection("leaderboard").add({
    name: name,
    score: score,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });

  renderLeaderboard();
}

// =============================
// GAME OVER HANDLER
// =============================
function handleGameOverNameEntry(score) {
  const nameWrapper = document.getElementById("name-entry-wrapper");
  const nameInput = document.getElementById("player-name-input");
  const submitBtn = document.getElementById("submit-score-btn");
  const errorDiv = document.getElementById("name-error");
  const summaryDiv = document.getElementById("score-summary");

  if (!nameWrapper || !nameInput || !submitBtn) return;

  const personalBest = getPersonalBest();
  const savedName = getSavedName();

  summaryDiv.textContent = `Your Score: ${score}`;

  // 🔒 HARD GATE — NOT A NEW PB
  if (score <= personalBest) {
    nameWrapper.style.display = "none";
    submitBtn.onclick = null; // remove any old handler
    return;
  }

  nameWrapper.style.display = "block";
  nameInput.value = savedName;
  errorDiv.textContent = "";

  submitBtn.onclick = async function () {
    const raw = nameInput.value.trim();
    const cleanName = sanitizeName(raw);

    if (!cleanName) {
      errorDiv.textContent =
        "Name must be 3–12 letters/numbers and no profanity.";
      return;
    }

    // 🔒 DOUBLE CHECK BEFORE WRITE
    const currentPB = getPersonalBest();
    if (score <= currentPB) {
      nameWrapper.style.display = "none";
      submitBtn.onclick = null;
      return;
    }

    await addScoreToLeaderboard(cleanName, score);

    setPersonalBest(score);
    setSavedName(cleanName);

    nameWrapper.style.display = "none";
    submitBtn.onclick = null;
  };
}

// =============================
// EXPORTS
// =============================
window.handleGameOverNameEntry = handleGameOverNameEntry;
window.renderLeaderboard = renderLeaderboard;

// Initial render
renderLeaderboard();

// =============================
// LEADERBOARD STARFIELD (LOCAL ONLY)
// =============================

let lbBgInitialized = false;
let lbStars = [];
let lbComets = [];
let lbCanvas, lbCtx;

function initLeaderboardBackground() {
  if (lbBgInitialized) return;
  lbBgInitialized = true;

  const leaderboardScreen = document.getElementById("leaderboard");
  if (!leaderboardScreen) return;

  // Create canvas
  lbCanvas = document.createElement("canvas");
  lbCanvas.style.position = "absolute";
  lbCanvas.style.top = "-58px";
  lbCanvas.style.left = "0";
  lbCanvas.style.width = "100%";
  lbCanvas.style.height = "calc(100% + 60px)";
  lbCanvas.style.zIndex = "-1";
  lbCanvas.style.pointerEvents = "none";

  leaderboardScreen.appendChild(lbCanvas);

  lbCtx = lbCanvas.getContext("2d");

  resizeLeaderboardCanvas();
  window.addEventListener("resize", resizeLeaderboardCanvas);

  createStars();
  requestAnimationFrame(animateLeaderboardBg);
}

function resizeLeaderboardCanvas() {
  lbCanvas.width = lbCanvas.offsetWidth;
  lbCanvas.height = lbCanvas.offsetHeight;
}

function createStars() {
  lbStars = [];
  for (let i = 0; i < 120; i++) {
    lbStars.push({
      x: Math.random() * lbCanvas.width,
      y: Math.random() * lbCanvas.height,
      size: Math.random() * 2,
      speed: Math.random() * 0.3 + 0.1
    });
  }
}

function spawnComet() {
  lbComets.push({
    x: -50,
    y: Math.random() * lbCanvas.height * 0.6,
    speed: 4 + Math.random() * 2,
    length: 80 + Math.random() * 40
  });
}

function animateLeaderboardBg() {
  if (!lbCanvas) return;

  lbCtx.clearRect(0, 0, lbCanvas.width, lbCanvas.height);

  // Draw stars
  lbCtx.fillStyle = "white";
  lbStars.forEach(star => {
    star.y += star.speed;
    if (star.y > lbCanvas.height) {
      star.y = 0;
      star.x = Math.random() * lbCanvas.width;
    }
    lbCtx.fillRect(star.x, star.y, star.size, star.size);
  });

  // Draw comets
  lbComets.forEach((comet, index) => {
    lbCtx.beginPath();
    const gradient = lbCtx.createLinearGradient(
      comet.x, comet.y,
      comet.x - comet.length, comet.y + comet.length * 0.3
    );
    gradient.addColorStop(0, "white");
    gradient.addColorStop(1, "transparent");

    lbCtx.strokeStyle = gradient;
    lbCtx.lineWidth = 2;
    lbCtx.moveTo(comet.x, comet.y);
    lbCtx.lineTo(comet.x - comet.length, comet.y + comet.length * 0.3);
    lbCtx.stroke();

    comet.x += comet.speed;
    comet.y += comet.speed * 0.2;

    if (comet.x > lbCanvas.width + 100) {
      lbComets.splice(index, 1);
    }
  });

  // Random comet spawn
  if (Math.random() < 0.005) {
    spawnComet();
  }

  requestAnimationFrame(animateLeaderboardBg);
}

// Expose globally
window.initLeaderboardBackground = initLeaderboardBackground;