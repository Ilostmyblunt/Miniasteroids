// ========================================
// TITLE SCREEN BACKGROUND (POLISHED)
// Starfield + Slow Asteroids + Comets
// ========================================

const titleCanvas = document.getElementById("title-bg");

if (titleCanvas) {
  const ctx = titleCanvas.getContext("2d");

  function resize() {
    titleCanvas.width = window.innerWidth;
    titleCanvas.height = window.innerHeight;
  }

  resize();
  window.addEventListener("resize", resize);

  // ========================================
  // STARFIELD (PARALLAX LAYERS)
  // ========================================

  const stars = [];
  const STAR_LAYERS = 3;

  for (let l = 0; l < STAR_LAYERS; l++) {
    for (let i = 0; i < 60; i++) {
      stars.push({
        x: Math.random() * titleCanvas.width,
        y: Math.random() * titleCanvas.height,
        size: Math.random() * (l + 1),
        speed: 0.15 + l * 0.25
      });
    }
  }

  function updateStars() {
    stars.forEach(s => {
      s.y += s.speed;
      if (s.y > titleCanvas.height) {
        s.y = 0;
        s.x = Math.random() * titleCanvas.width;
      }
    });
  }

  function drawStars() {
    ctx.fillStyle = "white";
    stars.forEach(s => {
      ctx.globalAlpha = 0.4 + s.size * 0.2;
      ctx.fillRect(s.x, s.y, s.size + 1, s.size + 1);
    });
    ctx.globalAlpha = 1;
  }

  // ========================================
// FALLING ASTEROIDS (FIXED SLOW ROTATION)
// ========================================

const asteroids = [];

function generateShape(size) {
  const points = [];
  const count = 8;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 / count) * i;
    const radius = size * (0.75 + Math.random() * 0.25);
    points.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius
    });
  }

  return points;
}

function createAsteroid() {
  const size = Math.random() * 25 + 12;

  asteroids.push({
    x: Math.random() * titleCanvas.width,
    y: -size,
    size,
    speed: Math.random() * 0.6 + 0.2,
    rotation: Math.random() * Math.PI * 2,

    // 👇 EXTREMELY slow rotation
    rotSpeed: (Math.random() - 0.5) * 0.0015,

    points: generateShape(size)
  });
}

for (let i = 0; i < 12; i++) createAsteroid();

function drawAsteroid(a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rotation);

  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();

  a.points.forEach((p, i) => {
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  });

  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function updateAsteroids() {
  asteroids.forEach(a => {
    a.y += a.speed;
    a.rotation += a.rotSpeed;

    if (a.y > titleCanvas.height + 60) {
      a.y = -60;
      a.x = Math.random() * titleCanvas.width;
    }
  });
}

  // ========================================
  // COMET SYSTEM
  // ========================================

  const comets = [];

  function spawnComet() {
    comets.push({
      x: Math.random() * titleCanvas.width,
      y: -20,
      length: 120 + Math.random() * 80,
      speed: 4 + Math.random() * 2,
      angle: Math.PI / 4
    });
  }

  function updateComets() {
    comets.forEach((c, i) => {
      c.x += Math.cos(c.angle) * c.speed;
      c.y += Math.sin(c.angle) * c.speed;

      if (c.y > titleCanvas.height + 100 || c.x > titleCanvas.width + 100) {
        comets.splice(i, 1);
      }
    });

    // Random spawn chance
    if (Math.random() < 0.003) spawnComet();
  }

  function drawComets() {
    comets.forEach(c => {
      const grad = ctx.createLinearGradient(
        c.x,
        c.y,
        c.x - Math.cos(c.angle) * c.length,
        c.y - Math.sin(c.angle) * c.length
      );

      grad.addColorStop(0, "white");
      grad.addColorStop(1, "transparent");

      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(
        c.x - Math.cos(c.angle) * c.length,
        c.y - Math.sin(c.angle) * c.length
      );
      ctx.stroke();
    });
  }

  // ========================================
  // MAIN LOOP (TITLE ONLY)
  // ========================================

  function animate() {
    ctx.clearRect(0, 0, titleCanvas.width, titleCanvas.height);

    updateStars();
    drawStars();

    updateAsteroids();
    asteroids.forEach(drawAsteroid);

    updateComets();
    drawComets();

    requestAnimationFrame(animate);
  }

  animate();
}