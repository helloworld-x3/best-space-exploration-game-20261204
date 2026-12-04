// Starlight Survey — shared constants, palette and the star-system layout.
// One clear job: the numbers and names every other module reads. Nothing here
// draws, moves or listens; it only describes the mission.

export const GAME_TITLE = 'STARLIGHT SURVEY';
export const GAME_SUBTITLE = 'a deep-space cartography mission';
export const SHIP_NAME = 'KESTREL';

// The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate.
export const STEP = 1 / 60;

// Canvas and camera.
export const VIEW = {
  width: 1280,
  height: 800,
  worldRadius: 2600,
  cameraZoom: 1,
};

// Restrained deep-space palette: near-black blue-charcoal, warm off-white ink,
// one muted amber accent and one pale teal for ice. No purple, no rainbow glow.
export const PALETTE = {
  space: '#0a0e14',
  spaceDeep: '#070a0f',
  ink: '#e8e2d4',
  inkDim: '#9aa3ad',
  inkFaint: '#5d6670',
  amber: '#d9a441',
  amberSoft: '#b98a35',
  teal: '#7fb5a8',
  tealDim: '#4d7a70',
  rust: '#b06a3f',
  green: '#8fae6b',
  danger: '#c65b45',
  panel: 'rgba(12, 17, 24, 0.82)',
  panelBorder: 'rgba(232, 226, 212, 0.16)',
};

// Mission rules.
export const RULES = {
  fuelMax: 100,
  oxygenMax: 100,
  thrustBurn: 5.5, // fuel per second while the main engine fires
  oxygenDrain: 0.45, // oxygen per second, always ticking
  oxygenDrainDrift: 1.6, // oxygen per second once the tanks are dry
  thrustAccel: 150, // px per second squared
  turnRate: 2.7, // radians per second
  brakeStrength: 0.9, // fraction of velocity removed per second while braking
  drag: 0.02, // gentle space drag so the ship settles
  surveyRange: 46, // extra px beyond a body's radius to start a survey
  surveyMaxSpeed: 70, // must be drifting this slowly to survey
  surveySeconds: 2.4,
  dockRange: 60,
  dockMaxSpeed: 80,
  samplesToWin: 3,
};

// The five worlds of the Halcyon system, plus the home station.
// orbitRadius: distance from the sun. angle: starting orbit angle (radians).
// speed: orbit speed (radians per second). radius: body radius in px.
export const BODIES = [
  {
    id: 'meridian',
    name: 'MERIDIAN STATION',
    kind: 'station',
    orbitRadius: 560,
    angle: 1.9, // parked up and to the left, clear of the title screen's text
    speed: 0.012,
    radius: 26,
    color: '#d9a441',
    accent: '#8a6a2a',
    blurb: 'Home port. Refuel and life support here.',
    discovery: 'Docked at Meridian Station. Tanks full, crew rested.',
  },
  {
    id: 'vesta',
    name: 'VESTA',
    kind: 'planet',
    orbitRadius: 980,
    angle: 2.4,
    speed: 0.009,
    radius: 58,
    color: '#c98a4b',
    accent: '#7d4f26',
    blurb: 'A rust-red desert world, scarred by old riverbeds.',
    discovery: 'Dry riverbeds and wind-carved mesas — Vesta once held water.',
  },
  {
    id: 'glaciem',
    name: 'GLACIEM',
    kind: 'moon',
    orbitRadius: 1360,
    angle: 4.1,
    speed: 0.007,
    radius: 44,
    color: '#a8c8bd',
    accent: '#5d8578',
    blurb: 'An ice moon, its frozen sea cracked like glass.',
    discovery: 'A frozen methane sea under cracked ice — Glaciem hides a deep ocean.',
  },
  {
    id: 'ferrum',
    name: 'FERRUM',
    kind: 'planet',
    orbitRadius: 1780,
    angle: 5.5,
    speed: 0.005,
    radius: 66,
    color: '#b06a3f',
    accent: '#6e3f22',
    blurb: 'A ringed giant with a lonely fuel depot in orbit.',
    discovery: 'Ferrum’s rings are ice and iron dust. Depot tanks still hold fuel.',
    depot: true,
  },
  {
    id: 'aurelia',
    name: 'AURELIA',
    kind: 'planet',
    orbitRadius: 2240,
    angle: 1.2,
    speed: 0.004,
    radius: 74,
    color: '#8fae6b',
    accent: '#4d6b38',
    blurb: 'The far green world, clouds drifting over dark seas.',
    discovery: 'Clouds over dark seas — Aurelia smells of rain, impossibly far from home.',
  },
];

// The sun at the middle of the map.
export const SUN = { radius: 110, color: '#e0b45c', core: '#f2d491' };

// Key bindings shown on the title screen and the help line.
export const CONTROLS = [
  ['W / ↑', 'main engine'],
  ['A D / ← →', 'turn the ship'],
  ['S / ↓', 'brake'],
  ['E or click', 'survey / dock'],
  ['M', 'toggle map labels'],
  ['R', 'restart'],
  ['P', 'pause'],
];
