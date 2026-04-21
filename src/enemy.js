// ======================================================
// ENEMY SYSTEM (Asteroids + Sniper + Orbital Shield) - pooled arrays
// ======================================================
(function () {
  const asteroids = [];
  const asteroidPool = [];

  const snipers = [];
  const sniperPool = [];

  // ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦ orbital enemy
  const orbitals = [];
  const orbitalPool = [];

  const enemyBullets = [];
  const enemyBulletPool = [];

  // difficulty
  let cappedSpawnCount = null;
  let asteroidSpeedMult = 1.0;
  let wavesSinceAnySpecial = 0;
  let wavesSinceSniper = 0;
  let wavesSinceOrbital = 0;

  // --------- utils ----------
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function takeFromPool(pool, factory) {
    return pool.length ? pool.pop() : factory();
  }

  function recycleToPool(pool, obj) {
    pool.push(obj);
  }

  function generateAsteroidShape(radius) {
    const pts = [];
    const count = Math.floor(Math.random() * 5) + 8;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 / count) * i;
      const o = radius * (0.7 + Math.random() * 0.4);
      pts.push({ x: Math.cos(a) * o, y: Math.sin(a) * o });
    }
    return pts;
  }

  function updateAsteroidDifficultyForWave(waveNumber) {
    if (waveNumber <= 12) {
      asteroidSpeedMult = 1.0;
      return;
    }
    asteroidSpeedMult = 1.0 + (waveNumber - 12) * 0.06;
  }

  // --------- spawn ----------
  function spawnAsteroid(size, canvas) {
    const map = { large: 42, medium: 26, small: 16 };
    const r = map[size];

    const sp = (Math.random() * 1.5 + 0.5) * asteroidSpeedMult;
    const a = Math.random() * Math.PI * 2;

    const obj = takeFromPool(asteroidPool, () => ({
      kind: "asteroid",
      x: 0, y: 0, vx: 0, vy: 0,
      angle: 0, rotation: 0,
      size: "large",
      radius: 42,
      points: []
    }));

    obj.kind = "asteroid";
    obj.size = size;
    obj.radius = r;

    obj.x = Math.random() * canvas.width;
    obj.y = Math.random() * canvas.height;

    obj.vx = Math.cos(a) * sp;
    obj.vy = Math.sin(a) * sp;

    obj.angle = Math.random() * Math.PI * 2;
    obj.rotation = (Math.random() - 0.5) * 0.02;

    obj.points = generateAsteroidShape(r);

    asteroids.push(obj);
  }

  function splitAsteroid(a, canvas) {
    if (a.size === "large") {
      spawnAsteroid("medium", canvas);
      spawnAsteroid("medium", canvas);
    } else if (a.size === "medium") {
      spawnAsteroid("small", canvas);
      spawnAsteroid("small", canvas);
    }
  }

  function spawnSniper(canvas) {
    const side = Math.floor(Math.random() * 4);
    const pad = 30;

    const obj = takeFromPool(sniperPool, () => ({
      kind: "sniper",
      x: 0, y: 0,
      vx: 0, vy: 0,
      radius: 18,
      state: "aim", // aim -> charge -> fire
      t: 0,
      aimX: 0, aimY: 0,
      cooldownMs: 0
    }));

    obj.kind = "sniper";
    obj.radius = 18;
    obj.state = "aim";
    obj.t = 0;
    obj.cooldownMs = 0;

    if (side === 0) { obj.x = rand(pad, canvas.width - pad); obj.y = pad; }
    if (side === 1) { obj.x = canvas.width - pad; obj.y = rand(pad, canvas.height - pad); }
    if (side === 2) { obj.x = rand(pad, canvas.width - pad); obj.y = canvas.height - pad; }
    if (side === 3) { obj.x = pad; obj.y = rand(pad, canvas.height - pad); }

    snipers.push(obj);
  }

  // ======================================================
  // ORBITAL SHIELD ENEMY (UPDATED to match your pitch)
  // - 3 orbiting nodes are destructible
  // - Each destroyed node removes its matching ring segment
  // - Core is invulnerable until at least 1 node is destroyed
  // ======================================================

  const ORBIT_NODE_COUNT = 3;
  const ORBIT_NODE_R = 9;          // hitbox/draw radius for nodes
  const ORBIT_RING_LINE_W = 2;
  const ORBIT_SEG_HALF_ANGLE = 0.95; // ~109ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â° segment width (gap between segments)

  function popcount3(mask) {
    // mask is only 3 bits, cheap popcount
    let c = 0;
    if (mask & 1) c++;
    if (mask & 2) c++;
    if (mask & 4) c++;
    return c;
  }

  function spawnOrbital(canvas) {
    const pad = 80;

    const obj = takeFromPool(orbitalPool, () => ({
      kind: "orbital",
      x: 0, y: 0,

      // core
      radiusCore: 14,

      // orbit params
      orbitR: 34,
      orbitAngle: 0,
      orbitSpeed: 0.0022, // radians per ms

      // node state (bitmask: 1=alive for node0, 2=node1, 4=node2)
      nodeMask: 0b111
    }));

    obj.kind = "orbital";
    obj.x = rand(pad, canvas.width - pad);
    obj.y = rand(pad, canvas.height - pad);

    obj.radiusCore = 14;
    obj.orbitR = 34;
    obj.orbitAngle = rand(0, Math.PI * 2);
    obj.orbitSpeed = 0.0017 + Math.random() * 0.0012;

    obj.nodeMask = 0b111;

    orbitals.push(obj);
  }

  function getOrbiterAngle(o, idx) {
    return o.orbitAngle + (Math.PI * 2 * idx) / ORBIT_NODE_COUNT;
  }

  function getOrbiterPos(o, idx) {
    const a = getOrbiterAngle(o, idx);
    return {
      x: o.x + Math.cos(a) * o.orbitR,
      y: o.y + Math.sin(a) * o.orbitR
    };
  }

  function isNodeAlive(o, idx) {
    return (o.nodeMask & (1 << idx)) !== 0;
  }

  function killNode(o, idx) {
    o.nodeMask &= ~(1 << idx);
  }

  function coreIsVulnerable(o) {
    // ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦ core only vulnerable once at least 1 node is gone
    return popcount3(o.nodeMask) <= (ORBIT_NODE_COUNT - 1);
  }

  function fireEnemyBullet(x, y, vx, vy) {
    const b = takeFromPool(enemyBulletPool, () => ({
      x: 0, y: 0, vx: 0, vy: 0, life: 0, r: 3
    }));
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.life = 120;
    b.r = 3;
    enemyBullets.push(b);
  }

  // --------- public API ----------
  const EnemySystem = {
    reset() {
      while (asteroids.length) recycleToPool(asteroidPool, asteroids.pop());
      while (snipers.length) recycleToPool(sniperPool, snipers.pop());
      while (orbitals.length) recycleToPool(orbitalPool, orbitals.pop());
      while (enemyBullets.length) recycleToPool(enemyBulletPool, enemyBullets.pop());

      cappedSpawnCount = null;
      asteroidSpeedMult = 1.0;
      wavesSinceAnySpecial = 0;
      wavesSinceSniper = 0;
      wavesSinceOrbital = 0;
    },

    isClear() {
      return (
        asteroids.length === 0 &&
        snipers.length === 0 &&
        orbitals.length === 0 &&
        enemyBullets.length === 0
      );
    },

    spawnWave(waveNumber, baseCount) {
      if (waveNumber === 12 && cappedSpawnCount == null) cappedSpawnCount = baseCount;
      updateAsteroidDifficultyForWave(waveNumber);

      let count = baseCount;

      if (waveNumber >= 12 && cappedSpawnCount != null) {
        count = Math.min(count, cappedSpawnCount);
      }

      const SAFE_MAX = 140;
      if (count > SAFE_MAX) count = SAFE_MAX;

      const canvas = document.getElementById("gameCanvas");
      if (!canvas) return;

      // asteroids
      for (let i = 0; i < count; i++) spawnAsteroid("large", canvas);

      // snipers begin at wave 6, not before; after that they are chance-based with anti-streak fallback.
      let sniperCount = 0;
      const forceSniper = waveNumber > 6 && wavesSinceSniper >= 4;
      if (waveNumber === 6) {
        sniperCount = 1;
      } else if (waveNumber > 6) {
        const sniperChance = Math.min(0.55, 0.22 + (waveNumber - 6) * 0.018);
        if (forceSniper || Math.random() < sniperChance) {
          sniperCount = 1;
          if (waveNumber >= 24 && Math.random() < 0.28) sniperCount++;
        }
      }

      // orbitals start at wave 4; after that they appear on random waves with anti-streak fallback.
      let orbitalCount = 0;
      const forceOrbital = waveNumber > 4 && wavesSinceOrbital >= 4;
      if (waveNumber === 4) {
        orbitalCount = 1;
      } else if (waveNumber > 4) {
        const orbitalChance = Math.min(0.7, 0.28 + (waveNumber - 4) * 0.014);
        if (forceOrbital || Math.random() < orbitalChance) {
          orbitalCount = 1;
          if (waveNumber >= 18 && Math.random() < 0.32) orbitalCount++;
          if (waveNumber >= 34 && Math.random() < 0.20) orbitalCount++;
        }
      }

      // hard fallback: avoid long "no special enemies" streaks in normal waves.
      if (waveNumber >= 8 && sniperCount === 0 && orbitalCount === 0 && wavesSinceAnySpecial >= 3) {
        if (Math.random() < 0.5 && waveNumber >= 6) sniperCount = 1;
        else orbitalCount = 1;
      }

      orbitalCount = Math.min(3, orbitalCount);
      for (let i = 0; i < sniperCount; i++) spawnSniper(canvas);
      for (let i = 0; i < orbitalCount; i++) spawnOrbital(canvas);

      const specials = sniperCount + orbitalCount;
      if (specials > 0) wavesSinceAnySpecial = 0;
      else wavesSinceAnySpecial++;

      if (waveNumber >= 6) {
        if (sniperCount > 0) wavesSinceSniper = 0;
        else wavesSinceSniper++;
      }

      if (waveNumber >= 4) {
        if (orbitalCount > 0) wavesSinceOrbital = 0;
        else wavesSinceOrbital++;
      }
    },

    update(dtMs, api) {
      const { canvas, player, bullets, wrap, distSq, spawnDebris, onPlayerHit, onEnemyKilled } = api;

      // --- move asteroids ---
      for (let i = asteroids.length - 1; i >= 0; i--) {
        const a = asteroids[i];
        a.x += a.vx;
        a.y += a.vy;
        a.angle += a.rotation;
        wrap(a);
      }

      // --- sniper behavior ---
      for (let i = snipers.length - 1; i >= 0; i--) {
        const s = snipers[i];
        s.t += dtMs;

        s.aimX = player.x;
        s.aimY = player.y;

        if (s.state === "aim") {
          const dx = player.x - s.x;
          const dy = player.y - s.y;
          const d = Math.hypot(dx, dy) || 1;

          const desired = 260;
          const push = (d - desired) * 0.0008;
          s.x += (dx / d) * push * dtMs;
          s.y += (dy / d) * push * dtMs;

          if (s.t >= 1200) {
            s.state = "charge";
            s.t = 0;
          }
        } else if (s.state === "charge") {
          if (s.t >= 900) {
            s.state = "fire";
            s.t = 0;

            const dx = player.x - s.x;
            const dy = player.y - s.y;
            const d = Math.hypot(dx, dy) || 1;

            const sp = 7.2;
            fireEnemyBullet(s.x, s.y, (dx / d) * sp, (dy / d) * sp);

            s.state = "aim";
            s.t = 0;
          }
        }

        if (s.x < 10) s.x = 10;
        if (s.x > canvas.width - 10) s.x = canvas.width - 10;
        if (s.y < 10) s.y = 10;
        if (s.y > canvas.height - 10) s.y = canvas.height - 10;
      }

      // --- orbital update (rotate shields) ---
      for (let i = orbitals.length - 1; i >= 0; i--) {
        const o = orbitals[i];
        o.orbitAngle += o.orbitSpeed * dtMs;

        // keep on screen (soft clamp)
        if (o.x < 40) o.x = 40;
        if (o.x > canvas.width - 40) o.x = canvas.width - 40;
        if (o.y < 40) o.y = 40;
        if (o.y > canvas.height - 40) o.y = canvas.height - 40;
      }

      // --- enemy bullets ---
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        b.x += b.vx;
        b.y += b.vy;
        b.life--;
        wrap(b);
        if (b.life <= 0) {
          enemyBullets.splice(i, 1);
          recycleToPool(enemyBulletPool, b);
        }
      }

      // --- collisions ---
      // Player vs asteroids
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        const r = player.radius + a.radius;
        if (distSq(player.x, player.y, a.x, a.y) < r * r) {
          onPlayerHit();
          break;
        }
      }

      // Player vs enemy bullets
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        const r = player.radius + b.r;
        if (distSq(player.x, player.y, b.x, b.y) < r * r) {
          enemyBullets.splice(i, 1);
          recycleToPool(enemyBulletPool, b);
          onPlayerHit();
          break;
        }
      }

      // Player vs orbital (core + alive nodes contact damage)
      for (let oi = 0; oi < orbitals.length; oi++) {
        const o = orbitals[oi];

        // core contact
        {
          const r = player.radius + o.radiusCore;
          if (distSq(player.x, player.y, o.x, o.y) < r * r) {
            onPlayerHit();
            break;
          }
        }

        // nodes contact (only alive ones)
        for (let k = 0; k < ORBIT_NODE_COUNT; k++) {
          if (!isNodeAlive(o, k)) continue;
          const p = getOrbiterPos(o, k);
          const r = player.radius + ORBIT_NODE_R;
          if (distSq(player.x, player.y, p.x, p.y) < r * r) {
            onPlayerHit();
            break;
          }
        }
      }

      // Bullets vs asteroids / snipers / orbitals
      for (let bi = bullets.length - 1; bi >= 0; bi--) {
        const pb = bullets[bi];
        let consumed = false;

        // asteroids
        for (let ai = asteroids.length - 1; ai >= 0; ai--) {
          const a = asteroids[ai];
          const r = a.radius;
          if (distSq(pb.x, pb.y, a.x, a.y) < r * r) {
            spawnDebris(a.x, a.y, a.vx, a.vy);

            onEnemyKilled({
              kind: "asteroid",
              size: a.size,
              radius: a.radius,
              x: a.x,
              y: a.y,
              vx: a.vx,
              vy: a.vy
            });

            splitAsteroid(a, canvas);

            asteroids.splice(ai, 1);
            recycleToPool(asteroidPool, a);

            bullets.splice(bi, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // snipers
        for (let si = snipers.length - 1; si >= 0; si--) {
          const s = snipers[si];
          const r = s.radius;
          if (distSq(pb.x, pb.y, s.x, s.y) < r * r) {
            spawnDebris(s.x, s.y, 0, 0);

            onEnemyKilled({
              kind: "sniper",
              x: s.x,
              y: s.y,
              radius: s.radius
            });

            snipers.splice(si, 1);
            recycleToPool(sniperPool, s);

            bullets.splice(bi, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // orbitals
        for (let oi = orbitals.length - 1; oi >= 0; oi--) {
          const o = orbitals[oi];

          // 1) alive nodes take hits (and open ring)
          let hitNode = false;
          for (let k = 0; k < ORBIT_NODE_COUNT; k++) {
            if (!isNodeAlive(o, k)) continue;

            const p = getOrbiterPos(o, k);
            if (distSq(pb.x, pb.y, p.x, p.y) < ORBIT_NODE_R * ORBIT_NODE_R) {
              // ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã¢â‚¬Â¦ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¦ break node + matching ring segment disappears via draw()
              killNode(o, k);

              // effects
              spawnDebris(p.x, p.y, 0, 0);

              // optional meta (game.js can ignore safely)
              if (typeof onEnemyKilled === "function") {
                onEnemyKilled({ kind: "orbital_node", x: p.x, y: p.y, nodeIndex: k });
              }

              // consume player bullet
              bullets.splice(bi, 1);
              consumed = true;
              hitNode = true;
              break;
            }
          }
          if (hitNode) break;
          if (consumed) break;

          // 2) core only vulnerable once at least one node is destroyed
          if (!coreIsVulnerable(o)) {
            // core still protected; do nothing (bullet continues)
            continue;
          }

          // 3) core kill
          const r = o.radiusCore;
          if (distSq(pb.x, pb.y, o.x, o.y) < r * r) {
            spawnDebris(o.x, o.y, 0, 0);

            onEnemyKilled({
              kind: "orbital",
              x: o.x,
              y: o.y,
              radius: o.radiusCore
            });

            orbitals.splice(oi, 1);
            recycleToPool(orbitalPool, o);

            bullets.splice(bi, 1);
            consumed = true;
            break;
          }
        }
      }
    },

    draw(ctx) {
      // asteroids
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let j = 0; j < a.points.length; j++) {
          const p = a.points[j];
          if (j) ctx.lineTo(p.x, p.y);
          else ctx.moveTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // snipers (diamond + charge line)
      for (let i = 0; i < snipers.length; i++) {
        const s = snipers[i];

        if (s.state === "charge") {
          ctx.save();
          ctx.strokeStyle = "rgba(255,60,60,0.85)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.aimX, s.aimY);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(16, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-16, 0);
        ctx.closePath();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // orbitals (core + nodes + segmented ring)
      for (let i = 0; i < orbitals.length; i++) {
        const o = orbitals[i];

        // segmented ring: each node "owns" a segment; segment disappears when node dies
        ctx.save();
        ctx.strokeStyle = "rgb(0, 64, 255)";
        ctx.lineWidth = ORBIT_RING_LINE_W;

        for (let k = 0; k < ORBIT_NODE_COUNT; k++) {
          if (!isNodeAlive(o, k)) continue;

          const mid = getOrbiterAngle(o, k);
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.orbitR, mid - ORBIT_SEG_HALF_ANGLE, mid + ORBIT_SEG_HALF_ANGLE);
          ctx.stroke();
        }
        ctx.restore();

        // nodes (only alive ones)
        for (let k = 0; k < ORBIT_NODE_COUNT; k++) {
          if (!isNodeAlive(o, k)) continue;
          const p = getOrbiterPos(o, k);

          ctx.save();
          ctx.strokeStyle = "white";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, ORBIT_NODE_R, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // core (visual changes based on vulnerability)
        const vulnerable = coreIsVulnerable(o);

        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.strokeStyle = vulnerable ? "white" : "rgb(255, 0, 0)";
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(0, 0, o.radiusCore, 0, Math.PI * 2);
        ctx.stroke();

        // inner mark
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();
        ctx.restore();
      }

      // enemy bullets
      ctx.save();
      ctx.fillStyle = "white";
      for (let i = 0; i < enemyBullets.length; i++) {
        const b = enemyBullets[i];
        ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
      }
      ctx.restore();
    }
  };

  window.EnemySystem = EnemySystem;
})();
// ======================================================
// BOSS EXTENSION (every 10th wave)
// ======================================================
(function () {
  const es = window.EnemySystem;
  if (!es) return;

  const bosses = [];
  const bossBullets = [];

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function clampAbs(v, maxAbs) {
    if (v > maxAbs) return maxAbs;
    if (v < -maxAbs) return -maxAbs;
    return v;
  }

  function spawnBoss(waveNumber, canvas) {
    const tier = Math.max(1, Math.floor(waveNumber / 10));
    const radius = 44 + Math.min(20, tier * 2);
    const hpMax = 90 + tier * 35;

    bosses.push({
      kind: "boss",
      wave: waveNumber,
      tier,
      x: canvas.width * 0.5 + rand(-90, 90),
      y: canvas.height * 0.28 + rand(-50, 30),
      vx: rand(-1.2, 1.2),
      vy: rand(0.8, 1.6),
      radius,
      hp: hpMax,
      hpMax,
      fireMs: 900,
      burstTick: 0,
      angle: rand(0, Math.PI * 2)
    });
  }

  function fireBossBullet(x, y, vx, vy, r, life) {
    bossBullets.push({ x, y, vx, vy, r, life });
  }

  function fireBossPattern(b, player) {
    const base = Math.atan2(player.y - b.y, player.x - b.x);
    const spreadShots = Math.min(10, 6 + b.tier);
    const spread = 1.1;
    const speed = 4.7 + b.tier * 0.2;
    const bulletR = 4 + Math.min(2, Math.floor(b.tier / 3));

    for (let i = 0; i < spreadShots; i++) {
      const t = spreadShots <= 1 ? 0.5 : i / (spreadShots - 1);
      const a = base + (t - 0.5) * spread;
      fireBossBullet(b.x, b.y, Math.cos(a) * speed, Math.sin(a) * speed, bulletR, 140);
    }

    b.burstTick = (b.burstTick + 1) % 4;
    if (b.burstTick === 0) {
      const ring = 7 + Math.min(5, b.tier);
      const ringSpeed = 3.8 + b.tier * 0.12;
      for (let i = 0; i < ring; i++) {
        const a = (Math.PI * 2 * i) / ring;
        fireBossBullet(b.x, b.y, Math.cos(a) * ringSpeed, Math.sin(a) * ringSpeed, bulletR, 115);
      }
    }
  }

  const origReset = es.reset.bind(es);
  const origIsClear = es.isClear.bind(es);
  const origSpawnWave = es.spawnWave.bind(es);
  const origUpdate = es.update.bind(es);
  const origDraw = es.draw.bind(es);

  es.reset = function resetWithBoss() {
    origReset();
    bosses.length = 0;
    bossBullets.length = 0;
  };

  es.isClear = function isClearWithBoss() {
    return origIsClear() && bosses.length === 0 && bossBullets.length === 0;
  };

  es.spawnWave = function spawnWaveWithBoss(waveNumber, baseCount) {
    if (waveNumber % 10 !== 0) {
      origSpawnWave(waveNumber, baseCount);
      return;
    }

    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;

    spawnBoss(waveNumber, canvas);

    // light escorts to keep pressure without overwhelming the boss fight
    const escortCount = Math.min(3, 1 + Math.floor(waveNumber / 20));
    if (escortCount > 0) {
      origSpawnWave(waveNumber, escortCount);
    }
  };

  es.update = function updateWithBoss(dtMs, api) {
    origUpdate(dtMs, api);

    const { canvas, player, bullets, wrap, distSq, onPlayerHit, onEnemyKilled, spawnDebris } = api;
    const frameScale = dtMs / (1000 / 60);

    for (let i = bosses.length - 1; i >= 0; i--) {
      const b = bosses[i];

      const dx = player.x - b.x;
      const dy = player.y - b.y;
      const d = Math.hypot(dx, dy) || 1;

      b.vx += (dx / d) * 0.03 * frameScale;
      b.vy += (dy / d) * 0.03 * frameScale;
      b.vx = clampAbs(b.vx, 2.1);
      b.vy = clampAbs(b.vy, 2.1);

      b.x += b.vx * frameScale;
      b.y += b.vy * frameScale;
      b.angle += 0.015 * frameScale;

      const pad = b.radius + 16;
      if (b.x < pad) { b.x = pad; b.vx = Math.abs(b.vx); }
      if (b.x > canvas.width - pad) { b.x = canvas.width - pad; b.vx = -Math.abs(b.vx); }
      if (b.y < pad) { b.y = pad; b.vy = Math.abs(b.vy); }
      if (b.y > canvas.height - pad) { b.y = canvas.height - pad; b.vy = -Math.abs(b.vy); }

      b.fireMs -= dtMs;
      if (b.fireMs <= 0) {
        fireBossPattern(b, player);
        b.fireMs = Math.max(380, 980 - b.tier * 70);
      }

      const pr = player.radius + b.radius;
      if (distSq(player.x, player.y, b.x, b.y) < pr * pr) {
        onPlayerHit();
      }
    }

    for (let i = bossBullets.length - 1; i >= 0; i--) {
      const bb = bossBullets[i];
      bb.x += bb.vx * frameScale;
      bb.y += bb.vy * frameScale;
      bb.life -= frameScale;
      wrap(bb);

      if (bb.life <= 0) {
        bossBullets.splice(i, 1);
        continue;
      }

      const hitR = player.radius + bb.r;
      if (distSq(player.x, player.y, bb.x, bb.y) < hitR * hitR) {
        bossBullets.splice(i, 1);
        onPlayerHit();
      }
    }

    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      const pb = bullets[bi];
      let consumed = false;

      for (let i = bosses.length - 1; i >= 0; i--) {
        const b = bosses[i];
        if (distSq(pb.x, pb.y, b.x, b.y) > b.radius * b.radius) continue;

        bullets.splice(bi, 1);
        consumed = true;
        b.hp -= 1;

        spawnDebris(pb.x, pb.y, 0, 0);

        if (b.hp <= 0) {
          spawnDebris(b.x, b.y, b.vx, b.vy);
          onEnemyKilled({
            kind: "boss",
            wave: b.wave,
            tier: b.tier,
            x: b.x,
            y: b.y,
            radius: b.radius
          });
          bosses.splice(i, 1);
        }
        break;
      }

      if (consumed) continue;
    }
  };

  es.draw = function drawWithBoss(ctx) {
    origDraw(ctx);

    for (let i = 0; i < bosses.length; i++) {
      const b = bosses[i];
      const hpPct = clamp(b.hp / Math.max(1, b.hpMax), 0, 1);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.strokeStyle = "rgb(255,120,90)";
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, Math.max(12, b.radius * 0.42), 0, Math.PI * 2);
      ctx.stroke();

      const spikes = 12;
      for (let s = 0; s < spikes; s++) {
        const a = (Math.PI * 2 * s) / spikes;
        const r0 = b.radius - 4;
        const r1 = b.radius + 10;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();

      const w = 104;
      const h = 9;
      const x = b.x - w / 2;
      const y = b.y - b.radius - 20;

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = hpPct > 0.45 ? "rgb(90,255,90)" : "rgb(255,90,90)";
      ctx.fillRect(x, y, w * hpPct, h);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = "rgb(255,180,120)";
    for (let i = 0; i < bossBullets.length; i++) {
      const bb = bossBullets[i];
      ctx.beginPath();
      ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
})();
