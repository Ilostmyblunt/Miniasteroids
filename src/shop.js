const skinsGrid = document.getElementById("skins-grid");
const shopCoinsEl = document.getElementById("shop-coins");

let pendingSkin = null;

/* ===========================
   CONFIRM MODAL
=========================== */
const confirmOverlay = document.createElement("div");
confirmOverlay.className = "confirm-overlay";

confirmOverlay.innerHTML = `
  <div class="confirm-modal">
    <div id="confirm-text" style="margin-bottom:12px"></div>
    <button id="confirm-buy">Buy</button>
    <button id="cancel-buy">Cancel</button>
  </div>
`;

document.body.appendChild(confirmOverlay);

/* ===========================
   BUY BUTTON
=========================== */
document.getElementById("confirm-buy").onclick = () => {
  if (!pendingSkin) return;

  if (window.coins >= pendingSkin.price) {
    window.coins -= pendingSkin.price;
    localStorage.setItem("coins", String(window.coins));

    unlockSkin(pendingSkin.id);
    selectedSkinId = pendingSkin.id;
    localStorage.setItem("selectedSkinId", selectedSkinId);

    // achievement hooks already handled in skins.js / achievements.js, but safe to keep
    if (
      pendingSkin.id !== "default" &&
      typeof achievements !== "undefined" &&
      achievements.first_skin &&
      !achievements.first_skin.unlocked &&
      typeof unlockAchievement === "function"
    ) {
      unlockAchievement("first_skin");
    }
  }

  pendingSkin = null;
  confirmOverlay.classList.remove("active");
  refreshShop();
};

/* ===========================
   CANCEL BUTTON
=========================== */
document.getElementById("cancel-buy").onclick = () => {
  pendingSkin = null;
  confirmOverlay.classList.remove("active");
};

/* ===========================
   SKIN PREVIEW STYLE HELPERS
=========================== */

function getShopSwatchCSS(skin) {
  // Returns { bg, border, glowColor } that are CSS-safe.
  const fallback = "#ffffff";
  if (!skin) return { bg: fallback, border: fallback, glowColor: fallback };

  const type = skin.type || "solid";

  if (type === "solid") {
    const c = skin.color || fallback;
    return { bg: c, border: c, glowColor: c };
  }

  if (type === "dual") {
    const c1 = skin.c1 || fallback;
    const c2 = skin.c2 || fallback;
    const bg = `linear-gradient(45deg, ${c1}, ${c2})`;
    // Border can't be gradient, pick c1 for border/glow
    return { bg, border: c1, glowColor: c1 };
  }

  if (type === "rainbow") {
    // CSS can do gradients easily; optionally animate via background-position
    const bg =
      "linear-gradient(90deg," +
      "hsl(0,100%,60%)," +
      "hsl(60,100%,60%)," +
      "hsl(120,100%,60%)," +
      "hsl(180,100%,60%)," +
      "hsl(240,100%,60%)," +
      "hsl(280,100%,60%)," +
      "hsl(320,100%,60%)" +
      ")";
    return { bg, border: "#ffffff", glowColor: "#ffffff" };
  }

  // Backward-compat: if a legacy skin has skin.color
  if (typeof skin.color === "string" && skin.color) {
    return { bg: skin.color, border: skin.color, glowColor: skin.color };
  }

  return { bg: fallback, border: fallback, glowColor: fallback };
}

/* ===========================
   SHOP UI
=========================== */
function refreshShop() {
  if (!skinsGrid || !shopCoinsEl) return;

  skinsGrid.innerHTML = "";
  shopCoinsEl.textContent = `Coins: ${window.formatNumber(window.coins)}`;

  skins.forEach(skin => {
    const owned = ownsSkin(skin.id);
    const selected = selectedSkinId === skin.id;

    const card = document.createElement("div");
    card.className = "skin-card";
    if (owned) card.classList.add("owned");
    if (selected) card.classList.add("selected");

    const preview = document.createElement("div");
    preview.className = "skin-preview";

    const sw = getShopSwatchCSS(skin);

    // Fill
    preview.style.background = sw.bg;

    // optional rainbow animation (no CSS file changes required)
    if ((skin.type || "") === "rainbow") {
      preview.style.backgroundSize = "300% 300%";
      preview.style.backgroundPosition = "0% 50%";
      // lightweight animation loop
      // (kept per-element to avoid needing CSS @keyframes)
      let t0 = performance.now();
      const anim = () => {
        // Stop animating if element got removed (shop closed / refreshed)
        if (!preview.isConnected) return;
        const t = (performance.now() - t0) * 0.00008;
        const pos = (Math.sin(t * Math.PI * 2) * 50 + 50).toFixed(1);
        preview.style.backgroundPosition = `${pos}% 50%`;
        requestAnimationFrame(anim);
      };
      requestAnimationFrame(anim);
    }

    // Border
    preview.style.border = `2px solid ${sw.border}`;

    // Glow (use a safe color even if bg is gradient)
    preview.style.boxShadow = skin.glow ? `0 0 12px ${sw.glowColor}` : "none";

    const name = document.createElement("div");
    name.className = "skin-name";
    name.textContent = skin.name;

    const price = document.createElement("div");
    price.className = "skin-price";
    price.textContent = owned ? "Owned" : `${window.formatNumber(skin.price)} coins`;

    card.append(preview, name, price);

    card.onclick = () => {
      if (owned) {
        selectedSkinId = skin.id;
        localStorage.setItem("selectedSkinId", skin.id);
        refreshShop();
      } else {
        pendingSkin = skin;
        document.getElementById("confirm-text").textContent =
          `Buy "${skin.name}" for ${window.formatNumber(skin.price)} coins?`;
        confirmOverlay.classList.add("active");
      }
    };

    skinsGrid.appendChild(card);
  });
}

/* ===========================
   NAV
=========================== */
document.getElementById("open-shop-btn").onclick = () => {
  showScreen("shop");
  refreshShop();
};

document.getElementById("close-shop-btn").onclick = () => {
  showScreen("character");
};