// ===== SHIP DEFINITIONS =====

const ships = [
  { id: "classic", name: "Classic", draw: drawClassic },
  { id: "dart", name: "Dart", draw: drawDart },
  { id: "wide", name: "Wide", draw: drawWide },
  { id: "heavy", name: "Heavy", draw: drawHeavy },
  { id: "sentinel", name: "Sentinel", draw: drawSentinel },

  { id: "ufo_scout", name: "UFO Scout", draw: drawUfoScout },
];

// ======================================================
// HELPER
// ======================================================

function renderShipShape(ctx) {
  ctx.fill();
  ctx.stroke();
}

// ======================================================
// SHIPS 
// ======================================================

function drawClassic(ctx) {
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-10, -8);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 8);
  ctx.closePath();
  renderShipShape(ctx);
}

function drawDart(ctx) {
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -5);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-12, 5);
  ctx.closePath();
  renderShipShape(ctx);
}

function drawWide(ctx) {
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  renderShipShape(ctx);
}

function drawHeavy(ctx) {
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  renderShipShape(ctx);

  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  renderShipShape(ctx);
}

function drawSentinel(ctx) {
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(0, -14);
  ctx.lineTo(-14, 0);
  ctx.lineTo(0, 14);
  ctx.closePath();
  renderShipShape(ctx);
}

// ======================================================
// UFO SHIPS (Custom Dome)
// ======================================================

function drawUfoScout(ctx) {
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2);
  renderShipShape(ctx);

  ctx.beginPath();
  ctx.fillStyle = "rgba(180,220,255,0.85)";
  ctx.ellipse(0, -6, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.stroke();
}