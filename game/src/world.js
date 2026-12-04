// The Halcyon star system: where the bodies are, how they move, and the
// starfield behind them. No drawing and no input here — world.js only keeps
// the map honest. The renderer asks it for positions; the loop asks it for
// the nearest body and whether a survey or a dock is possible.
import { BODIES, RULES, SUN, VIEW } from './config.js';

// A fixed starfield, seeded so every visit to the system looks the same.
function makeStars(count, seed) {
  let a = seed | 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  const span = VIEW.worldRadius * 2 + 800;
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: (next() - 0.5) * span,
      y: (next() - 0.5) * span,
      size: 0.6 + next() * 1.7,
      // A warm-white starfield: most stars plain white, a few amber, a few cool.
      shade: next() < 0.72 ? '#e8e6df' : next() < 0.5 ? '#d9b878' : '#a8bfc8',
      twinkle: 0.5 + next() * 0.5,
    });
  }
  return stars;
}

// A handful of distant nebula smudges, drawn as soft radial washes in the
// renderer. Kept dim and desaturated so the palette stays restrained.
function makeNebulae() {
  return [
    { x: -1500, y: -1100, r: 620, color: 'rgba(127, 181, 168, 0.05)' },
    { x: 1700, y: 900, r: 700, color: 'rgba(217, 164, 65, 0.045)' },
    { x: 300, y: -1900, r: 540, color: 'rgba(143, 174, 107, 0.04)' },
    { x: -1900, y: 1500, r: 580, color: 'rgba(176, 106, 63, 0.045)' },
  ];
}

export function createWorld(seed = 20261204) {
  const bodies = BODIES.map((def) => ({
    ...def,
    startAngle: def.angle,
    x: Math.cos(def.angle) * def.orbitRadius,
    y: Math.sin(def.angle) * def.orbitRadius,
    surveyed: false,
    docked: false,
  }));
  const stars = makeStars(420, seed);
  const nebulae = makeNebulae();
  const state = { bodies, stars, nebulae, elapsed: 0, sunAngle: 0 };

  function bodyById(id) {
    return bodies.find((b) => b.id === id);
  }

  /** Advance the orbits. Bodies drift slowly around the sun; the map is alive. */
  function step(dt) {
    state.elapsed += dt;
    for (const body of bodies) {
      body.angle += body.speed * dt;
      body.x = Math.cos(body.angle) * body.orbitRadius;
      body.y = Math.sin(body.angle) * body.orbitRadius;
    }
  }

  function distance(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  /** The closest body to a point, with its distance, or null when far away. */
  function nearestBody(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const body of bodies) {
      const d = distance(x, y, body.x, body.y) - body.radius;
      if (d < bestDist) {
        bestDist = d;
        best = body;
      }
    }
    return { body: best, gap: bestDist };
  }

  /** The closest body that has not been surveyed yet, for the compass arrow. */
  function nearestUnsurveyed(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const body of bodies) {
      if (body.kind === 'station' || body.surveyed) continue;
      const d = distance(x, y, body.x, body.y);
      if (d < bestDist) {
        bestDist = d;
        best = body;
      }
    }
    return best;
  }

  function surveyedCount() {
    return bodies.filter((b) => b.kind !== 'station' && b.surveyed).length;
  }

  function allSurveyed() {
    return surveyedCount() >= 4;
  }

  /** Can the ship survey `body` right now? Close enough and drifting slowly. */
  function canSurvey(body, ship) {
    if (body.kind === 'station' || body.surveyed) return false;
    const d = distance(ship.x, ship.y, body.x, body.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    return d < body.radius + RULES.surveyRange && speed < RULES.surveyMaxSpeed;
  }

  /** Can the ship dock at `body` right now? Station or depot, close and slow. */
  function canDock(body, ship) {
    if (body.kind !== 'station' && !body.depot) return false;
    const d = distance(ship.x, ship.y, body.x, body.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    return d < body.radius + RULES.dockRange && speed < RULES.dockMaxSpeed;
  }

  /** The body the ship is close enough to interact with, preferring a dock. */
  function interactable(ship) {
    const { body } = nearestBody(ship.x, ship.y);
    if (!body) return null;
    if (canDock(body, ship)) return { body, action: 'dock' };
    if (canSurvey(body, ship)) return { body, action: 'survey' };
    return null;
  }

  function reset() {
    for (const body of bodies) {
      body.angle = body.startAngle;
      body.x = Math.cos(body.angle) * body.orbitRadius;
      body.y = Math.sin(body.angle) * body.orbitRadius;
      body.surveyed = false;
      body.docked = false;
    }
    state.elapsed = 0;
  }

  return {
    state,
    sun: SUN,
    bodyById,
    step,
    distance,
    nearestBody,
    nearestUnsurveyed,
    surveyedCount,
    allSurveyed,
    canSurvey,
    canDock,
    interactable,
    reset,
  };
}
