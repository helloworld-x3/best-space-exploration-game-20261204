// The survey ship: one small vessel, its motion and its tanks. Physics is
// simple Newtonian drift — thrust accelerates, turning is free, braking sheds
// velocity — and every second of flight costs something: fuel while the
// engine fires, oxygen always. Nothing here knows about screens or keys.
import { RULES } from './config.js';

export function createShip() {
  const ship = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up, away from the station at launch
    fuel: RULES.fuelMax,
    oxygen: RULES.oxygenMax,
    samples: 0,
    thrusting: false,
    braking: false,
    outOfFuel: false,
    distanceFlown: 0, // odometer, in px — the end screen reports the voyage
    trail: [], // recent positions, drawn as a faint engine wake
  };

  /** Park the ship beside the home station, tanks full, ready to launch. */
  function reset(homeX, homeY) {
    ship.x = homeX + 70;
    ship.y = homeY + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(-(homeY), -(homeX)) - Math.PI / 2;
    ship.fuel = RULES.fuelMax;
    ship.oxygen = RULES.oxygenMax;
    ship.samples = 0;
    ship.thrusting = false;
    ship.braking = false;
    ship.outOfFuel = false;
    ship.distanceFlown = 0;
    ship.trail.length = 0;
  }

  /**
   * One fixed step. `held` is { thrust, left, right, brake } from input.
   * Returns 'thrust' while the engine burns, 'drift' when the tanks are dry.
   */
  function step(dt, held) {
    ship.thrusting = false;
    ship.braking = false;

    if (held.left) ship.angle -= RULES.turnRate * dt;
    if (held.right) ship.angle += RULES.turnRate * dt;

    if (held.thrust && ship.fuel > 0) {
      ship.thrusting = true;
      ship.vx += Math.cos(ship.angle) * RULES.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * RULES.thrustAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - RULES.thrustBurn * dt);
      if (ship.fuel === 0) ship.outOfFuel = true;
    }

    if (held.brake) {
      ship.braking = true;
      const factor = Math.max(0, 1 - RULES.brakeStrength * dt);
      ship.vx *= factor;
      ship.vy *= factor;
    }

    // Gentle drag keeps the ship from sliding forever after one long burn.
    ship.vx *= 1 - RULES.drag * dt;
    ship.vy *= 1 - RULES.drag * dt;
    const moved = Math.hypot(ship.vx * dt, ship.vy * dt);
    ship.distanceFlown += moved;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Oxygen always ticks down; faster once the ship is dead in the water.
    const drain = ship.outOfFuel ? RULES.oxygenDrainDrift : RULES.oxygenDrain;
    ship.oxygen = Math.max(0, ship.oxygen - drain * dt);

    // Keep a short wake behind the ship for the renderer to draw.
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 26) ship.trail.shift();

    return ship.thrusting ? 'thrust' : ship.outOfFuel ? 'drift' : 'coast';
  }

  function speed() {
    return Math.hypot(ship.vx, ship.vy);
  }

  /** Refill both tanks at the home station. */
  function refuelFull() {
    ship.fuel = RULES.fuelMax;
    ship.oxygen = RULES.oxygenMax;
    ship.outOfFuel = false;
  }

  /** Top up fuel only, at a depot. Oxygen stays as it is. */
  function refuelOnly() {
    ship.fuel = RULES.fuelMax;
    ship.outOfFuel = false;
  }

  function addSample() {
    ship.samples += 1;
  }

  return { ship, reset, step, speed, refuelFull, refuelOnly, addSample };
}
