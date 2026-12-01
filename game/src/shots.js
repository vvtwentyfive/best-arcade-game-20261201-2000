// The screenshot scenes behind ?shot=start|play|risk|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (swim to the nearest glow fish, veer away from mines and sharks), so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 28;
const RISK_LIMIT_SECONDS = 45;
const END_LIMIT_SECONDS = 300;
const AVOID_RADIUS = 185;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

/** Steering vector toward (tx, ty) from the sub, plus repulsion from nearby threats. */
function steerTo(state, tx, ty, avoid) {
  const sub = state.sub;
  let dx = tx - sub.x;
  let dy = ty - sub.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  dx /= d;
  dy /= d;
  if (avoid) {
    const threats = [];
    for (const m of state.mines) if (m.active) threats.push(m);
    for (const s of state.sharks) if (s.active) threats.push(s);
    for (const t of threats) {
      const txd = sub.x - t.x;
      const tyd = sub.y - t.y;
      const td = Math.sqrt(txd * txd + tyd * tyd) || 1;
      if (td < AVOID_RADIUS) {
        const push = (1 - td / AVOID_RADIUS) * 2.4;
        dx += (txd / td) * push;
        dy += (tyd / td) * push;
      }
    }
  }
  const mag = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: clamp(dx / mag, -1, 1), y: clamp(dy / mag, -1, 1) };
}

/** Careful pilot: chase the best-value fish, keep clear of threats. */
function carefulPilot(state) {
  let target = null;
  let bestValue = -Infinity;
  for (const f of state.fish) {
    if (!f.active) continue;
    const d = Math.abs(f.x - state.sub.x) + Math.abs(f.y - state.sub.y);
    const value = f.mult * 260 - d;
    if (value > bestValue) { bestValue = value; target = f; }
  }
  if (target === null) return steerTo(state, FIELD.width / 2, FIELD.height / 2, true);
  return steerTo(state, target.x, target.y, true);
}

/** Reckless pilot: chase fish with no avoidance; after 12 s, swim straight at trouble. */
function recklessPilot(state, seconds) {
  if (seconds > 12) {
    let threat = null;
    let bestD = Infinity;
    for (const m of state.mines) {
      if (!m.active) continue;
      const d = Math.abs(m.x - state.sub.x) + Math.abs(m.y - state.sub.y);
      if (d < bestD) { bestD = d; threat = m; }
    }
    for (const s of state.sharks) {
      if (!s.active) continue;
      const d = Math.abs(s.x - state.sub.x) + Math.abs(s.y - state.sub.y);
      if (d < bestD) { bestD = d; threat = s; }
    }
    if (threat !== null) return steerTo(state, threat.x, threat.y, false);
  }
  let target = null;
  let bestD = Infinity;
  for (const f of state.fish) {
    if (!f.active) continue;
    const d = Math.abs(f.x - state.sub.x) + Math.abs(f.y - state.sub.y);
    if (d < bestD) { bestD = d; target = f; }
  }
  if (target === null) return { x: 0, y: 0 };
  return steerTo(state, target.x, target.y, false);
}

/** True when a high-risk fish is close to the sub: the close-call frame. */
function riskFrame(state) {
  if (state.bestMult < 4) return false;
  for (const f of state.fish) {
    if (!f.active || f.mult < 4) continue;
    const dx = f.x - state.sub.x;
    const dy = f.y - state.sub.y;
    if (dx * dx + dy * dy < 300 * 300) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, risk or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const idle = { x: 0, y: 0 };
  if (name !== 'play' && name !== 'risk' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, idle, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (world.step(STEP, carefulPilot(world.state), null, false) & EVENT_OVER) break;
    }
    const over = world.state.hull === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'risk') {
    for (let i = 0; i < RISK_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, carefulPilot(world.state), null, false) & EVENT_OVER) break;
      if (i > 300 && riskFrame(world.state)) break;
    }
    const over = world.state.hull === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    if (world.step(STEP, recklessPilot(world.state, i * STEP), null, false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
