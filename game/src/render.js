// Drawing only: the world, the ship and the interface, pixels out. The
// canvas fills the window; the camera follows the ship through the system.
// Restrained palette, warm off-white type, generous spacing — the interface
// should read like a ship's own console, not a poster.
import { GAME_SUBTITLE, GAME_TITLE, PALETTE, RULES, SHIP_NAME, SUN, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF_STACK = 'Georgia, "Times New Roman", serif';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (context.measureText(trial).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { width: 0, height: 0, dpr: 1 };
  const fonts = new Map();

  function font(size, weight = 400, stack = FONT_STACK) {
    const key = `${weight}/${size}/${stack === FONT_STACK ? 'sans' : 'serif'}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${stack}`);
    return fonts.get(key);
  }

  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
  }

  function text(value, x, y, size, color, align = 'left', weight = 400, stack = FONT_STACK) {
    context.font = font(size, weight, stack);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  // ---- world drawing -------------------------------------------------------

  /** World point -> screen point, given the camera centre. */
  function project(x, y, cam) {
    return {
      x: (x - cam.x) * VIEW.cameraZoom + view.width / 2,
      y: (y - cam.y) * VIEW.cameraZoom + view.height / 2,
    };
  }

  function drawStars(world, cam) {
    for (const star of world.state.stars) {
      const p = project(star.x, star.y, cam);
      if (p.x < -4 || p.x > view.width + 4 || p.y < -4 || p.y > view.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(world.state.elapsed * star.twinkle * 2 + star.x);
      context.globalAlpha = clamp(tw, 0.25, 1);
      context.fillStyle = star.shade;
      context.fillRect(p.x, p.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawNebulae(world, cam) {
    for (const neb of world.state.nebulae) {
      const p = project(neb.x, neb.y, cam);
      const r = neb.r * VIEW.cameraZoom;
      if (p.x < -r || p.x > view.width + r || p.y < -r || p.y > view.height + r) continue;
      const g = context.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(7, 10, 15, 0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(p.x, p.y, r, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawOrbitRings(world, cam) {
    context.strokeStyle = 'rgba(232, 226, 212, 0.07)';
    context.lineWidth = 1;
    const centre = project(0, 0, cam);
    for (const body of world.state.bodies) {
      context.beginPath();
      context.arc(centre.x, centre.y, body.orbitRadius * VIEW.cameraZoom, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawSun(world, cam) {
    const p = project(0, 0, cam);
    const r = SUN.radius * VIEW.cameraZoom;
    const glow = context.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 3.2);
    glow.addColorStop(0, 'rgba(224, 180, 92, 0.28)');
    glow.addColorStop(1, 'rgba(224, 180, 92, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = SUN.core;
    context.beginPath();
    context.arc(p.x, p.y, r, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(242, 212, 145, 0.55)';
    context.beginPath();
    context.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.55, 0, Math.PI * 2);
    context.fill();
  }

  /** Deterministic crater offsets for a body, from its name. */
  function craters(body) {
    let seed = 0;
    for (const ch of body.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const list = [];
    let a = seed;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 5; i += 1) {
      const ang = next() * Math.PI * 2;
      const dist = next() * 0.55;
      list.push({ dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, r: 0.08 + next() * 0.14 });
    }
    return list;
  }

  function drawBody(world, body, cam, labelsOn, elapsed) {
    const p = project(body.x, body.y, cam);
    const r = body.radius * VIEW.cameraZoom;
    if (p.x < -r - 200 || p.x > view.width + r + 200 || p.y < -r - 200 || p.y > view.height + r + 200) {
      // Still draw the label off-screen? No — skip entirely.
      return;
    }
    if (body.kind === 'station') {
      drawStation(p, r, elapsed);
    } else {
      // Body disc, shaded on one side by a darker offset circle.
      context.fillStyle = body.color;
      context.beginPath();
      context.arc(p.x, p.y, r, 0, Math.PI * 2);
      context.fill();
      context.save();
      context.beginPath();
      context.arc(p.x, p.y, r, 0, Math.PI * 2);
      context.clip();
      context.fillStyle = body.accent;
      context.globalAlpha = 0.55;
      context.beginPath();
      context.arc(p.x + r * 0.45, p.y + r * 0.35, r * 0.95, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      // Craters and surface marks.
      context.fillStyle = body.accent;
      for (const c of craters(body)) {
        context.globalAlpha = 0.5;
        context.beginPath();
        context.arc(p.x + c.dx * r, p.y + c.dy * r, c.r * r, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      // A thin atmosphere rim on the sunlit side.
      context.strokeStyle = 'rgba(232, 226, 212, 0.28)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(p.x, p.y, r - 1, Math.PI * 0.9, Math.PI * 1.7);
      context.stroke();
      context.restore();
      // Ferrum wears a ring.
      if (body.id === 'ferrum') {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(-0.42);
        context.strokeStyle = 'rgba(217, 164, 65, 0.5)';
        context.lineWidth = 3;
        context.beginPath();
        context.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
        context.stroke();
        context.strokeStyle = 'rgba(232, 226, 212, 0.25)';
        context.lineWidth = 1;
        context.beginPath();
        context.ellipse(0, 0, r * 1.95, r * 0.52, 0, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }
    }
    // Surveyed bodies get a small amber tick marker.
    if (body.surveyed) {
      context.fillStyle = PALETTE.amber;
      context.beginPath();
      context.arc(p.x + r * 0.75, p.y - r * 0.75, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#0a0e14';
      context.font = font(9, 700);
      context.textAlign = 'center';
      context.fillText('✓', p.x + r * 0.75, p.y - r * 0.75 + 3);
    }
    if (labelsOn) {
      text(body.name, p.x, p.y + r + 20, 12, PALETTE.inkDim, 'center', 600);
      text(body.blurb, p.x, p.y + r + 37, 11, PALETTE.inkFaint, 'center');
    }
  }

  function drawStation(p, r, elapsed) {
    // A small orbital station: hub, docking arms and two solar wings.
    context.fillStyle = '#c8c2b2';
    context.beginPath();
    context.arc(p.x, p.y, r * 0.42, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.amber;
    context.fillRect(p.x - r * 1.15, p.y - r * 0.14, r * 2.3, r * 0.28);
    context.fillStyle = '#3d4a55';
    context.fillRect(p.x - r * 1.05, p.y - r * 0.42, r * 0.7, r * 0.84);
    context.fillRect(p.x + r * 0.35, p.y - r * 0.42, r * 0.7, r * 0.84);
    context.fillStyle = '#e8e2d4';
    context.fillRect(p.x - r * 0.1, p.y - r * 1.05, r * 0.2, r * 0.6);
    // Blinking beacon.
    const blink = Math.sin(elapsed * 2.4) > 0;
    context.fillStyle = blink ? PALETTE.amber : 'rgba(217, 164, 65, 0.25)';
    context.beginPath();
    context.arc(p.x, p.y - r * 1.15, 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawShip(ship, cam, elapsed) {
    const p = project(ship.x, ship.y, cam);
    // Faint wake.
    if (ship.trail.length > 1) {
      context.strokeStyle = 'rgba(127, 181, 168, 0.28)';
      context.lineWidth = 1.5;
      context.beginPath();
      ship.trail.forEach((point, i) => {
        const tp = project(point.x, point.y, cam);
        if (i === 0) context.moveTo(tp.x, tp.y);
        else context.lineTo(tp.x, tp.y);
      });
      context.stroke();
    }
    context.save();
    context.translate(p.x, p.y);
    context.rotate(ship.angle + Math.PI / 2);
    // Engine flame while thrusting.
    if (ship.thrusting) {
      const flicker = 12 + Math.sin(elapsed * 42) * 4;
      context.fillStyle = 'rgba(217, 164, 65, 0.9)';
      context.beginPath();
      context.moveTo(-5, 12);
      context.lineTo(0, 12 + flicker + 8);
      context.lineTo(5, 12);
      context.closePath();
      context.fill();
    }
    // Hull: a slim survey dart.
    context.fillStyle = '#dfe3e6';
    context.beginPath();
    context.moveTo(0, -17);
    context.lineTo(9, 10);
    context.lineTo(4, 13);
    context.lineTo(-4, 13);
    context.lineTo(-9, 10);
    context.closePath();
    context.fill();
    context.fillStyle = '#8a949e';
    context.fillRect(-13, 4, 6, 3);
    context.fillRect(7, 4, 6, 3);
    context.fillStyle = PALETTE.amber;
    context.beginPath();
    context.arc(0, -6, 3.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawSurveyRing(ship, body, progress, cam) {
    const p = project(body.x, body.y, cam);
    const r = body.radius + 26;
    context.strokeStyle = 'rgba(232, 226, 212, 0.25)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(p.x, p.y, r, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = PALETTE.amber;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    context.stroke();
    text(`SURVEYING ${body.name} — ${Math.round(progress * 100)}%`, p.x, p.y - r - 12, 13, PALETTE.amber, 'center', 600);
  }

  function drawCompass(world, ship, cam) {
    const target = world.nearestUnsurveyed(ship.x, ship.y);
    if (!target) return;
    const dx = target.x - ship.x;
    const dy = target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const cx = view.width / 2;
    const cy = view.height / 2;
    const radius = Math.min(view.width, view.height) / 2 - 46;
    const ex = cx + Math.cos(ang) * radius;
    const ey = cy + Math.sin(ang) * radius;
    context.save();
    context.translate(ex, ey);
    context.rotate(ang);
    context.fillStyle = PALETTE.amber;
    context.beginPath();
    context.moveTo(14, 0);
    context.lineTo(-8, -8);
    context.lineTo(-8, 8);
    context.closePath();
    context.fill();
    context.restore();
    text(`${target.name}  ${Math.round(dist)}`, ex, ey + 26, 11, PALETTE.inkDim, 'center', 600);
  }

  // ---- interface drawing ---------------------------------------------------

  function bar(x, y, width, label, value, max, color, warnAt) {
    text(label, x, y + 11, 11, PALETTE.inkDim, 'left', 600);
    const bx = x + 64;
    context.fillStyle = 'rgba(232, 226, 212, 0.14)';
    context.fillRect(bx, y, width, 10);
    const frac = clamp(value / max, 0, 1);
    const low = warnAt !== undefined && value <= warnAt;
    context.fillStyle = low ? PALETTE.danger : color;
    context.fillRect(bx, y, width * frac, 10);
    text(`${Math.ceil(value)}`, bx + width + 8, y + 11, 11, low ? PALETTE.danger : PALETTE.ink, 'left', 600);
  }

  function drawHud(ship, world, log, missionTime, screen) {
    const pad = 20;
    // Top-left resource panel.
    const pw = 300;
    const ph = 108;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 1;
    context.beginPath();
    context.rect(pad, pad, pw, ph);
    context.fill();
    context.stroke();
    bar(pad + 14, pad + 16, 160, 'FUEL', ship.fuel, RULES.fuelMax, PALETTE.amber, 25);
    bar(pad + 14, pad + 40, 160, 'OXYGEN', ship.oxygen, RULES.oxygenMax, PALETTE.teal, 25);
    text('SAMPLES', pad + 14, pad + 76, 11, PALETTE.inkDim, 'left', 600);
    text(`${ship.samples} / 4 worlds`, pad + 78, pad + 76, 11, PALETTE.ink, 'left', 600);
    text(`OBJECTIVE  Survey ${RULES.samplesToWin} worlds, return to Meridian`, pad + 14, pad + 97, 11, PALETTE.inkFaint, 'left');

    // Top-right mission clock and speed.
    const mm = String(Math.floor(missionTime / 60)).padStart(2, '0');
    const ss = String(Math.floor(missionTime % 60)).padStart(2, '0');
    text(`T+${mm}:${ss}`, view.width - pad, pad + 16, 13, PALETTE.inkDim, 'right', 600);
    const speed = Math.round(Math.hypot(ship.vx, ship.vy));
    text(`VEL ${speed} m/s`, view.width - pad, pad + 36, 11, PALETTE.inkFaint, 'right');
    if (ship.outOfFuel) text('OUT OF FUEL — DRIFTING', view.width - pad, pad + 58, 11, PALETTE.danger, 'right', 700);

    drawLogPanel(log);
    drawMinimap(world, ship);
  }

  function drawLogPanel(log) {
    const entries = log.recent(6);
    const pw = 300;
    const x = view.width - pw - 20;
    const y = 96;
    // Lay out each entry on as many lines as its text needs, so a long
    // discovery never prints over the entry below it.
    context.font = font(11);
    const rows = entries.map((entry) => ({
      entry,
      lines: wrapText(context, entry.text, pw - 84),
    }));
    const lineH = 14;
    const entryGap = 7;
    let ph = 32;
    for (const row of rows) ph += row.lines.length * lineH + entryGap;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelBorder;
    context.beginPath();
    context.rect(x, y, pw, ph);
    context.fill();
    context.stroke();
    text('EXPLORATION LOG', x + 12, y + 20, 11, PALETTE.amber, 'left', 700);
    let ey = y + 40;
    for (const row of rows) {
      const { entry, lines } = row;
      const marker = entry.kind === 'find' ? '◆' : entry.kind === 'warn' ? '▲' : '·';
      const color = entry.kind === 'find' ? PALETTE.amber : entry.kind === 'warn' ? PALETTE.danger : PALETTE.inkDim;
      context.fillStyle = color;
      context.textAlign = 'left';
      context.fillText(marker, x + 12, ey);
      context.fillStyle = PALETTE.inkFaint;
      context.fillText(entry.time, x + 26, ey);
      context.fillStyle = PALETTE.ink;
      lines.forEach((line, i) => {
        context.fillText(line, x + 76, ey + i * lineH);
      });
      ey += lines.length * lineH + entryGap;
    }
  }

  function drawMinimap(world, ship) {
    const size = 150;
    const x = view.width - size - 20;
    const y = view.height - size - 20;
    const scale = size / 2 / (VIEW.worldRadius + 120);
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelBorder;
    context.beginPath();
    context.rect(x, y, size, size);
    context.fill();
    context.stroke();
    const cx = x + size / 2;
    const cy = y + size / 2;
    context.fillStyle = SUN.core;
    context.beginPath();
    context.arc(cx, cy, 3, 0, Math.PI * 2);
    context.fill();
    for (const body of world.state.bodies) {
      context.fillStyle = body.surveyed ? PALETTE.amber : body.color;
      context.beginPath();
      context.arc(cx + body.x * scale, cy + body.y * scale, body.kind === 'station' ? 3 : 4, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(cx + ship.x * scale, cy + ship.y * scale, 2.5, 0, Math.PI * 2);
    context.fill();
    text('HALCYON SYSTEM', x + 8, y + 14, 10, PALETTE.inkFaint, 'left', 600);
  }

  function drawPrompt(promptText) {
    if (!promptText) return;
    const w = context.measureText(promptText).width + 44;
    const x = (view.width - w) / 2;
    const y = view.height - 64;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelBorder;
    context.beginPath();
    context.rect(x, y, w, 34);
    context.fill();
    context.stroke();
    text(promptText, view.width / 2, y + 22, 13, PALETTE.amber, 'center', 600);
  }

  function drawHelpLine() {
    text('W thrust · A D turn · S brake · E survey / dock · M labels · P pause · R restart', view.width / 2, view.height - 18, 11, PALETTE.inkFaint, 'center');
  }

  // ---- screens ---------------------------------------------------------------

  function dim() {
    context.fillStyle = 'rgba(7, 10, 15, 0.62)';
    context.fillRect(0, 0, view.width, view.height);
  }

  function drawTitle(world) {
    dim();
    const cx = view.width / 2;
    text(`HALCYON SYSTEM  ·  SURVEY VESSEL “${SHIP_NAME}”`, cx, 168, 13, PALETTE.amber, 'center', 600);
    text(GAME_TITLE, cx, 248, 64, PALETTE.ink, 'center', 300, SERIF_STACK);
    text(GAME_SUBTITLE, cx, 284, 17, PALETTE.inkDim, 'center', 400, SERIF_STACK);
    context.strokeStyle = 'rgba(217, 164, 65, 0.6)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(cx - 180, 316);
    context.lineTo(cx + 180, 316);
    context.stroke();
    text('Chart four worlds. Bring back three samples. Mind your fuel and your air.', cx, 356, 15, PALETTE.ink, 'center');
    text('Fuel burns when you thrust. Oxygen always runs down. Meridian Station refills', cx, 382, 13, PALETTE.inkDim, 'center');
    text('both; the depot at Ferrum refills fuel only.', cx, 404, 13, PALETTE.inkDim, 'center');
    const rows = [
      ['W / ↑', 'main engine'],
      ['A D / ← →', 'turn the ship'],
      ['S / ↓', 'brake'],
      ['E or click', 'survey a world · dock at a station'],
    ];
    rows.forEach((row, i) => {
      const y = 452 + i * 26;
      text(row[0], cx - 190, y, 13, PALETTE.amber, 'left', 600);
      text(row[1], cx - 110, y, 13, PALETTE.inkDim, 'left');
    });
    text('PRESS ENTER OR CLICK TO LAUNCH', cx, 592, 15, PALETTE.amber, 'center', 700);
    text('A complete mission takes about four minutes. There is no sound; space is quiet.', cx, 626, 12, PALETTE.inkFaint, 'center');
  }

  function drawPaused() {
    dim();
    const cx = view.width / 2;
    text('PAUSED', cx, 360, 44, PALETTE.ink, 'center', 300, SERIF_STACK);
    text('The system waits for you. Press P to resume.', cx, 400, 14, PALETTE.inkDim, 'center');
  }

  function drawEnd(title, lines, prompt, accent) {
    dim();
    const cx = view.width / 2;
    text(title, cx, 240, 48, PALETTE.ink, 'center', 300, SERIF_STACK);
    context.strokeStyle = accent;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(cx - 150, 272);
    context.lineTo(cx + 150, 272);
    context.stroke();
    lines.forEach((line, i) => {
      text(line, cx, 316 + i * 28, 15, i === 0 ? accent : PALETTE.inkDim, 'center', i === 0 ? 600 : 400);
    });
    text(prompt, cx, 316 + lines.length * 28 + 36, 15, PALETTE.amber, 'center', 700);
  }

  // ---- main entry ------------------------------------------------------------

  /**
   * Paint one frame. `frame` carries everything the renderer needs:
   * world, ship, log, screen, mission time, survey progress, the current
   * interaction prompt, and whether map labels are on.
   */
  function draw(frame) {
    const { world, ship, log, screen, missionTime, survey, prompt, labelsOn, endLines, endTitle } = frame;
    const cam = { x: ship.x, y: ship.y };
    context.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    context.fillStyle = PALETTE.spaceDeep;
    context.fillRect(0, 0, view.width, view.height);

    // The title screen watches the system drift from a vantage point that
    // keeps the sun and the station out of the title text: up and to the left.
    const camera = screen === SCREEN_TITLE ? { x: 380, y: 330 } : cam;
    drawNebulae(world, camera);
    drawStars(world, camera);
    drawOrbitRings(world, camera);
    drawSun(world, camera);
    for (const body of world.state.bodies) drawBody(world, body, camera, labelsOn || screen === SCREEN_TITLE, world.state.elapsed);
    if (screen !== SCREEN_TITLE) {
      drawShip(ship, camera, world.state.elapsed);
      if (survey) drawSurveyRing(ship, survey.body, survey.progress, camera);
      drawCompass(world, ship, camera);
    }

    if (screen === SCREEN_TITLE) {
      drawTitle(world);
    } else if (screen === SCREEN_PLAY) {
      drawHud(ship, world, log, missionTime, screen);
      drawPrompt(prompt);
      drawHelpLine();
    } else if (screen === SCREEN_PAUSED) {
      drawHud(ship, world, log, missionTime, screen);
      drawPaused();
    } else if (screen === SCREEN_WON) {
      drawHud(ship, world, log, missionTime, screen);
      drawEnd(endTitle, endLines, 'Press R to fly again', PALETTE.amber);
    } else if (screen === SCREEN_LOST) {
      drawHud(ship, world, log, missionTime, screen);
      drawEnd(endTitle, endLines, 'Press R to try again', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
