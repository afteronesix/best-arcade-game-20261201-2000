// NEON DRIFT: STARFALL SALVAGE — deterministic screenshot scenes.
// ?shot=title|action|boss|gameover stages a rich, reproducible scene with the
// real simulation: an autopilot flies, aims and fires for a few simulated
// seconds so bullets, particles, cores and popups are all genuinely live.

import { STEP, VIEW_W, VIEW_H } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

function autopilotInput(state, t) {
  const p = state.player;
  // Aim at the nearest enemy; circle-strafe so the scene stays dynamic.
  let aimX = VIEW_W / 2;
  let aimY = 160;
  let best = Infinity;
  for (const e of state.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < best) {
      best = d;
      aimX = e.x + e.vx * 0.18;
      aimY = e.y + e.vy * 0.18;
    }
  }
  const orbit = t * 0.9;
  const tx = VIEW_W / 2 + Math.cos(orbit) * 260;
  const ty = VIEW_H / 2 + 90 + Math.sin(orbit) * 150;
  return {
    left: tx < p.x - 14,
    right: tx > p.x + 14,
    up: ty < p.y - 14,
    down: ty > p.y + 14,
    fire: state.enemies.length > 0,
    dash: false,
    bomb: false,
    aimX,
    aimY,
  };
}

function runSim(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    world.step(STEP, autopilotInput(world.state, world.state.time));
    world.takeEvents();
  }
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'title') {
    world.reset();
    state.wave = 1;
    // Attract mode: a few bots drift behind the logo.
    world.spawnEnemy('chaser');
    world.spawnEnemy('shooter');
    world.spawnEnemy('splitter');
    world.spawnEnemy('chaser');
    state.enemies[0].x = 210; state.enemies[0].y = 180;
    state.enemies[1].x = 1050; state.enemies[1].y = 210;
    state.enemies[2].x = 960; state.enemies[2].y = 620;
    state.enemies[3].x = 300; state.enemies[3].y = 640;
    state.player.x = VIEW_W / 2;
    state.player.y = 716;
    state.player.angle = -Math.PI / 2;
    // Idle drift only: no autopilot fire, so the title stays clean.
    const idle = { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false, aimX: VIEW_W / 2, aimY: 100 };
    for (let i = 0; i < 30; i++) {
      world.step(STEP, idle);
      world.takeEvents();
    }
    state.score = 0;
    state.kills = 0;
    state.credits = 0;
    state.bullets = [];
    state.enemyBullets = [];
    state.particles = [];
    state.popups = [];
    state.enemies[0].x = 210; state.enemies[0].y = 190;
    state.enemies[1].x = 1055; state.enemies[1].y = 215;
    state.enemies[2].x = 975; state.enemies[2].y = 615;
    state.enemies[3].x = 295; state.enemies[3].y = 630;
    state.player.x = VIEW_W / 2;
    state.player.y = 716;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.invuln = 0;
    state.time = 0.3; // blink phase: "PRESS ENTER" visible
    return { screen: SCREEN_TITLE, best: 48250 };
  }
  if (name === 'boss') {
    world.reset();
    world.startWave(5);
    state.bannerTimer = 0;
    state.score = 31500;
    state.credits = 47;
    state.kills = 58;
    state.combo = 9;
    state.multiplier = 3;
    state.comboTimer = 2.1;
    runSim(world, 2.6);
    if (state.boss) {
      state.boss.x = VIEW_W / 2 + 60;
      state.boss.y = 205;
      state.boss.hp = Math.floor(state.boss.maxHp * 0.62);
      // A radial burst mid-flight plus escort minions for the boss shot.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.3;
        state.enemyBullets.push({
          x: state.boss.x + Math.cos(a) * 130, y: state.boss.y + Math.sin(a) * 130,
          vx: Math.cos(a) * 205, vy: Math.sin(a) * 205, life: 3,
        });
      }
      const escorts = [['mini', 380, 300], ['mini', 900, 320], ['chaser', 240, 520], ['shooter', 1040, 540]];
      for (const [kind, x, y] of escorts) {
        const e = world.spawnEnemy(kind);
        e.x = x;
        e.y = y;
      }
      state.player.x = VIEW_W / 2 - 60;
      state.player.y = 560;
      state.player.angle = -Math.PI / 2 + 0.15;
      state.player.muzzle = 1;
      for (const e of state.enemies) if (e.kind !== 'boss' && e.y < 145) e.y = 160;
    }
    state.player.invuln = 0;
    state.player.shield = true;
    return { screen: SCREEN_PLAY, best: 48250 };
  }
  if (name === 'gameover') {
    world.reset();
    state.wave = 7;
    state.score = 52480;
    state.credits = 86;
    state.kills = 121;
    state.lives = 0;
    state.over = true;
    state.player.alive = false;
    world.spawnEnemy('chaser');
    world.spawnEnemy('shooter');
    world.spawnEnemy('splitter');
    state.enemies[0].x = 260; state.enemies[0].y = 240;
    state.enemies[1].x = 1020; state.enemies[1].y = 300;
    state.enemies[2].x = 210; state.enemies[2].y = 660;
    runSim(world, 0.5);
    state.enemies[2].x = 210;
    state.enemies[2].y = 665;
    state.time = 0.3; // blink phase: "PRESS ENTER TO RETRY" visible
    state.player.alive = false;
    return { screen: SCREEN_OVER, best: 48250 };
  }
  // Default: mid-wave action on wave 4 with every enemy type in play.
  world.reset();
  world.startWave(4);
  state.bannerTimer = 0;
  state.score = 18750;
  state.credits = 23;
  state.kills = 34;
  state.combo = 11;
  state.multiplier = 3;
  state.comboTimer = 2.3;
  state.player.rapidTimer = 5;
  runSim(world, 2.1);
  // Top the arena back up so the cover shot shows a full mid-wave swarm:
  // every bot type on screen, spread around the player.
  const placements = [
    ['chaser', 300, 260], ['shooter', 980, 240], ['splitter', 820, 520],
    ['chaser', 420, 560], ['mini', 1080, 470], ['mini', 190, 430],
    ['shooter', 640, 190],
  ];
  for (const [kind, x, y] of placements) {
    if (state.enemies.length >= 8) break;
    const e = world.spawnEnemy(kind);
    e.x = x;
    e.y = y;
    e.vx = 0;
    e.vy = 0;
  }
  state.player.x = VIEW_W / 2;
  state.player.y = 480;
  state.player.angle = -0.7;
  state.player.muzzle = 1;
  // A fresh volley + enemy bolts so tracers cross the frame.
  for (let i = 0; i < 5; i++) {
    state.bullets.push({
      x: state.player.x + Math.cos(-0.7) * (50 + i * 46),
      y: state.player.y + Math.sin(-0.7) * (50 + i * 46),
      vx: Math.cos(-0.7) * 820, vy: Math.sin(-0.7) * 820, life: 0.8,
    });
  }
  for (let i = 0; i < 4; i++) {
    state.enemyBullets.push({ x: 900 - i * 60, y: 300 + i * 36, vx: -220, vy: 120, life: 2 });
  }
  state.powerups.push({ x: 520, y: 330, vx: 0, vy: 0, kind: 'rapid', life: 11, spin: 1 });
  runSim(world, 0.25);
  // A fresh kill mid-explosion sells the action: particles + score popup.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    state.particles.push({
      x: 880, y: 380, vx: Math.cos(a) * (60 + (i % 5) * 40), vy: Math.sin(a) * (60 + (i % 5) * 40),
      life: 0.7, maxLife: 0.8, color: i % 3 ? '#ff4d6d' : '#ffe95e', size: 3, drag: 2.4,
    });
  }
  state.popups.push({ x: 880, y: 345, text: '+600', color: '#ffe95e', life: 1.1, maxLife: 1.3, big: true });
  for (const e of state.enemies) if (e.y < 145) e.y = 150;
  state.player.invuln = 0;
  state.player.shield = true;
  if (state.combo < 4) {
    state.combo = 9;
    state.multiplier = 3;
    state.comboTimer = 2.2;
  }
  if (state.cores.length < 3) {
    for (let i = 0; i < 4; i++) {
      state.cores.push({
        x: state.player.x + (i - 1.5) * 70, y: state.player.y - 120 - i * 22,
        vx: 0, vy: 0, value: 1, life: 9, spin: i,
      });
    }
  }
  return { screen: SCREEN_PLAY, best: 48250 };
}
