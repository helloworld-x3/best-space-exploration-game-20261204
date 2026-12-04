// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The mission
// moves between five screens: title, play, paused, won and lost.
//
// ?shot=start|play|survey|end stages that scene for a screenshot instead of
// running the loop: it sets the world to that moment, paints it twice and
// sets window.__shotReady. The staged scenes are the real game state, set
// by hand so the frame shows the mission at its best.
import { RULES, STEP } from './config.js';
import { createWorld } from './world.js';
import { createShip } from './ship.js';
import { createLog } from './log.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_LABELS, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { SCREEN_LOST, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, createRenderer } from './render.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const shipApi = createShip();
const ship = shipApi.ship;
const log = createLog();
const renderer = createRenderer(canvas);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let missionTime = 0;
let survey = null; // { body, progress } while a survey runs
let labelsOn = true;
let endTitle = '';
let endLines = [];
let accumulator = 0;
let last = performance.now();

function announce(message) {
  status.textContent = message;
}

function homeStation() {
  return world.bodyById('meridian');
}

function resetMission() {
  world.reset();
  const home = homeStation();
  shipApi.reset(home.x, home.y);
  log.clear();
  missionTime = 0;
  survey = null;
  log.info('Launched from Meridian Station. Survey 3 worlds, then come home.', 0);
  log.info('Fuel burns on thrust. Oxygen always runs down.', 0);
}

function startGame() {
  resetMission();
  screen = SCREEN_PLAY;
  announce('Playing. Survey three worlds and return to Meridian Station.');
}

function winGame() {
  screen = SCREEN_WON;
  endTitle = 'MISSION COMPLETE';
  const mm = String(Math.floor(missionTime / 60)).padStart(2, '0');
  const ss = String(Math.floor(missionTime % 60)).padStart(2, '0');
  endLines = [
    `${ship.samples} samples charted in ${mm}:${ss} — ${Math.round(ship.distanceFlown)} km flown`,
    `Log: ${log.summary()}.`,
    'The Kestrel is home. The Halcyon system has a map now.',
    '',
    ...log.recent(3).map((e) => `${e.time}  ${e.text}`),
  ];
  log.find('Mission complete. All samples secured aboard the Kestrel.', missionTime);
  announce(`Mission complete. ${ship.samples} samples in ${mm} minutes ${ss} seconds.`);
}

function loseGame(reason) {
  screen = SCREEN_LOST;
  endTitle = 'SIGNAL LOST';
  endLines = [
    reason,
    `${ship.samples} sample${ship.samples === 1 ? '' : 's'} charted over ${Math.round(ship.distanceFlown)} km flown.`,
    'The system keeps its secrets a little longer.',
  ];
  announce(`Mission failed. ${reason}`);
}

function dockAt(body) {
  if (body.kind === 'station') {
    shipApi.refuelFull();
    log.find(`Docked at ${body.name}. Fuel and oxygen refilled.`, missionTime);
    announce('Docked at Meridian Station. Tanks full.');
    if (ship.samples >= RULES.samplesToWin) winGame();
  } else if (body.depot) {
    shipApi.refuelOnly();
    log.info(`Topped up fuel at the ${body.name} depot. Oxygen unchanged.`, missionTime);
    announce('Fuel topped up at the Ferrum depot.');
  }
}

function beginSurvey(body) {
  survey = { body, progress: 0 };
  announce(`Surveying ${body.name}. Hold position.`);
}

function finishSurvey(body) {
  body.surveyed = true;
  shipApi.addSample();
  survey = null;
  log.find(body.discovery, missionTime);
  announce(`Surveyed ${body.name}. Sample ${ship.samples} secured.`);
  if (ship.samples >= RULES.samplesToWin) {
    log.info('Objective met — return to Meridian Station to complete the mission.', missionTime);
  }
}

/** The one-line prompt shown above the help line, or '' when nothing is near. */
function currentPrompt() {
  if (survey) return `SURVEYING ${survey.body.name} — hold still…`;
  const hit = world.interactable(ship);
  if (!hit) return '';
  if (hit.action === 'dock') {
    return hit.body.kind === 'station'
      ? 'E — DOCK AT MERIDIAN STATION'
      : 'E — REFUEL AT THE FERRUM DEPOT';
  }
  return `E — SURVEY ${hit.body.name}`;
}

function tryInteract() {
  if (survey) return;
  const hit = world.interactable(ship);
  if (!hit) return;
  if (hit.action === 'dock') dockAt(hit.body);
  else beginSurvey(hit.body);
}

/** A click on a body the ship can reach surveys or docks; elsewhere it does nothing. */
function handleClick(click) {
  if (!click || screen !== SCREEN_PLAY) return;
  // The canvas fills the window, so click pixels are view pixels: the camera
  // sits on the ship, and the view centre is the middle of the window.
  const wx = click.x - window.innerWidth / 2 + ship.x;
  const wy = click.y - window.innerHeight / 2 + ship.y;
  const { body, gap } = world.nearestBody(wx, wy);
  if (!body || gap > body.radius + RULES.surveyRange + 30) return;
  if (world.canDock(body, ship)) dockAt(body);
  else if (world.canSurvey(body, ship)) beginSurvey(body);
}

