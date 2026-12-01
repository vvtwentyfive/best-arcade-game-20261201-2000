// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 reef is
// scaled to fit the window and centred, the margin filled with the deep-sea backdrop. Every
// sprite is a bold vector shape drawn in code (lantern sub, glow fish, spiked mine, shark),
// in a high-contrast neon palette over deep water. The HUD keeps the score at the top, the
// hull counted in the top-right corner and the wave number top-centre, with the live risk
// multiplier beside the score; the game-over panel shows the final score.

import { FIELD, FISH, FONT, HULL, MINE, PALETTE, SHARK, SUB } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_H = 66;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Canvas pixels -> field coordinates (for pointer steering). */
  function toField(px, py) {
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackdrop(state) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.deepTop);
    grad.addColorStop(1, PALETTE.deepBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Light rays slanting down from the surface.
    context.save();
    context.globalAlpha = 0.07;
    context.fillStyle = '#b8f3ff';
    for (let i = 0; i < 5; i += 1) {
      const x = 120 + i * 260 + Math.sin(state.elapsed * 0.2 + i) * 18;
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + 90, 0);
      context.lineTo(x + 210, FIELD.floorY);
      context.lineTo(x + 60, FIELD.floorY);
      context.closePath();
      context.fill();
    }
    context.restore();
    // Bubbles.
    context.fillStyle = 'rgba(184,243,255,0.5)';
    for (const b of state.bubbles) {
      context.beginPath();
      context.arc(b.x, b.y, b.size, 0, Math.PI * 2);
      context.fill();
    }
    // Reef floor with coral silhouettes.
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
    context.fillStyle = PALETTE.coral;
    for (let i = 0; i < 14; i += 1) {
      const x = 30 + i * 92;
      const h = 22 + ((i * 37) % 26);
      context.beginPath();
      context.moveTo(x, FIELD.floorY + 6);
      context.lineTo(x + 12, FIELD.floorY - h);
      context.lineTo(x + 24, FIELD.floorY + 6);
      context.closePath();
      context.fill();
      context.beginPath();
      context.arc(x + 30, FIELD.floorY - 4, 7, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.panelEdge;
    context.globalAlpha = 0.5;
    context.fillRect(0, FIELD.floorY, FIELD.width, 3);
    context.globalAlpha = 1;
  }

  function drawMine(m, elapsed) {
    const blink = Math.floor(elapsed * 2 + m.phase) % 2 === 0;
    context.save();
    context.translate(m.x, m.y);
    context.strokeStyle = PALETTE.mine;
    context.lineWidth = 5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + m.phase * 0.2;
      context.beginPath();
      context.moveTo(Math.cos(a) * MINE.radius * 0.55, Math.sin(a) * MINE.radius * 0.55);
      context.lineTo(Math.cos(a) * MINE.radius, Math.sin(a) * MINE.radius);
      context.stroke();
    }
    context.fillStyle = PALETTE.mine;
    context.beginPath();
    context.arc(0, 0, MINE.radius * 0.62, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = blink ? '#ffffff' : PALETTE.mineCore;
    context.beginPath();
    context.arc(0, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawFish(f, elapsed) {
    const hot = f.mult >= 4;
    const color = hot ? PALETTE.fishHot : PALETTE.fish;
    const wag = Math.sin(elapsed * 6 + f.phase) * 0.35;
    context.save();
    context.translate(f.x, f.y);
    context.scale(f.dir, 1);
    context.shadowColor = color;
    context.shadowBlur = 16;
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(0, 0, FISH.radius, FISH.radius * 0.62, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(-FISH.radius + 2, 0);
    context.lineTo(-FISH.radius - 10, -8 + wag * 8);
    context.lineTo(-FISH.radius - 10, 8 + wag * 8);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = '#02141f';
    context.beginPath();
    context.arc(6, -3, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Live risk multiplier riding above the fish.
    text(`x${f.mult}`, f.x, f.y - FISH.radius - 8, 17, hot ? PALETTE.fishHot : PALETTE.muted, 'center', true);
  }

  function drawShark(s, elapsed) {
    const wag = Math.sin(elapsed * 5 + s.phase) * 6;
    context.save();
    context.translate(s.x, s.y);
    context.scale(s.dir, 1);
    context.fillStyle = PALETTE.shark;
    context.beginPath();
    context.ellipse(0, 0, SHARK.length / 2, SHARK.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sharkBelly;
    context.beginPath();
    context.ellipse(4, 7, SHARK.length / 2.4, SHARK.height / 3, 0, 0, Math.PI * 2);
    context.fill();
    // Tail.
    context.fillStyle = PALETTE.sharkFin;
    context.beginPath();
    context.moveTo(-SHARK.length / 2 + 6, 0);
    context.lineTo(-SHARK.length / 2 - 20, -16 + wag);
    context.lineTo(-SHARK.length / 2 - 20, 16 + wag);
    context.closePath();
    context.fill();
    // Dorsal fin.
    context.beginPath();
    context.moveTo(-6, -SHARK.height / 2 + 4);
    context.lineTo(8, -SHARK.height / 2 - 16);
    context.lineTo(22, -SHARK.height / 2 + 4);
    context.closePath();
    context.fill();
    // Eye and teeth.
    context.fillStyle = '#02141f';
    context.beginPath();
    context.arc(SHARK.length / 2 - 18, -6, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i += 1) {
      const tx = SHARK.length / 2 - 26 + i * 7;
      context.beginPath();
      context.moveTo(tx, 6);
      context.lineTo(tx + 3, 13);
      context.lineTo(tx + 6, 6);
      context.closePath();
      context.fill();
    }
    context.restore();
  }

  function drawSub(sub, elapsed) {
    // Blink while invulnerable after a hit.
    if (sub.invulnerable > 0 && Math.floor(sub.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(sub.x, sub.y);
    // Lantern beam cone in the facing direction.
    const beam = context.createRadialGradient(0, 0, 6, sub.facing * 130, 10, 190);
    beam.addColorStop(0, 'rgba(255,243,176,0.34)');
    beam.addColorStop(1, 'rgba(255,243,176,0)');
    context.fillStyle = beam;
    context.beginPath();
    context.moveTo(sub.facing * 10, 0);
    context.lineTo(sub.facing * 190, -64);
    context.lineTo(sub.facing * 190, 74);
    context.closePath();
    context.fill();
    // Rescue scoop ring.
    context.strokeStyle = 'rgba(125,255,106,0.55)';
    context.lineWidth = 2;
    context.setLineDash([7, 7]);
    context.beginPath();
    context.arc(0, 0, SUB.scoopRadius, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    // Hull.
    context.scale(sub.facing, 1);
    context.fillStyle = PALETTE.subHull;
    context.beginPath();
    context.ellipse(0, 0, SUB.radius + 8, SUB.radius * 0.72, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.subTrim;
    context.fillRect(-SUB.radius - 8, -4, 10, 8);
    // Propeller.
    const spin = Math.sin(elapsed * 30) * 8;
    context.fillStyle = PALETTE.subTrim;
    context.fillRect(-SUB.radius - 13, -3 + spin * 0.3, 4, 6);
    context.fillRect(-SUB.radius - 13, -11 + spin, 4, 6);
    context.fillRect(-SUB.radius - 13, 5 - spin, 4, 6);
    // Dome and lantern.
    context.fillStyle = PALETTE.subDome;
    context.beginPath();
    context.arc(6, -SUB.radius * 0.42, 11, Math.PI, 0);
    context.fill();
    context.fillStyle = PALETTE.lantern;
    context.shadowColor = PALETTE.lantern;
    context.shadowBlur = 18;
    context.beginPath();
    context.arc(SUB.radius + 4, 0, 6, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const a = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = a;
      context.fillStyle = p.hot ? PALETTE.mine : PALETTE.fish;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const f of state.floaters) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, 1 - f.t / 0.9);
      text(f.text, f.x, f.y, 22, f.hot ? PALETTE.fishHot : PALETTE.good, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawNearestRing(state) {
    const t = state.nearestThreat;
    if (t === null) return;
    const pulse = 1 + Math.sin(state.elapsed * 6) * 0.14;
    context.strokeStyle = PALETTE.warn;
    context.lineWidth = 3;
    context.globalAlpha = 0.85;
    context.beginPath();
    context.arc(t.x, t.y, (t.r + 14) * pulse, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawHud(state, muted) {
    context.fillStyle = 'rgba(2,20,31,0.82)';
    context.fillRect(0, 0, FIELD.width, HUD_H);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD_H, FIELD.width, 3);
    context.textBaseline = 'middle';
    // Score at the top, left.
    text(scoreLabel(state.score), 24, HUD_H / 2, 30, PALETTE.text, 'left', true);
    // Wave number top-centre, with rescue progress under it.
    text(waveLabel(state.wave), FIELD.width / 2, 24, 28, PALETTE.text, 'center', true);
    text(`Rescued ${state.rescuedThisWave}/${state.fishToClear}`, FIELD.width / 2, 50, 16, PALETTE.muted, 'center', false);
    // Hull counted in the top-right corner: label plus one sub icon per hull point.
    const iconW = 30;
    const gap = 8;
    const totalW = HULL * iconW + (HULL - 1) * gap;
    const firstX = FIELD.width - 24 - totalW;
    text('HULL', firstX - 12, HUD_H / 2, 22, PALETTE.text, 'right', true);
    for (let i = 0; i < HULL; i += 1) {
      const cx = firstX + i * (iconW + gap) + iconW / 2;
      const alive = i < state.hull;
      context.fillStyle = alive ? PALETTE.subHull : 'rgba(143,216,232,0.25)';
      context.beginPath();
      context.ellipse(cx, HUD_H / 2, 13, 8, 0, 0, Math.PI * 2);
      context.fill();
      if (alive) {
        context.fillStyle = PALETTE.subDome;
        context.beginPath();
        context.arc(cx + 2, HUD_H / 2 - 5, 5, Math.PI, 0);
        context.fill();
      }
    }
    // Live risk multiplier chip under the score.
    const hot = state.bestMult >= 4;
    context.fillStyle = hot ? 'rgba(255,79,216,0.22)' : 'rgba(55,244,228,0.16)';
    context.fillRect(24, HUD_H + 10, 196, 34);
    context.strokeStyle = hot ? PALETTE.fishHot : PALETTE.fish;
    context.lineWidth = 2;
    context.strokeRect(24, HUD_H + 10, 196, 34);
    text(`BEST RISK x${state.bestMult}`, 122, HUD_H + 27, 19, hot ? PALETTE.fishHot : PALETTE.fish, 'center', true);
    if (muted) text('MUTED (M)', FIELD.width - 24, HUD_H + 27, 17, PALETTE.muted, 'right', true);
    context.textBaseline = 'alphabetic';
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const width = 640;
    const lineH = 36;
    const height = 120 + lines.length * lineH + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4,38,58,0.94)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 72, 46, titleColor || PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 120 + i * lineH, 22, PALETTE.muted, 'center', false);
    }
    text(prompt, FIELD.width / 2, y + height - 30, 24, PALETTE.subHull, 'center', true);
  }

  /** Paint one frame: the reef, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawBackdrop(state);
    for (const m of state.mines) if (m.active) drawMine(m, state.elapsed);
    for (const f of state.fish) if (f.active) drawFish(f, state.elapsed);
    for (const s of state.sharks) if (s.active) drawShark(s, state.elapsed);
    drawSub(state.sub, state.elapsed);
    drawParticles(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawNearestRing(state);

    if (screen === SCREEN_TITLE) {
      drawPanel('NEON REEF RESCUE', [
        'Pilot the lantern sub. Scoop glow fish',
        'into the green net ring. Fish near mines',
        'and sharks pay up to x5. Dodge the red mines!',
        'Move: WASD / arrows / mouse. Pause: P.',
        'Mute: M. Restart: R.',
        bestLabel(best),
      ], 'Press Space or click to start');
      return;
    }

    drawHud(state, muted);

    if (state.bannerT > 0 && screen === SCREEN_PLAY) {
      context.globalAlpha = Math.min(1, state.bannerT);
      text(state.bannerText, FIELD.width / 2, 190, 54, PALETTE.subHull, 'center', true);
      context.globalAlpha = 1;
    }
    if (state.flashT > 0 && screen === SCREEN_PLAY) {
      context.globalAlpha = Math.min(1, state.flashT);
      text(state.flashText, FIELD.width / 2, 260, 44, PALETTE.warn, 'center', true);
      context.globalAlpha = 1;
    }

    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The reef will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel('GAME OVER', [
        state.deathReason ? `Last hit: ${state.deathReason}` : '',
        finalLabel(state.score),
        `Fish rescued: ${state.rescued}   Waves cleared: ${state.wave - 1}`,
        bestLabel(best),
      ], 'Press R or click to restart', PALETTE.warn);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
