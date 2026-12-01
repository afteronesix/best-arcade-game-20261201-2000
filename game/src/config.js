// NEON DRIFT: STARFALL SALVAGE — tuning constants and the seeded RNG.
// Every number that shapes how the game feels lives here so world.js stays
// about rules, not magic numbers.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const STEP = 1 / 60;

export const PLAYER_RADIUS = 16;
export const PLAYER_ACCEL = 1500;
export const PLAYER_DRAG = 3.2; // per-second velocity damping (the "drift")
export const PLAYER_MAX_SPEED = 380;
export const PLAYER_FIRE_RATE = 7; // shots per second
export const RAPID_FIRE_RATE = 14;
export const BULLET_SPEED = 820;
export const BULLET_LIFE = 0.9;
export const START_LIVES = 3;
export const RESPAWN_INVULN = 2.2;
export const DASH_SPEED = 900;
export const DASH_TIME = 0.16;
export const DASH_COOLDOWN = 1.6;
export const START_BOMBS = 2;

export const COMBO_WINDOW = 2.6; // seconds to chain the next kill
export const COMBO_MAX_MULT = 5;

export const WAVE_BANNER_TIME = 2.0;
export const WAVE_BREATHER = 1.6;

export const ENEMY_TYPES = {
  chaser: { radius: 15, hp: 2, speed: 132, score: 100, credits: 1 },
  shooter: { radius: 17, hp: 3, speed: 96, score: 200, credits: 2 },
  splitter: { radius: 22, hp: 4, speed: 78, score: 150, credits: 1 },
  mini: { radius: 9, hp: 1, speed: 215, score: 50, credits: 0 },
  boss: { radius: 58, hp: 90, speed: 42, score: 2500, credits: 25 },
};

export const POWERUP_KINDS = ['rapid', 'shield', 'bomb', 'life'];
export const POWERUP_DROP_CHANCE = 0.09;
export const RAPID_TIME = 9;

/** mulberry32: tiny deterministic RNG so shot scenes reproduce exactly. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const dist2 = (ax, ay, bx, by) => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};
