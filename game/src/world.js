// NEON DRIFT: STARFALL SALVAGE — the world simulation.
// Pure rules, no drawing and no DOM: player physics, enemy brains, waves,
// collisions, scoring, combo, powerups and particles. main.js feeds it input
// and render.js paints state. Events (strings) are queued for audio.js.

import {
  VIEW_W, VIEW_H, PLAYER_RADIUS, PLAYER_ACCEL, PLAYER_DRAG, PLAYER_MAX_SPEED,
  PLAYER_FIRE_RATE, RAPID_FIRE_RATE, BULLET_SPEED, BULLET_LIFE, START_LIVES,
  RESPAWN_INVULN, DASH_SPEED, DASH_TIME, DASH_COOLDOWN, START_BOMBS,
  COMBO_WINDOW, COMBO_MAX_MULT, WAVE_BANNER_TIME, WAVE_BREATHER,
  ENEMY_TYPES, POWERUP_DROP_CHANCE, RAPID_TIME, clamp, dist2,
} from './config.js';

export const EVENT_SHOOT = 'shoot';
export const EVENT_EXPLODE = 'explode';
export const EVENT_PICKUP = 'pickup';
export const EVENT_POWERUP = 'powerup';
export const EVENT_HIT = 'hit';
export const EVENT_WAVE = 'wave';
export const EVENT_BOMB = 'bomb';
export const EVENT_OVER = 'over';
export const EVENT_DASH = 'dash';

const TAU = Math.PI * 2;

