// ======================================================
// SKINS SYSTEM – V2 EXPANDED (≈200 SKINS)
// ======================================================

const ownedSkins = JSON.parse(localStorage.getItem("ownedSkins") || '["default"]');
let selectedSkinId = localStorage.getItem("selectedSkinId") || "default";

function ownsSkin(id) {
  return ownedSkins.includes(id);
}

function unlockSkin(id) {
  if (!ownsSkin(id)) {
    ownedSkins.push(id);
    localStorage.setItem("ownedSkins", JSON.stringify(ownedSkins));

    if (typeof checkAchievement === "function") {
      checkAchievement("first_skin");

      const count = ownedSkins.length;
      if (count >= 5)   checkAchievement("skins_5");
      if (count >= 10)  checkAchievement("skins_10");
      if (count >= 20)  checkAchievement("skins_20");
      if (count >= 30)  checkAchievement("skins_30");
      if (count >= 40)  checkAchievement("skins_40");
      if (count >= 60)  checkAchievement("skins_60");
      if (count >= 80)  checkAchievement("skins_80");
      if (count >= 100) checkAchievement("skins_100");
      if (count >= 125) checkAchievement("skins_125");
      if (count >= 150) checkAchievement("skins_150");
      if (count >= 175) checkAchievement("skins_175");
      if (count >= 190) checkAchievement("skins_190");
      if (count >= 200) checkAchievement("skins_200");
    }
  }
}

function getSelectedSkin() {
  const skin = skins.find(s => s.id === selectedSkinId) || skins[0];

  if (skin && skin.glow && typeof checkAchievement === "function") {
    checkAchievement("glow_lord");
  }

  return skin;
}

// ======================================================
// BASE SKINS
// ======================================================

const skins = [
  { id: "default",  name: "Default",  type: "solid",   color: "#ffffff", tier: "common",   glow: false },

  { id: "gray",     name: "Gray",     type: "solid",   color: "#cccccc", tier: "common" },
  { id: "blue",     name: "Blue",     type: "solid",   color: "#4fc3f7", tier: "common" },
  { id: "green",    name: "Green",    type: "solid",   color: "#66bb6a", tier: "common" },
  { id: "orange",   name: "Orange",   type: "solid",   color: "#ffb74d", tier: "common" },
  { id: "purple",   name: "Purple",   type: "solid",   color: "#ba68c8", tier: "common" },
  { id: "pink",     name: "Pink",     type: "solid",   color: "#f48fb1", tier: "common" },
  { id: "lime",     name: "Lime",     type: "solid",   color: "#d4e157", tier: "common" },
  { id: "cyan",     name: "Cyan",     type: "solid",   color: "#26c6da", tier: "common" },
  { id: "navy",     name: "Navy",     type: "solid",   color: "#3949ab", tier: "common" },
  { id: "bronze",   name: "Bronze",   type: "solid",   color: "#a1887f", tier: "common" },
  { id: "charcoal", name: "Charcoal", type: "solid",   color: "#616161", tier: "common" },

  { id: "gold",      name: "Gold",      type: "solid",  color: "#ffd700", tier: "rare",      glow: true },
  { id: "crimson",   name: "Crimson",   type: "solid",  color: "#e53935", tier: "rare",      glow: true },
  { id: "neon-blue", name: "Neon Blue", type: "solid",  color: "#00e5ff", tier: "rare",      glow: true },
  { id: "neon-green",name: "Neon Green",type: "solid",  color: "#00e676", tier: "rare",      glow: true },
  { id: "lava",      name: "Lava",      type: "solid",  color: "#ff3d00", tier: "rare",      glow: true },
  { id: "plasma",    name: "Plasma",    type: "solid",  color: "#ff00ff", tier: "rare",      glow: true },

  // These were previously "linear" / invalid strings.
  { id: "rainbow",   name: "Rainbow",   type: "rainbow", tier: "legendary", glow: true },
  { id: "galaxy",    name: "Galaxy",    type: "solid",   color: "#9c27b0", tier: "legendary", glow: true },
  { id: "blackhole", name: "Black Hole",type: "solid",   color: "#532c46", tier: "legendary", glow: true }
];

// ======================================================
// AUTO GENERATION
// ======================================================

function generateSkins() {
  const baseColors = 60;
  const dualTone = 60;
  const neon = 40;
  const legendary = 37;

  for (let i = 0; i < baseColors; i++) {
    skins.push({
      id: `variant_common_${i}`,
      name: `Variant ${i + 1}`,
      type: "solid",
      color: `hsl(${i * 6}, 80%, 60%)`,
      tier: "common"
    });
  }

  // IMPORTANT: dual tone now stores TWO real colors (canvas can use them)
  for (let i = 0; i < dualTone; i++) {
    const c1 = `hsl(${i * 6}, 80%, 60%)`;
    const c2 = `hsl(${(i * 6 + 180) % 360}, 80%, 50%)`;

    skins.push({
      id: `dual_uncommon_${i}`,
      name: `Dual Tone ${i + 1}`,
      type: "dual",
      c1,
      c2,
      tier: "uncommon"
    });
  }

  for (let i = 0; i < neon; i++) {
    skins.push({
      id: `neon_rare_${i}`,
      name: `Neon ${i + 1}`,
      type: "solid",
      color: `hsl(${i * 9}, 100%, 55%)`,
      tier: "rare",
      glow: true
    });
  }

  for (let i = 0; i < legendary; i++) {
    skins.push({
      id: `legendary_${i}`,
      name: `Mythic ${i + 1}`,
      type: "solid",
      color: `hsl(${i * 10}, 90%, 50%)`,
      tier: "legendary",
      glow: true
    });
  }
}

generateSkins();

// ======================================================
// HYBRID PRICE SYSTEM (1 → 1,000,000,000)
// ======================================================

const PRICE_RANGES = {
  common: [1, 100000],
  uncommon: [100000, 10000000],
  rare: [10000000, 200000000],
  legendary: [200000000, 1000000000]
};

function applyHybridPricing() {
  Object.keys(PRICE_RANGES).forEach(tier => {
    const tierSkins = skins.filter(s => s.tier === tier);
    const [min, max] = PRICE_RANGES[tier];

    tierSkins.forEach((skin, index) => {
      const t = tierSkins.length <= 1 ? 1 : index / (tierSkins.length - 1);
      skin.price = Math.floor(min + (max - min) * t);
    });
  });
}

applyHybridPricing();

// ======================================================
// ENSURE DEFAULT OWNED
// ======================================================

if (!ownsSkin("default")) unlockSkin("default");