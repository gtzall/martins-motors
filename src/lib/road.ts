// Rules of the footer drive. Pure functions: the component only draws the state and passes input.
// Distances are in pixels of a 100 px tall world unit scale; the canvas scales them.

export type Obstacle = { x: number; kind: "buraco" | "lombada"; w: number; passed: boolean };
export type Road = {
  dist: number;
  speed: number;
  y: number;
  vy: number;
  /** Suspension dip after a landing or a hit, 1 to 0. */
  dip: number;
  obstacles: Obstacle[];
  nextAt: number;
};

export const CAR_X = 150;
export const CAR_HALF = 34;
const GRAVITY = 1500;
const HOP = 520;
const CRUISE = 300;
const CRAWL = 110;
const ACCEL = 70;
const AHEAD = 2200;

/** Time in the air times speed, plus room to react: two obstacles never need overlapping hops. */
export const MIN_GAP = ((2 * HOP) / GRAVITY) * CRUISE + 190;

export function newRoad(): Road {
  return { dist: 0, speed: CRAWL, y: 0, vy: 0, dip: 0, obstacles: [], nextAt: 620 };
}

export function hop(r: Road): Road {
  return r.y > 0 ? r : { ...r, vy: HOP, y: 0.01 };
}

export function stepRoad(r: Road, dt: number, random: () => number = Math.random): Road {
  const speed = Math.min(CRUISE, r.speed + ACCEL * dt);
  const dist = r.dist + speed * dt;
  let { y, vy, dip, nextAt } = r;
  let nextSpeed = speed;
  dip = Math.max(0, dip - dt * 3);

  if (y > 0) {
    vy -= GRAVITY * dt;
    y += vy * dt;
    if (y <= 0) {
      y = 0;
      vy = 0;
      dip = 0.6;
    }
  }

  const car = dist + CAR_X;
  const obstacles = r.obstacles
    .filter((o) => o.x + o.w > dist - 200)
    .map((o) => {
      if (o.passed || car + CAR_HALF * 0.7 < o.x) return o;
      const over = car - CAR_HALF * 0.7 <= o.x + o.w;
      if (over && y < 6) {
        // Hitting one only shakes the car and costs speed. Nobody loses.
        nextSpeed = CRAWL;
        dip = 1;
        return { ...o, passed: true };
      }
      return over ? o : { ...o, passed: true };
    });

  while (nextAt < dist + AHEAD) {
    const lombada = random() < 0.45;
    obstacles.push({ x: nextAt, kind: lombada ? "lombada" : "buraco", w: lombada ? 46 : 38 + random() * 20, passed: false });
    nextAt += MIN_GAP + random() * 320;
  }
  return { dist, speed: nextSpeed, y, vy, dip, obstacles, nextAt };
}
