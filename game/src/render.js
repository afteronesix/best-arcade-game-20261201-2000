// NEON DRIFT: STARFALL SALVAGE — all canvas drawing.
// Layered neon space: nebula glow, three parallax star layers, drifting
// asteroid silhouettes, vector ships with glow, particles, floating score
// popups, and a big arcade HUD (score top-center, lives + credits in the
// top-left corner, wave top-right). Title, pause and game-over screens here.

import { VIEW_W, VIEW_H, COMBO_WINDOW, DASH_COOLDOWN } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const FONT = '"Segoe UI", "Trebuchet MS", Verdana, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let ox = 0;
  let oy = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    ox = (canvas.width - VIEW_W * scale) / 2;
    oy = (canvas.height - VIEW_H * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function toView(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = (clientX - rect.left) * (canvas.width / rect.width);
    const py = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (px - ox) / scale, y: (py - oy) / scale };
  }

  function glow(color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }
  function noGlow() {
    ctx.shadowBlur = 0;
  }

  function drawBackdrop(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#05060f');
    grad.addColorStop(0.55, '#0a0d24');
    grad.addColorStop(1, '#120826');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Nebula blobs: soft radial glows drifting very slowly.
    for (const n of state.nebulas) {
      const nx = n.x + Math.sin(state.time * 0.05 + n.phase) * n.drift * 4;
      const ny = n.y + Math.cos(state.time * 0.04 + n.phase) * n.drift * 3;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      g.addColorStop(0, `hsla(${n.hue}, 90%, 55%, 0.20)`);
      g.addColorStop(0.6, `hsla(${n.hue}, 90%, 45%, 0.08)`);
      g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, n.r, 0, TAU);
      ctx.fill();
    }
    // Stars in three parallax layers.
    for (const s of state.stars) {
      const tw = 0.55 + 0.45 * Math.sin(state.time * 2 + s.tw);
      ctx.globalAlpha = (0.35 + s.layer * 0.3) * tw;
      ctx.fillStyle = s.layer === 2 ? '#cfe8ff' : '#8fa8d8';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Background asteroids (dark silhouettes with a neon rim).
    for (const a of state.asteroids) {
      if (a.fg) continue;
      drawAsteroid(a, '#141a30', 'rgba(90,120,200,0.35)');
    }
  }

  function drawAsteroid(a, fill, rim) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    const n = a.pts.length;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU;
      const r = a.r * a.pts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(x, y, angle, color, size, flash) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    glow(color, 16);
    ctx.fillStyle = flash ? '#ffffff' : color;
    ctx.beginPath();
    ctx.moveTo(size * 1.25, 0);
    ctx.lineTo(-size * 0.85, size * 0.75);
    ctx.lineTo(-size * 0.45, 0);
    ctx.lineTo(-size * 0.85, -size * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0a0d24';
    ctx.beginPath();
    ctx.arc(size * 0.25, 0, size * 0.32, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#bff1ff';
    ctx.beginPath();
    ctx.arc(size * 0.3, 0, size * 0.18, 0, TAU);
    ctx.fill();
    noGlow();
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    if (!p.alive) return;
    if (p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    drawShip(p.x, p.y, p.angle, '#4dd8ff', 17, false);
    if (p.muzzle > 0) {
      ctx.save();
      ctx.translate(p.x + Math.cos(p.angle) * 26, p.y + Math.sin(p.angle) * 26);
      glow('#ffe95e', 18);
      ctx.fillStyle = '#fff6b0';
      ctx.beginPath();
      ctx.arc(0, 0, 5 + p.muzzle * 4, 0, TAU);
      ctx.fill();
      noGlow();
      ctx.restore();
    }
    if (p.shield) {
      ctx.save();
      glow('#4dd8ff', 14);
      ctx.strokeStyle = 'rgba(77,216,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 27 + Math.sin(state.time * 5) * 2, 0, TAU);
      ctx.stroke();
      noGlow();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawEnemy(e, state) {
    const flash = e.hitFlash > 0;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === 'chaser') {
      ctx.rotate(e.angle);
      glow('#ff4d6d', 14);
      ctx.fillStyle = flash ? '#fff' : '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-12, 12);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b0510';
      ctx.beginPath();
      ctx.arc(4, 0, 4.5, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'mini') {
      ctx.rotate(state.time * 6 + e.wobble);
      glow('#ff7ae0', 10);
      ctx.fillStyle = flash ? '#fff' : '#ff7ae0';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = '#2b0a24';
      ctx.fillRect(-3, -3, 6, 6);
    } else if (e.kind === 'splitter') {
      ctx.rotate(e.angle);
      glow('#c44dff', 16);
      ctx.fillStyle = flash ? '#fff' : '#c44dff';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const r = i % 2 ? 15 : 24;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1d0530';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e9b8ff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'shooter') {
      ctx.rotate(e.angle);
      glow('#ffb84d', 14);
      ctx.fillStyle = flash ? '#fff' : '#ffb84d';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(2, 9);
      ctx.lineTo(-14, 16);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-14, -16);
      ctx.lineTo(2, -9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe2b0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();
      ctx.fillStyle = '#2b1703';
      ctx.beginPath();
      ctx.arc(-2, 0, 5, 0, TAU);
      ctx.fill();
    } else if (e.kind === 'boss') {
      drawBoss(e, state, flash);
    }
    noGlow();
    ctx.restore();
    if (e.kind !== 'boss' && e.maxHp > 2 && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(e.x - 18, e.y - e.radius - 12, 36, 4);
      ctx.fillStyle = '#7dff6a';
      ctx.fillRect(e.x - 18, e.y - e.radius - 12, 36 * (e.hp / e.maxHp), 4);
    }
  }

  function drawBoss(e, state, flash) {
    ctx.rotate(Math.sin(state.time * 0.7) * 0.08);
    glow('#ff3355', 26);
    ctx.fillStyle = flash ? '#ffffff' : '#8f1230';
    ctx.beginPath();
    ctx.moveTo(66, 0);
    ctx.lineTo(30, 34);
    ctx.lineTo(-20, 52);
    ctx.lineTo(-58, 26);
    ctx.lineTo(-66, 0);
    ctx.lineTo(-58, -26);
    ctx.lineTo(-20, -52);
    ctx.lineTo(30, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ff3355';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#ff3355';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffd7de';
    ctx.beginPath();
    ctx.arc(0, 0, 11 + Math.sin(state.time * 6) * 2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffb84d';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-6, s * 38, 8, 0, TAU);
      ctx.fill();
    }
    noGlow();
  }

  function drawEntities(state) {
    // Salvage cores: spinning gold diamonds.
    for (const c of state.cores) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.spin);
      if (c.life < 2 && Math.floor(state.time * 8) % 2 === 0) ctx.globalAlpha = 0.3;
      glow('#ffe95e', 16);
      ctx.fillStyle = '#ffe95e';
      const s = c.value >= 3 ? 11 : 8;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.7, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, TAU);
      ctx.fill();
      noGlow();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Powerups: labeled neon capsules.
    const puStyle = {
      rapid: ['#ffb84d', 'R'],
      shield: ['#4dd8ff', 'S'],
      bomb: ['#ffffff', 'B'],
      life: ['#7dff6a', '+1'],
    };
    for (const pu of state.powerups) {
      const [color, label] = puStyle[pu.kind];
      ctx.save();
      ctx.translate(pu.x, pu.y + Math.sin(pu.spin) * 3);
      glow(color, 18);
      ctx.fillStyle = 'rgba(5,6,15,0.85)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = `900 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 1);
      noGlow();
      ctx.restore();
    }
    // Player bullets: bright tracers.
    glow('#ffe95e', 10);
    ctx.strokeStyle = '#fff3a0';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const b of state.bullets) {
      ctx.moveTo(b.x - b.vx * 0.014, b.y - b.vy * 0.014);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    noGlow();
    // Enemy bullets: magenta orbs.
    glow('#ff4dd2', 12);
    ctx.fillStyle = '#ff7ae0';
    for (const b of state.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe3f7';
    for (const b of state.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, TAU);
      ctx.fill();
    }
    noGlow();
    for (const e of state.enemies) drawEnemy(e, state);
    drawPlayer(state);
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Foreground asteroid silhouettes drift over the action.
    for (const a of state.asteroids) {
      if (!a.fg) continue;
      drawAsteroid(a, 'rgba(8,10,22,0.92)', 'rgba(140,170,255,0.5)');
    }
    // Floating score popups.
    ctx.textAlign = 'center';
    for (const po of state.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, po.life / (po.maxLife * 0.5)));
      ctx.font = po.big ? `900 26px ${FONT}` : `800 18px ${FONT}`;
      glow(po.color, 10);
      ctx.fillStyle = po.color;
      ctx.fillText(po.text, po.x, po.y);
      noGlow();
    }
    ctx.globalAlpha = 1;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(4,6,18,0.72)';
    ctx.strokeStyle = 'rgba(77,216,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
  }

  function drawHud(state, best, muted) {
    // SCORE — big, top-center.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    glow('#ffe95e', 12);
    ctx.fillStyle = '#ffe95e';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('S C O R E', VIEW_W / 2, 12);
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW_W / 2, 30);
    noGlow();
    ctx.fillStyle = 'rgba(207,232,255,0.75)';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, VIEW_W / 2, 78);
    if (state.multiplier > 1) {
      glow('#ff7ae0', 12);
      ctx.fillStyle = '#ff7ae0';
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText(`COMBO x${state.multiplier}`, VIEW_W / 2, 98);
      noGlow();
      ctx.fillStyle = 'rgba(255,122,224,0.35)';
      ctx.fillRect(VIEW_W / 2 - 60, 128, 120, 5);
      ctx.fillStyle = '#ff7ae0';
      ctx.fillRect(VIEW_W / 2 - 60, 128, 120 * Math.max(0, state.comboTimer / COMBO_WINDOW), 5);
    }
    // LIVES + CREDITS — top-left corner.
    panel(14, 12, 216, 104);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText('LIVES', 28, 22);
    for (let i = 0; i < Math.min(6, state.lives); i++) {
      drawShip(44 + i * 30, 56, -Math.PI / 2, '#4dd8ff', 11, false);
    }
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText(`x ${state.lives}`, 28 + Math.min(6, state.lives) * 30 + 8, 46);
    glow('#ffe95e', 8);
    ctx.fillStyle = '#ffe95e';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`◆ CREDITS ${state.credits}`, 28, 82);
    noGlow();
    // WAVE + bombs + dash — top-right corner.
    panel(VIEW_W - 230, 12, 216, 104);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText('WAVE', VIEW_W - 28, 22);
    glow('#4dd8ff', 10);
    ctx.fillStyle = '#4dd8ff';
    ctx.font = `900 38px ${FONT}`;
    ctx.fillText(String(Math.max(1, state.wave)), VIEW_W - 28, 36);
    noGlow();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `800 15px ${FONT}`;
    const p = state.player;
    ctx.fillText(`BOMBS ${p ? p.bombs : 0}  [B]`, VIEW_W - 28, 82);
    // Dash cooldown bar under the wave panel.
    if (p) {
      const ready = p.dashCd <= 0;
      ctx.fillStyle = 'rgba(207,232,255,0.25)';
      ctx.fillRect(VIEW_W - 230, 122, 216, 7);
      ctx.fillStyle = ready ? '#7dff6a' : '#4dd8ff';
      ctx.fillRect(VIEW_W - 230, 122, 216 * (ready ? 1 : 1 - p.dashCd / DASH_COOLDOWN), 7);
      ctx.fillStyle = 'rgba(207,232,255,0.8)';
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText(ready ? 'DASH READY [SHIFT]' : 'DASH CHARGING', VIEW_W - 28, 133);
    }
    if (p && p.rapidTimer > 0) {
      ctx.textAlign = 'left';
      glow('#ffb84d', 8);
      ctx.fillStyle = '#ffb84d';
      ctx.font = `900 16px ${FONT}`;
      ctx.fillText(`RAPID FIRE ${p.rapidTimer.toFixed(0)}s`, 16, 124);
      noGlow();
    }
    if (muted) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(207,232,255,0.6)';
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText('MUTED [M]', 16, VIEW_H - 26);
    }
    // Boss health bar.
    if (state.boss) {
      const w = 560;
      const x = (VIEW_W - w) / 2;
      const y = VIEW_H - 46;
      ctx.textAlign = 'center';
      glow('#ff3355', 10);
      ctx.fillStyle = '#ff8fa5';
      ctx.font = `900 16px ${FONT}`;
      ctx.fillText('⚠ DREADNOUGHT ⚠', VIEW_W / 2, y - 24);
      noGlow();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, y, w, 14);
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(x, y, w * Math.max(0, state.boss.hp / state.boss.maxHp), 14);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.strokeRect(x, y, w, 14);
    }
    // Wave banner.
    if (state.bannerTimer > 0) {
      const a = Math.min(1, state.bannerTimer / 0.4);
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      glow('#4dd8ff', 22);
      ctx.fillStyle = '#eaf7ff';
      ctx.font = `900 54px ${FONT}`;
      ctx.fillText(state.banner, VIEW_W / 2, VIEW_H / 2 - 90);
      noGlow();
      ctx.globalAlpha = 1;
    }
  }

  function drawTitle(state, best) {
    ctx.textAlign = 'center';
    glow('#4dd8ff', 26);
    ctx.fillStyle = '#eaf7ff';
    ctx.font = `900 88px ${FONT}`;
    ctx.fillText('NEON DRIFT', VIEW_W / 2, 120);
    glow('#ff7ae0', 20);
    ctx.fillStyle = '#ff7ae0';
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText('S T A R F A L L   S A L V A G E', VIEW_W / 2, 216);
    noGlow();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('Blast rogue mining bots. Grab the salvage cores. Survive the belt.', VIEW_W / 2, 278);
    panel(VIEW_W / 2 - 300, 316, 600, 196);
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = '#eaf7ff';
    const lines = [
      'WASD / ARROWS — fly        MOUSE — aim',
      'CLICK / SPACE — shoot      SHIFT — dash',
      'B — nova bomb      P — pause      M — mute',
      'Chain kills for combo x5 · Boss every 5th wave',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 344 + i * 36));
    const blink = Math.floor(state.time * 1.6) % 2 === 0;
    if (blink) {
      glow('#ffe95e', 16);
      ctx.fillStyle = '#ffe95e';
      ctx.font = `900 30px ${FONT}`;
      ctx.fillText('PRESS ENTER OR CLICK TO START', VIEW_W / 2, 552);
      noGlow();
    }
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(`HIGH SCORE  ${best}`, VIEW_W / 2, 612);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = 'rgba(207,232,255,0.65)';
    ctx.fillText('3 lives · shield, rapid-fire and extra-life drops · how deep can you drift?', VIEW_W / 2, 652);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3,4,12,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    glow('#4dd8ff', 18);
    ctx.fillStyle = '#eaf7ff';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', VIEW_W / 2, 320);
    noGlow();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `700 21px ${FONT}`;
    ctx.fillText('P / ESC — resume      R — restart run      M — mute', VIEW_W / 2, 404);
  }

  function drawGameOver(state, best) {
    ctx.fillStyle = 'rgba(3,4,12,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    glow('#ff3355', 24);
    ctx.fillStyle = '#ff5c7a';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('GAME OVER', VIEW_W / 2, 130);
    noGlow();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 236);
    glow('#ffe95e', 20);
    ctx.fillStyle = '#ffe95e';
    ctx.font = `900 92px ${FONT}`;
    ctx.fillText(String(state.score), VIEW_W / 2, 258);
    noGlow();
    panel(VIEW_W / 2 - 280, 386, 560, 168);
    ctx.font = `800 24px ${FONT}`;
    ctx.fillStyle = '#eaf7ff';
    ctx.fillText(`WAVE REACHED   ${state.wave}`, VIEW_W / 2, 412);
    ctx.fillText(`BOTS SCRAPPED   ${state.kills}`, VIEW_W / 2, 452);
    ctx.fillText(`CREDITS SALVAGED   ${state.credits}`, VIEW_W / 2, 492);
    ctx.fillStyle = '#7dff6a';
    ctx.fillText(state.score >= best && state.score > 0 ? `★ NEW HIGH SCORE ★` : `HIGH SCORE   ${best}`, VIEW_W / 2, 532);
    const blink = Math.floor(state.time * 1.6) % 2 === 0;
    if (blink) {
      glow('#4dd8ff', 14);
      ctx.fillStyle = '#eaf7ff';
      ctx.font = `900 28px ${FONT}`;
      ctx.fillText('PRESS ENTER TO RETRY', VIEW_W / 2, 600);
      noGlow();
    }
  }

  function draw(state, screen, best, muted) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.clip();
    if (state.shake > 0) {
      const s = state.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawBackdrop(state);
    drawEntities(state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.65, state.flash)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else {
      drawHud(state, best, muted);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawGameOver(state, best);
    }
    ctx.restore();
  }

  return { draw, toView };
}