function handleActions() {
  const actions = input.takeActions();
  const click = input.takeClick();
  if (actions & ACTION_LABELS) labelsOn = !labelsOn;
  if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
    startGame();
    return;
  }
  if (screen === SCREEN_TITLE) {
    if (actions & ACTION_CONFIRM) startGame();
    return;
  }
  if (screen === SCREEN_WON || screen === SCREEN_LOST) {
    if (actions & ACTION_CONFIRM) startGame();
    return;
  }
  if (actions & ACTION_PAUSE) {
    screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
    announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  if (actions & ACTION_INTERACT) tryInteract();
  if (click) handleClick(click);
}

function step(dt) {
  if (screen === SCREEN_TITLE) {
    world.step(dt);
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  missionTime += dt;
  world.step(dt);
  shipApi.step(dt, input.held());

  if (survey) {
    // A survey needs the ship to hold still; drifting off cancels it.
    const inRange = world.canSurvey(survey.body, ship);
    if (!inRange) {
      log.warn(`Survey of ${survey.body.name} interrupted — hold position.`, missionTime);
      survey = null;
    } else {
      survey.progress += dt / RULES.surveySeconds;
      if (survey.progress >= 1) finishSurvey(survey.body);
    }
  }

  if (ship.oxygen <= 0) {
    loseGame('Life support failed. The Kestrel went quiet among the stars.');
  } else if (ship.outOfFuel && ship.oxygen <= 12 && Math.floor(missionTime) % 10 === 0) {
    // A single warning as the air runs thin on a dead ship.
    log.warn('Out of fuel. Oxygen nearly gone — this is the end of the road.', missionTime);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  accumulator += Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  handleActions();
  while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
    step(STEP);
    accumulator -= STEP;
  }
  if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
  renderer.draw({
    world,
    ship,
    log,
    screen,
    missionTime,
    survey,
    prompt: screen === SCREEN_PLAY ? currentPrompt() : '',
    labelsOn,
    endTitle,
    endLines,
  });
}

// ---- screenshot staging -----------------------------------------------------

function stageShot(name) {
  resetMission();
  const home = homeStation();
  if (name === 'start') {
    screen = SCREEN_TITLE;
  } else if (name === 'play') {
    // Mid-flight toward Vesta: one world surveyed, tanks part-used, log alive.
    const vesta = world.bodyById('vesta');
    vesta.surveyed = true;
    ship.samples = 1;
    ship.fuel = 62;
    ship.oxygen = 78;
    ship.x = vesta.x - 260;
    ship.y = vesta.y - 180;
    ship.vx = 42;
    ship.vy = 26;
    ship.angle = Math.atan2(180, 260);
    missionTime = 96;
    log.find(vesta.discovery, 41);
    log.info('Plotting a course for Glaciem — ice moon, frozen sea below.', 88);
    log.info('Fuel at 62%. The depot at Ferrum is the long way round.', 95);
    screen = SCREEN_PLAY;
  } else if (name === 'survey') {
    // Parked at Glaciem mid-survey, ring half drawn, log full of findings.
    const vesta = world.bodyById('vesta');
    const glaciem = world.bodyById('glaciem');
    vesta.surveyed = true;
    ship.samples = 1;
    ship.fuel = 48;
    ship.oxygen = 66;
    ship.x = glaciem.x;
    ship.y = glaciem.y + glaciem.radius + 62;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    missionTime = 187;
    survey = { body: glaciem, progress: 0.55 };
    log.find(vesta.discovery, 41);
    log.info('Glaciem in sight. Ice fields cracked like old glass.', 172);
    log.info('Holding position for the survey sweep.', 181);
    screen = SCREEN_PLAY;
  } else if (name === 'end') {
    // Mission complete: three worlds charted, back home at Meridian.
    const vesta = world.bodyById('vesta');
    const glaciem = world.bodyById('glaciem');
    const aurelia = world.bodyById('aurelia');
    vesta.surveyed = true;
    glaciem.surveyed = true;
    aurelia.surveyed = true;
    ship.samples = 3;
    ship.fuel = 100;
    ship.oxygen = 100;
    ship.x = home.x + 70;
    ship.y = home.y + 40;
    missionTime = 238;
    log.find(vesta.discovery, 41);
    log.find(glaciem.discovery, 132);
    log.find(aurelia.discovery, 201);
    screen = SCREEN_WON;
    endTitle = 'MISSION COMPLETE';
    endLines = [
      '3 samples charted in 03:58',
      'The Kestrel is home. The Halcyon system has a map now.',
      '',
      'T+00:41  Dry riverbeds and wind-carved mesas — Vesta once held water.',
      'T+02:12  A frozen methane sea under cracked ice — Glaciem hides a deep ocean.',
      'T+03:21  Clouds over dark seas — Aurelia smells of rain, impossibly far from home.',
    ];
  } else {
    screen = SCREEN_TITLE;
  }
  let painted = 0;
  function paint() {
    renderer.draw({
      world,
      ship,
      log,
      screen,
      missionTime,
      survey,
      prompt: screen === SCREEN_PLAY ? currentPrompt() : '',
      labelsOn,
      endTitle,
      endLines,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// Leaving the tab pauses a running game rather than letting oxygen run out unseen.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === SCREEN_PLAY) {
    screen = SCREEN_PAUSED;
    announce('Paused.');
  }
});

if (shot) stageShot(shot);
else {
  announce('Starlight Survey. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

// A small read-only handle for automated play-testing: the test script reads
// the ship's position to confirm the keys really move it. Nothing in the
// game writes through this handle.
window.__starlight = {
  ship,
  world,
  log,
  get screen() {
    return screen;
  },
  get missionTime() {
    return missionTime;
  },
};