export function createWorld(rng) {
  const state = {
    time: 0,
    score: 0,
    credits: 0,
    kills: 0,
    lives: START_LIVES,
    wave: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    banner: '',
    bannerTimer: 0,
    breatherTimer: 0,
    shake: 0,
    flash: 0,
    over: false,
    player: null,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    cores: [],
    powerups: [],
    particles: [],
    popups: [],
    spawnQueue: [],
    spawnTimer: 0,
    boss: null,
    stars: [],
    nebulas: [],
    asteroids: [],
  };
  const events = [];

  function makePlayer() {
    return {
      x: VIEW_W / 2, y: VIEW_H / 2 + 120, vx: 0, vy: 0,
      angle: -Math.PI / 2, radius: PLAYER_RADIUS,
      fireTimer: 0, invuln: 0, dashTimer: 0, dashCd: 0,
      rapidTimer: 0, shield: false, bombs: START_BOMBS,
      alive: true, respawnTimer: 0, muzzle: 0, thrust: 0,
    };
  }

  function seedBackdrop() {
    state.stars = [];
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < 90 - layer * 18; i++) {
        state.stars.push({
          x: rng.range(0, VIEW_W), y: rng.range(0, VIEW_H),
          layer, size: 0.7 + layer * 0.7 + rng.next() * 0.8,
          tw: rng.range(0, TAU),
        });
      }
    }
    state.nebulas = [];
    const hues = [265, 195, 320, 160];
    for (let i = 0; i < 7; i++) {
      state.nebulas.push({
        x: rng.range(0, VIEW_W), y: rng.range(0, VIEW_H),
        r: rng.range(150, 330), hue: hues[i % hues.length],
        drift: rng.range(2, 6), phase: rng.range(0, TAU),
      });
    }
    state.asteroids = [];
    for (let i = 0; i < 14; i++) {
      const pts = [];
      const n = rng.int(6, 9);
      for (let j = 0; j < n; j++) pts.push(rng.range(0.65, 1.15));
      state.asteroids.push({
        x: rng.range(0, VIEW_W), y: rng.range(0, VIEW_H),
        r: rng.range(14, 46), rot: rng.range(0, TAU),
        spin: rng.range(-0.25, 0.25), vx: rng.range(-9, 9), vy: rng.range(4, 16),
        pts, fg: i >= 11,
      });
    }
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.credits = 0;
    state.kills = 0;
    state.lives = START_LIVES;
    state.wave = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.banner = '';
    state.bannerTimer = 0;
    state.breatherTimer = 0.4;
    state.shake = 0;
    state.flash = 0;
    state.over = false;
    state.player = makePlayer();
    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.cores = [];
    state.powerups = [];
    state.particles = [];
    state.popups = [];
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.boss = null;
    seedBackdrop();
  }

  function waveComposition(wave) {
    const queue = [];
    const chasers = 4 + wave * 2;
    const shooters = wave >= 2 ? 1 + Math.floor(wave * 0.8) : 0;
    const splitters = wave >= 3 ? Math.floor(wave * 0.7) : 0;
    for (let i = 0; i < chasers; i++) queue.push('chaser');
    for (let i = 0; i < shooters; i++) queue.push('shooter');
    for (let i = 0; i < splitters; i++) queue.push('splitter');
    // Interleave so each wave opens with variety, not a wall of one type.
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    if (wave % 5 === 0) queue.unshift('boss');
    return queue;
  }

  function startWave(wave) {
    state.wave = wave;
    state.spawnQueue = waveComposition(wave);
    state.spawnTimer = 0.3;
    state.banner = wave % 5 === 0 ? `WAVE ${wave} — DREADNOUGHT` : `WAVE ${wave}`;
    state.bannerTimer = WAVE_BANNER_TIME;
    events.push(EVENT_WAVE);
  }

  function spawnEnemy(kind) {
    const spec = ENEMY_TYPES[kind];
    const edge = rng.int(0, 3);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = rng.range(0, VIEW_W); y = -40; }
    if (edge === 1) { x = VIEW_W + 40; y = rng.range(0, VIEW_H); }
    if (edge === 2) { x = rng.range(0, VIEW_W); y = VIEW_H + 40; }
    if (edge === 3) { x = -40; y = rng.range(0, VIEW_H); }
    if (kind === 'boss') { x = VIEW_W / 2; y = -90; }
    const speedScale = 1 + Math.min(0.6, state.wave * 0.035);
    const enemy = {
      kind, x, y, vx: 0, vy: 0,
      hp: spec.hp + (kind === 'boss' ? state.wave * 4 : Math.floor(state.wave / 4)),
      maxHp: 0, radius: spec.radius, speed: spec.speed * speedScale,
      score: spec.score, credits: spec.credits,
      angle: 0, fireTimer: rng.range(0.8, 1.8), strafeDir: rng.next() < 0.5 ? -1 : 1,
      hitFlash: 0, wobble: rng.range(0, TAU), burstTimer: 2.4, spawnTimer: 5,
    };
    enemy.maxHp = enemy.hp;
    state.enemies.push(enemy);
    if (kind === 'boss') state.boss = enemy;
    return enemy;
  }

  function burst(x, y, count, color, speed, life, size) {
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, TAU);
      const s = rng.range(speed * 0.25, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: rng.range(life * 0.4, life), maxLife: life, color,
        size: rng.range(size * 0.5, size * 1.4), drag: 2.4,
      });
    }
  }

  function popup(x, y, text, color, big) {
    state.popups.push({ x, y, text, color, life: big ? 1.3 : 0.9, maxLife: big ? 1.3 : 0.9, big: !!big });
  }

  function addScore(points, x, y, label) {
    const gained = points * state.multiplier;
    state.score += gained;
    popup(x, y, label || `+${gained}`, '#ffe95e', gained >= 500);
  }

  function dropLoot(enemy) {
    const coreCount = enemy.kind === 'boss' ? 8 : enemy.credits > 0 ? rng.int(1, 2) : 0;
    for (let i = 0; i < coreCount; i++) {
      state.cores.push({
        x: enemy.x + rng.range(-24, 24), y: enemy.y + rng.range(-24, 24),
        vx: rng.range(-70, 70), vy: rng.range(-70, 70),
        value: enemy.kind === 'boss' ? 3 : 1, life: 9, spin: rng.range(0, TAU),
      });
    }
    if (enemy.kind === 'boss' || rng.next() < POWERUP_DROP_CHANCE) {
      const roll = rng.next();
      const kind = enemy.kind === 'boss' ? 'life' : roll < 0.4 ? 'rapid' : roll < 0.7 ? 'shield' : roll < 0.9 ? 'bomb' : 'life';
      state.powerups.push({
        x: enemy.x, y: enemy.y, vx: rng.range(-40, 40), vy: rng.range(-40, 40),
        kind, life: 11, spin: rng.range(0, TAU),
      });
    }
  }

  function killEnemy(enemy, award) {
    enemy.dead = true;
    state.kills += 1;
    const colors = { chaser: '#ff4d6d', shooter: '#ffb84d', splitter: '#c44dff', mini: '#ff7ae0', boss: '#ff3355' };
    burst(enemy.x, enemy.y, enemy.kind === 'boss' ? 90 : 22, colors[enemy.kind], enemy.kind === 'boss' ? 420 : 300, 0.8, 3.2);
    burst(enemy.x, enemy.y, 8, '#ffffff', 180, 0.35, 2);
    events.push(EVENT_EXPLODE);
    if (enemy.kind === 'boss') {
      state.boss = null;
      state.shake = Math.max(state.shake, 14);
      state.flash = 0.5;
    }
    if (award) {
      state.combo += 1;
      state.comboTimer = COMBO_WINDOW;
      state.multiplier = clamp(1 + Math.floor(state.combo / 4), 1, COMBO_MAX_MULT);
      addScore(enemy.score, enemy.x, enemy.y - 14);
      dropLoot(enemy);
    }
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const mini = spawnEnemy('mini');
        mini.x = enemy.x + rng.range(-18, 18);
        mini.y = enemy.y + rng.range(-18, 18);
        const a = rng.range(0, TAU);
        mini.vx = Math.cos(a) * 220;
        mini.vy = Math.sin(a) * 220;
      }
    }
  }

  function hurtPlayer() {
    const p = state.player;
    if (!p.alive || p.invuln > 0 || p.dashTimer > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.4;
      burst(p.x, p.y, 26, '#4dd8ff', 320, 0.6, 3);
      popup(p.x, p.y - 30, 'SHIELD DOWN', '#4dd8ff', true);
      events.push(EVENT_HIT);
      return;
    }
    burst(p.x, p.y, 46, '#4dd8ff', 380, 0.9, 3.4);
    burst(p.x, p.y, 14, '#ffe95e', 240, 0.6, 2.6);
    events.push(EVENT_HIT);
    state.shake = Math.max(state.shake, 11);
    state.flash = 0.35;
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    if (state.lives <= 0) {
      p.alive = false;
      state.over = true;
      events.push(EVENT_OVER);
    } else {
      p.alive = false;
      p.respawnTimer = 1.1;
    }
  }

  function fireBomb() {
    const p = state.player;
    if (!p.alive || p.bombs <= 0) return;
    p.bombs -= 1;
    state.flash = 0.8;
    state.shake = Math.max(state.shake, 16);
    events.push(EVENT_BOMB);
    for (const e of state.enemies) {
      if (e.kind === 'boss') {
        e.hp -= 18;
        e.hitFlash = 0.2;
        if (e.hp <= 0) killEnemy(e, true);
      } else {
        killEnemy(e, true);
      }
    }
    state.enemyBullets = [];
    burst(p.x, p.y, 60, '#ffffff', 520, 0.7, 3);
    popup(p.x, p.y - 44, 'NOVA BOMB!', '#ffffff', true);
  }

  function updatePlayer(dt, input) {
    const p = state.player;
    if (!p.alive) {
      if (state.lives > 0 && !state.over) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.x = VIEW_W / 2;
          p.y = VIEW_H / 2 + 140;
          p.vx = 0; p.vy = 0;
          p.alive = true;
          p.invuln = RESPAWN_INVULN;
          p.fireTimer = 0;
        }
      }
      return;
    }
    p.invuln = Math.max(0, p.invuln - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.rapidTimer = Math.max(0, p.rapidTimer - dt);
    p.muzzle = Math.max(0, p.muzzle - dt * 8);

    const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const mag = Math.hypot(mx, my) || 1;
    p.thrust = (mx || my) ? 1 : 0;

    if (input.dash && p.dashCd <= 0 && p.dashTimer <= 0) {
      const dx = mx ? mx / mag : Math.cos(p.angle);
      const dy = my ? my / mag : Math.sin(p.angle);
      p.vx = dx * DASH_SPEED;
      p.vy = dy * DASH_SPEED;
      p.dashTimer = DASH_TIME;
      p.dashCd = DASH_COOLDOWN;
      events.push(EVENT_DASH);
    }
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      state.particles.push({
        x: p.x, y: p.y, vx: -p.vx * 0.08, vy: -p.vy * 0.08,
        life: 0.3, maxLife: 0.3, color: '#4dd8ff', size: 5, drag: 1,
      });
    } else {
      p.vx += (mx / mag) * PLAYER_ACCEL * dt * (mx || my ? 1 : 0);
      p.vy += (my / mag) * PLAYER_ACCEL * dt * (mx || my ? 1 : 0);
      const damp = Math.exp(-PLAYER_DRAG * dt);
      p.vx *= damp;
      p.vy *= damp;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER_MAX_SPEED) {
        p.vx = (p.vx / speed) * PLAYER_MAX_SPEED;
        p.vy = (p.vy / speed) * PLAYER_MAX_SPEED;
      }
    }
    p.x = clamp(p.x + p.vx * dt, 24, VIEW_W - 24);
    p.y = clamp(p.y + p.vy * dt, 70, VIEW_H - 24);
    p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);

    if (p.thrust) {
      state.particles.push({
        x: p.x - Math.cos(p.angle) * 16, y: p.y - Math.sin(p.angle) * 16,
        vx: -p.vx * 0.25 + rng.range(-24, 24), vy: -p.vy * 0.25 + rng.range(-24, 24),
        life: 0.32, maxLife: 0.32, color: rng.next() < 0.5 ? '#4dd8ff' : '#2e9bff',
        size: rng.range(2, 4), drag: 2,
      });
    }

    p.fireTimer -= dt;
    if (input.fire && p.fireTimer <= 0) {
      const rate = p.rapidTimer > 0 ? RAPID_FIRE_RATE : PLAYER_FIRE_RATE;
      p.fireTimer = 1 / rate;
      p.muzzle = 1;
      const spread = rng.range(-0.02, 0.02);
      state.bullets.push({
        x: p.x + Math.cos(p.angle) * 20, y: p.y + Math.sin(p.angle) * 20,
        vx: Math.cos(p.angle + spread) * BULLET_SPEED + p.vx * 0.25,
        vy: Math.sin(p.angle + spread) * BULLET_SPEED + p.vy * 0.25,
        life: BULLET_LIFE,
      });
      events.push(EVENT_SHOOT);
    }
    if (input.bomb) fireBomb();
  }

  function updateEnemy(e, dt) {
    const p = state.player;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.wobble += dt * 3;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    e.angle = Math.atan2(dy, dx);

    if (e.kind === 'chaser' || e.kind === 'mini' || e.kind === 'splitter') {
      const wob = Math.sin(e.wobble) * 0.35;
      e.vx += (ux - uy * wob) * e.speed * 2.4 * dt;
      e.vy += (uy + ux * wob) * e.speed * 2.4 * dt;
      const sp = Math.hypot(e.vx, e.vy);
      const cap = e.speed * (e.kind === 'mini' ? 1.15 : 1);
      if (sp > cap) { e.vx = (e.vx / sp) * cap; e.vy = (e.vy / sp) * cap; }
    } else if (e.kind === 'shooter') {
      const want = 300;
      const radial = d > want + 30 ? 1 : d < want - 30 ? -0.8 : 0;
      e.vx = (ux * radial + -uy * e.strafeDir * 0.75) * e.speed;
      e.vy = (uy * radial + ux * e.strafeDir * 0.75) * e.speed;
      if (rng.next() < dt * 0.25) e.strafeDir *= -1;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && p.alive && d < 560) {
        e.fireTimer = rng.range(1.5, 2.3);
        const lead = 0.32;
        const tx = p.x + p.vx * lead;
        const ty = p.y + p.vy * lead;
        const a = Math.atan2(ty - e.y, tx - e.x);
        state.enemyBullets.push({
          x: e.x, y: e.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, life: 2.6,
        });
        events.push(EVENT_SHOOT);
      }
    } else if (e.kind === 'boss') {
      const tx = VIEW_W / 2 + Math.sin(state.time * 0.4) * 300;
      const ty = 190 + Math.sin(state.time * 0.63) * 50;
      e.vx += (tx - e.x) * 0.5 * dt;
      e.vy += (ty - e.y) * 0.5 * dt;
      e.vx *= Math.exp(-1.6 * dt);
      e.vy *= Math.exp(-1.6 * dt);
      e.burstTimer -= dt;
      if (e.burstTimer <= 0) {
        e.burstTimer = e.hp < e.maxHp * 0.4 ? 1.7 : 2.5;
        const n = e.hp < e.maxHp * 0.4 ? 18 : 12;
        const off = rng.range(0, TAU);
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * TAU;
          state.enemyBullets.push({
            x: e.x, y: e.y, vx: Math.cos(a) * 205, vy: Math.sin(a) * 205, life: 4,
          });
        }
        events.push(EVENT_SHOOT);
      }
      e.spawnTimer -= dt;
      if (e.spawnTimer <= 0) {
        e.spawnTimer = 6.5;
        for (let i = 0; i < 2; i++) {
          const m = spawnEnemy('mini');
          m.x = e.x + rng.range(-70, 70);
          m.y = e.y + rng.range(-30, 50);
        }
      }
    }
    // Separation steering: bots push apart so a wave reads as a swarm of
    // distinct silhouettes instead of one stacked blob.
    if (e.kind !== 'boss') {
      for (const other of state.enemies) {
        if (other === e || other.dead) continue;
        const rr = e.radius + other.radius + 6;
        const d2 = dist2(e.x, e.y, other.x, other.y);
        if (d2 > 0.01 && d2 < rr * rr) {
          const d = Math.sqrt(d2);
          const push = ((rr - d) / rr) * 260 * dt;
          e.vx += ((e.x - other.x) / d) * push;
          e.vy += ((e.y - other.y) / d) * push;
        }
      }
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.x = clamp(e.x, -70, VIEW_W + 70);
    e.y = clamp(e.y, -110, VIEW_H + 70);
  }

  function collide(dt) {
    const p = state.player;
    // Player bullets vs enemies.
    for (const b of state.bullets) {
      if (b.dead) continue;
      for (const e of state.enemies) {
        if (e.dead) continue;
        const rr = e.radius + 5;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.dead = true;
          e.hp -= 1;
          e.hitFlash = 0.12;
          burst(b.x, b.y, 4, '#ffe95e', 200, 0.25, 2);
          if (e.hp <= 0) killEnemy(e, true);
          break;
        }
      }
    }
    state.bullets = state.bullets.filter((b) => !b.dead);
    state.enemies = state.enemies.filter((e) => !e.dead);

    if (!p.alive) return;
    // Enemy bullets vs player.
    for (const b of state.enemyBullets) {
      const rr = p.radius + 5;
      if (dist2(b.x, b.y, p.x, p.y) < rr * rr) {
        b.dead = true;
        hurtPlayer();
        if (!p.alive) break;
      }
    }
    state.enemyBullets = state.enemyBullets.filter((b) => !b.dead);
    if (!p.alive) return;
    // Enemies vs player (ramming costs the enemy too).
    for (const e of state.enemies) {
      const rr = e.radius + p.radius - 4;
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
        if (e.kind !== 'boss') killEnemy(e, false);
        hurtPlayer();
        if (!p.alive) break;
      }
    }
    state.enemies = state.enemies.filter((e) => !e.dead);
    if (!p.alive) return;
    // Cores magnet toward the player and collect on touch.
    for (const c of state.cores) {
      const d2 = dist2(c.x, c.y, p.x, p.y);
      if (d2 < 130 * 130) {
        const d = Math.sqrt(d2) || 1;
        c.vx += ((p.x - c.x) / d) * 900 * dt;
        c.vy += ((p.y - c.y) / d) * 900 * dt;
      }
      const rr = p.radius + 12;
      if (d2 < rr * rr) {
        c.dead = true;
        state.credits += c.value;
        addScore(25 * c.value, c.x, c.y - 10, `+${25 * c.value * state.multiplier} CR`);
        burst(c.x, c.y, 6, '#ffe95e', 160, 0.35, 2.4);
        events.push(EVENT_PICKUP);
      }
    }
    state.cores = state.cores.filter((c) => !c.dead);
    // Powerups.
    for (const pu of state.powerups) {
      const rr = p.radius + 16;
      if (dist2(pu.x, pu.y, p.x, p.y) < rr * rr) {
        pu.dead = true;
        events.push(EVENT_POWERUP);
        if (pu.kind === 'rapid') {
          p.rapidTimer = RAPID_TIME;
          popup(p.x, p.y - 34, 'RAPID FIRE!', '#ffb84d', true);
        } else if (pu.kind === 'shield') {
          p.shield = true;
          popup(p.x, p.y - 34, 'SHIELD UP!', '#4dd8ff', true);
        } else if (pu.kind === 'bomb') {
          p.bombs += 1;
          popup(p.x, p.y - 34, '+1 NOVA BOMB (B)', '#ffffff', true);
        } else if (pu.kind === 'life') {
          state.lives = Math.min(6, state.lives + 1);
          popup(p.x, p.y - 34, 'EXTRA LIFE!', '#7dff6a', true);
        }
        burst(pu.x, pu.y, 16, '#ffffff', 240, 0.5, 2.6);
      }
    }
    state.powerups = state.powerups.filter((pu) => !pu.dead);
  }

  function updateFx(dt) {
    state.shake = Math.max(0, state.shake - dt * 26);
    state.flash = Math.max(0, state.flash - dt * 1.8);
    for (const pt of state.particles) {
      pt.life -= dt;
      const damp = Math.exp(-pt.drag * dt);
      pt.vx *= damp;
      pt.vy *= damp;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const po of state.popups) {
      po.life -= dt;
      po.y -= 42 * dt;
    }
    state.popups = state.popups.filter((po) => po.life > 0);
    for (const s of state.stars) {
      s.y += (6 + s.layer * 10) * dt;
      s.x -= (2 + s.layer * 3) * dt;
      if (s.y > VIEW_H + 4) { s.y = -4; s.x = rng.range(0, VIEW_W); }
      if (s.x < -4) s.x = VIEW_W + 4;
    }
    for (const a of state.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.spin * dt;
      if (a.y > VIEW_H + 60) { a.y = -60; a.x = rng.range(0, VIEW_W); }
      if (a.x < -60) a.x = VIEW_W + 60;
      if (a.x > VIEW_W + 60) a.x = -60;
    }
  }

  function step(dt, input) {
    state.time += dt;
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }
    if (!state.over) {
      if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
        state.breatherTimer -= dt;
        if (state.breatherTimer <= 0) {
          // Wave-clear bonus: finishing a wave pays out and refills one bomb
          // every third wave, so aggressive play is rewarded between waves.
          if (state.wave > 0) {
            const bonus = 250 + state.wave * 50;
            state.score += bonus;
            popup(VIEW_W / 2, VIEW_H / 2 - 40, `WAVE CLEAR +${bonus}`, '#7dff6a', true);
            if (state.wave % 3 === 0 && state.player) state.player.bombs += 1;
          }
          startWave(state.wave + 1);
          state.breatherTimer = WAVE_BREATHER;
        }
      } else if (state.spawnQueue.length > 0) {
        state.spawnTimer -= dt;
        const cap = 5 + Math.min(7, state.wave);
        if (state.spawnTimer <= 0 && state.enemies.length < cap) {
          spawnEnemy(state.spawnQueue.shift());
          state.spawnTimer = Math.max(0.35, 1.1 - state.wave * 0.05);
        }
      }
    }
    updatePlayer(dt, input);
    for (const e of state.enemies) updateEnemy(e, dt);
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -30 && b.x < VIEW_W + 30 && b.y > -30 && b.y < VIEW_H + 30);
    for (const b of state.enemyBullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    state.enemyBullets = state.enemyBullets.filter((b) => b.life > 0 && b.x > -30 && b.x < VIEW_W + 30 && b.y > -30 && b.y < VIEW_H + 30);
    for (const c of state.cores) {
      c.life -= dt;
      c.spin += dt * 4;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= Math.exp(-2.2 * dt);
      c.vy *= Math.exp(-2.2 * dt);
    }
    state.cores = state.cores.filter((c) => c.life > 0);
    for (const pu of state.powerups) {
      pu.life -= dt;
      pu.spin += dt * 3;
      pu.x += pu.vx * dt;
      pu.y += pu.vy * dt;
      pu.vx *= Math.exp(-1.8 * dt);
      pu.vy *= Math.exp(-1.8 * dt);
    }
    state.powerups = state.powerups.filter((pu) => pu.life > 0);
    collide(dt);
    updateFx(dt);
  }

  function takeEvents() {
    const out = events.slice();
    events.length = 0;
    return out;
  }

  reset();
  return { state, reset, step, takeEvents, startWave, spawnEnemy };
}
