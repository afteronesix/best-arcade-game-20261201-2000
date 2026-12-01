// NEON DRIFT: STARFALL SALVAGE — boot, the fixed-step loop, and the screen
// state machine (title → play ⇄ paused → game over → retry).
// ?seed=N fixes the run; ?shot=title|action|boss|gameover stages a
// deterministic scene for screenshots and sets window.__shotReady when painted.
// window.__NEON_DRIFT__ mirrors live state for playtest verification.

import { STEP } from './config.js';
import { createRandom } from './config.js';
import { createWorld } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE, ACTION_RESTART } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'neon-drift-best';
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be unavailable; the best score then lasts this visit only.
  }
}

function publishSnapshot(screen) {
  const s = world.state;
  window.__NEON_DRIFT__ = {
    screen,
    score: s.score,
    credits: s.credits,
    kills: s.kills,
    lives: s.lives,
    wave: s.wave,
    multiplier: s.multiplier,
    enemies: s.enemies.length,
    bullets: s.bullets.length,
    cores: s.cores.length,
    boss: s.boss ? { hp: s.boss.hp, maxHp: s.boss.maxHp } : null,
    playerAlive: s.player ? s.player.alive : false,
    over: s.over,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    publishSnapshot(scene.screen);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toView(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Three lives. Good luck, salvager.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    for (const action of input.takeActions()) {
      if (action === ACTION_MUTE) {
        audio.unlock();
        audio.toggleMute();
      } else if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
        else audio.unlock();
      } else if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) {
          screen = SCREEN_PAUSED;
          announce('Paused.');
        } else if (screen === SCREEN_PAUSED) {
          screen = SCREEN_PLAY;
          announce('Resumed.');
        }
      } else if (action === ACTION_RESTART) {
        if (screen === SCREEN_PAUSED || screen === SCREEN_PLAY || screen === SCREEN_OVER) startGame();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += dt;
      const current = input.read();
      while (accumulator >= STEP) {
        world.step(STEP, current);
        accumulator -= STEP;
        for (const ev of world.takeEvents()) audio.play(ev);
        if (world.state.over) {
          endGame();
          break;
        }
      }
    } else if (screen === SCREEN_TITLE) {
      // Attract drift: the backdrop keeps moving behind the logo.
      world.step(STEP, { left: false, right: false, up: false, down: false, fire: false, dash: false, bomb: false, aimX: 640, aimY: 100 });
      world.takeEvents();
      if (world.state.over) world.reset();
    }
    renderer.draw(world.state, screen, best, audio.muted);
    publishSnapshot(screen);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
