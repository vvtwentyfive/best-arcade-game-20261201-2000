// The rules of Neon Reef Rescue, with no drawing and no browser in it: the lantern sub, the
// drifting glow fish, the red mines, the patrolling sharks, risk scoring, waves and hull.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sound, announcements) without the world knowing about screens. Pools are allocated
// once in createWorld; step() allocates nothing but the occasional floater string.

import { FIELD, FISH, HULL, MINE, POOL, RISK, SHARK, SUB, WAVE } from './config.js';
import { range } from './random.js';

export const EVENT_RESCUE = 1;
export const EVENT_HIT_MINE = 2;
export const EVENT_HIT_SHARK = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;

export const DEATH_MINE = 'Mine hit';
export const DEATH_SHARK = 'Shark bite';

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

/** Risk multiplier 1..5 for a fish `distance` from its nearest threat: closer pays more. */
export function riskMultiplier(distance) {
  const t = clamp((RISK.farDistance - distance) / (RISK.farDistance - RISK.nearDistance), 0, 1);
  return 1 + Math.floor(t * (RISK.maxMultiplier - 1) + 0.0001);
}

export function createWorld(random) {
  const sub = { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, facing: 1, invulnerable: 0 };
  const fish = [];
  const mines = [];
  const sharks = [];
  const particles = [];
  const bubbles = [];
  const floaters = [];
  for (let i = 0; i < POOL.fish; i += 1) fish.push({ active: false, x: 0, y: 0, baseY: 0, dir: 1, phase: 0, mult: 1, hue: 0 });
  for (let i = 0; i < POOL.mines; i += 1) mines.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0 });
  for (let i = 0; i < POOL.sharks; i += 1) sharks.push({ active: false, x: 0, y: 0, laneY: 0, dir: 1, speed: 0, phase: 0 });
  for (let i = 0; i < POOL.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, hot: false });
  for (let i = 0; i < POOL.bubbles; i += 1) bubbles.push({ x: 0, y: 0, speed: 0, size: 2, wobble: 0 });
  for (let i = 0; i < 12; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', t: 0, hot: false });

  const state = {
    sub, fish, mines, sharks, particles, bubbles, floaters,
    score: 0, hull: HULL, wave: 1, rescued: 0, rescuedThisWave: 0,
    fishToClear: WAVE.fishToClear, elapsed: 0, fishTimer: 0,
    bannerText: '', bannerT: 0, flashText: '', flashT: 0,
    deathReason: '', lastRescueMult: 1, bestMult: 1,
    nearestThreat: null,
  };

  function seedBubbles() {
    for (const b of bubbles) {
      b.x = random() * FIELD.width;
      b.y = random() * FIELD.height;
      b.speed = range(random, 18, 52);
      b.size = range(random, 1.5, 4.5);
      b.wobble = random() * Math.PI * 2;
    }
  }

  function burst(x, y, count, hot) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      const angle = random() * Math.PI * 2;
      const speed = range(random, 40, hot ? 260 : 150);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 30;
      p.maxLife = range(random, 0.35, 0.8);
      p.life = p.maxLife;
      p.size = range(random, 2, hot ? 5 : 3.5);
      p.hot = hot;
      made += 1;
    }
  }

  function addFloater(x, y, text, hot) {
    for (const f of floaters) {
      if (f.active) continue;
      f.active = true; f.x = x; f.y = y; f.text = text; f.t = 0; f.hot = hot;
      return;
    }
  }

  function freeFish() {
    for (const f of fish) if (!f.active) return f;
    return null;
  }

  function aliveFish() {
    let n = 0;
    for (const f of fish) if (f.active) n += 1;
    return n;
  }

  function spawnFish() {
    const f = freeFish();
    if (f === null) return;
    f.active = true;
    f.dir = random() < 0.5 ? 1 : -1;
    f.x = f.dir > 0 ? -FISH.radius : FIELD.width + FISH.radius;
    f.baseY = range(random, 110, FIELD.floorY - 60);
    f.y = f.baseY;
    f.phase = random() * Math.PI * 2;
    f.mult = 1;
    f.hue = random();
  }

  function spawnMine(awayFromSub) {
    for (const m of mines) {
      if (m.active) continue;
      m.active = true;
      for (let tries = 0; tries < 12; tries += 1) {
        m.x = range(random, 70, FIELD.width - 70);
        m.y = range(random, 110, FIELD.floorY - 50);
        if (!awayFromSub || dist(m.x, m.y, sub.x, sub.y) > 240) break;
      }
      const angle = random() * Math.PI * 2;
      m.vx = Math.cos(angle) * MINE.driftSpeed;
      m.vy = Math.sin(angle) * MINE.driftSpeed * 0.6;
      m.phase = random() * Math.PI * 2;
      return;
    }
  }

  function spawnShark(speed) {
    for (const s of sharks) {
      if (s.active) continue;
      s.active = true;
      s.dir = random() < 0.5 ? 1 : -1;
      s.x = s.dir > 0 ? -SHARK.length : FIELD.width + SHARK.length;
      s.laneY = range(random, 150, FIELD.floorY - 110);
      s.y = s.laneY;
      s.speed = speed * range(random, 0.9, 1.1);
      s.phase = random() * Math.PI * 2;
      return;
    }
  }

  /** Set the reef up for `wave`: mines and sharks scale up, fish get denser. */
  function setupWave(wave) {
    for (const m of mines) m.active = false;
    for (const s of sharks) s.active = false;
    const mineCount = Math.min(MINE.maxCount, MINE.baseCount + (wave - 1) * MINE.perWave);
    for (let i = 0; i < mineCount; i += 1) spawnMine(true);
    if (wave >= SHARK.firstWave) {
      const sharkCount = Math.min(SHARK.maxCount, 1 + Math.floor((wave - 1) / SHARK.extraEveryWaves));
      const speed = Math.min(SHARK.maxSpeed, SHARK.baseSpeed + (wave - 1) * SHARK.speedPerWave);
      for (let i = 0; i < sharkCount; i += 1) spawnShark(speed);
    }
    state.fishToClear = WAVE.fishToClear + (wave - 1) * WAVE.fishPerWave;
  }

  function reset() {
    sub.x = FIELD.width / 2;
    sub.y = FIELD.height / 2 + 60;
    sub.vx = 0; sub.vy = 0; sub.facing = 1; sub.invulnerable = 0;
    for (const f of fish) f.active = false;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.score = 0;
    state.hull = HULL;
    state.wave = 1;
    state.rescued = 0;
    state.rescuedThisWave = 0;
    state.elapsed = 0;
    state.fishTimer = 0.4;
    state.bannerText = 'WAVE 1';
    state.bannerT = WAVE.bannerSeconds;
    state.flashText = '';
    state.flashT = 0;
    state.deathReason = '';
    state.lastRescueMult = 1;
    state.bestMult = 1;
    state.nearestThreat = null;
    seedBubbles();
    setupWave(1);
    for (let i = 0; i < 3; i += 1) {
      spawnFish();
      const f = fish[i];
      if (f && f.active) f.x = FIELD.width * (0.2 + 0.3 * i);
    }
  }

  function nearestThreatDistance(x, y) {
    let best = Infinity;
    for (const m of mines) {
      if (!m.active) continue;
      const d = dist(x, y, m.x, m.y);
      if (d < best) best = d;
    }
    for (const s of sharks) {
      if (!s.active) continue;
      const d = dist(x, y, s.x, s.y);
      if (d < best) best = d;
    }
    return best;
  }

  function takeHit(reason, eventFlag, events) {
    state.hull -= 1;
    state.flashText = reason + '!';
    state.flashT = 1.1;
    sub.invulnerable = SUB.invulnerable;
    burst(sub.x, sub.y, 22, true);
    events |= eventFlag;
    if (state.hull <= 0) {
      state.hull = 0;
      state.deathReason = reason;
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `steer` is {x, y} in [-1, 1] from the keyboard; `pointer` is a field
   * position to swim toward when the keyboard is idle (or null). With `harmless` set (the
   * title screen's backdrop) the reef drifts but nothing touches the sub and nothing scores.
   */
  function step(dt, steer, pointer, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerT > 0) state.bannerT = Math.max(0, state.bannerT - dt);
    if (state.flashT > 0) state.flashT = Math.max(0, state.flashT - dt);
    if (sub.invulnerable > 0) sub.invulnerable = Math.max(0, sub.invulnerable - dt);

    // --- the sub: same-frame steering, keyboard first, pointer second ---
    let mx = steer.x;
    let my = steer.y;
    if (mx === 0 && my === 0 && pointer !== null) {
      const dx = pointer.x - sub.x;
      const dy = pointer.y - sub.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 6) {
        const pull = Math.min(1, d / 90);
        mx = (dx / d) * pull;
        my = (dy / d) * pull;
      }
    }
    const mag = Math.sqrt(mx * mx + my * my);
    if (mag > 1) { mx /= mag; my /= mag; }
    sub.vx = mx * SUB.speed;
    sub.vy = my * SUB.speed;
    sub.x = clamp(sub.x + sub.vx * dt, SUB.radius, FIELD.width - SUB.radius);
    sub.y = clamp(sub.y + sub.vy * dt, 84 + SUB.radius, FIELD.floorY - SUB.radius);
    if (mx > 0.05) sub.facing = 1;
    else if (mx < -0.05) sub.facing = -1;

    // --- fish spawning: denser every wave ---
    state.fishTimer -= dt;
    const maxAlive = Math.min(POOL.fish, FISH.maxAlive + (state.wave - 1));
    if (state.fishTimer <= 0) {
      if (aliveFish() < maxAlive) spawnFish();
      state.fishTimer = FISH.interval + random() * FISH.intervalJitter;
    }

    // --- mines drift and bounce softly inside the reef ---
    for (const m of mines) {
      if (!m.active) continue;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 50 || m.x > FIELD.width - 50) m.vx = -m.vx;
      if (m.y < 100 || m.y > FIELD.floorY - 40) m.vy = -m.vy;
      m.x = clamp(m.x, 40, FIELD.width - 40);
      m.y = clamp(m.y, 92, FIELD.floorY - 32);
    }

    // --- sharks patrol their sine lanes and wrap around ---
    for (const s of sharks) {
      if (!s.active) continue;
      s.phase += dt * SHARK.laneRate;
      s.x += s.dir * s.speed * dt;
      s.y = s.laneY + Math.sin(s.phase) * SHARK.laneAmplitude;
      if (s.dir > 0 && s.x > FIELD.width + SHARK.length) s.x = -SHARK.length;
      if (s.dir < 0 && s.x < -SHARK.length) s.x = FIELD.width + SHARK.length;
    }

    // --- fish drift, bob, price their risk, get rescued ---
    state.bestMult = 1;
    for (const f of fish) {
      if (!f.active) continue;
      f.x += f.dir * FISH.driftSpeed * dt;
      f.y = f.baseY + Math.sin(state.elapsed * FISH.bobRate + f.phase) * FISH.bobAmplitude;
      if (f.x < -60 || f.x > FIELD.width + 60) { f.active = false; continue; }
      f.mult = riskMultiplier(nearestThreatDistance(f.x, f.y));
      if (f.mult > state.bestMult) state.bestMult = f.mult;
      if (harmless) continue;
      if (dist(f.x, f.y, sub.x, sub.y) < SUB.scoopRadius) {
        f.active = false;
        const points = FISH.basePoints * f.mult;
        state.score += points;
        state.rescued += 1;
        state.rescuedThisWave += 1;
        state.lastRescueMult = f.mult;
        addFloater(f.x, f.y - 18, `+${points} x${f.mult}`, f.mult >= 4);
        burst(f.x, f.y, 10, f.mult >= 4);
        events |= EVENT_RESCUE;
      }
    }

    // --- the nearest threat to the sub, for the renderer's pulsing ring ---
    let nearest = null;
    let nearestD = Infinity;
    for (const m of mines) {
      if (!m.active) continue;
      const d = dist(sub.x, sub.y, m.x, m.y);
      if (d < nearestD) { nearestD = d; nearest = { kind: 'mine', x: m.x, y: m.y, r: MINE.radius }; }
    }
    for (const s of sharks) {
      if (!s.active) continue;
      const d = dist(sub.x, sub.y, s.x, s.y);
      if (d < nearestD) { nearestD = d; nearest = { kind: 'shark', x: s.x, y: s.y, r: SHARK.length / 2 }; }
    }
    state.nearestThreat = nearest;

    // --- collisions ---
    if (!harmless && sub.invulnerable === 0) {
      for (const m of mines) {
        if (!m.active) continue;
        if (dist(sub.x, sub.y, m.x, m.y) < SUB.radius + MINE.radius * 0.82) {
          m.active = false;
          events = takeHit(DEATH_MINE, EVENT_HIT_MINE, events);
          break;
        }
      }
      if (!(events & EVENT_OVER)) {
        for (const s of sharks) {
          if (!s.active) continue;
          const dx = Math.abs(sub.x - s.x);
          const dy = Math.abs(sub.y - s.y);
          if (dx < SHARK.length / 2 + SUB.radius * 0.4 && dy < SHARK.height / 2 + SUB.radius * 0.55) {
            events = takeHit(DEATH_SHARK, EVENT_HIT_SHARK, events);
            break;
          }
        }
      }
    }

    // --- wave cleared? ---
    if (!harmless && state.rescuedThisWave >= state.fishToClear && !(events & EVENT_OVER)) {
      state.wave += 1;
      state.rescuedThisWave = 0;
      state.bannerText = `WAVE ${state.wave}`;
      state.bannerT = WAVE.bannerSeconds;
      setupWave(state.wave);
      events |= EVENT_WAVE;
    }

    // --- particles, bubbles, floaters ---
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= 26 * dt;
    }
    for (const b of bubbles) {
      b.y -= b.speed * dt;
      b.wobble += dt * 2;
      b.x += Math.sin(b.wobble) * 8 * dt;
      if (b.y < 80) { b.y = FIELD.floorY - 6; b.x = random() * FIELD.width; }
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.t += dt;
      f.y -= 34 * dt;
      if (f.t > 0.9) f.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
