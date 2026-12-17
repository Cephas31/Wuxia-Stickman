import { FighterStyle, MoveSpec, Vec2 } from './types';

export const VIEWPORT_W = 1280;
export const VIEWPORT_H = 720;
export const FLOOR_Y = 515;
export const LEFT_EDGE = 75;
export const RIGHT_EDGE = 2485;
export const HOLD_SECONDS = 0.34;
export const MAX_HP = 350;
export const ROUND_SECONDS = 120;
export const SPECIAL_REFILL_SECONDS = 60;
export const RETREAT_MIN_GAP = 205;
export const RETREAT_REENGAGE_DELAY = 0.85;

export const ARENAS = [
  { id: 0, name: 'Cloud Temple', image: '/art/arena0.jpg', petalColor: '#d98f4e' },
  { id: 1, name: 'Blossom Courtyard', image: '/art/arena1.jpg', petalColor: '#e2889b' },
  { id: 2, name: 'Silver Lake', image: '/art/arena2.jpg', petalColor: '#9dbdc7' },
] as const;

export const MODE_NAMES = ['Sparring', 'Practice', 'Watch AI', 'Tournament', 'Survival'] as const;

export const FIGHTER_STYLES: FighterStyle[] = [
  {
    id: 0,
    name: 'The Mountain',
    title: 'Iron Root',
    gender: 'male',
    color: '#1b262e',
    rimColor: '#6d96ab',
    sashColor: '#d99b26',
    headbandColor: '#c44d2d',
    auraColor: '#e5b75a',
    heightScale: 1.13,
    torsoScale: 1.38,
    limbScale: 1.36,
    power: 1.17,
    speed: 0.87,
    defense: 0.88,
    special: 1.12,
    description: 'Towering powerhouse with heavy muscular strikes, iron stances, and ground-cracking finishers.',
    specialNames: ['Iron Barrage', 'Boulder Cleave', 'Mountain Collapse'],
  },
  {
    id: 1,
    name: 'The Crane',
    title: 'Garnet Swallow · Sky Gale',
    gender: 'female',
    color: '#7d182d',
    rimColor: '#ea7f94',
    sashColor: '#f2d07d',
    headbandColor: '#f7ead2',
    auraColor: '#eb7a92',
    heightScale: 1.13,
    torsoScale: 1.15,
    limbScale: 1.15,
    power: 0.94,
    speed: 1.14,
    defense: 1.0,
    special: 1.04,
    description: 'Agile Wuxia heroine in a split garnet cheongsam with acrobatic kicks and her Double-Air Switch.',
    specialNames: ['Double-Air Switch', 'Sky-Rider Blitz', 'Nine-Heavens Tempest'],
  },
  {
    id: 2,
    name: 'The Tiger',
    title: 'Crimson Fang',
    gender: 'male',
    color: '#8c2317',
    rimColor: '#eb8263',
    sashColor: '#f05a28',
    headbandColor: '#f7c143',
    auraColor: '#ff7048',
    heightScale: 1.03,
    torsoScale: 1.1,
    limbScale: 1.1,
    power: 1.1,
    speed: 1.03,
    defense: 1.06,
    special: 1.06,
    description: 'Relentless pressure combos and ferocious close-range palm blasts.',
    specialNames: ['Crimson Flurry', 'Tiger Pounce', 'Raging Fang Rush'],
  },
  {
    id: 3,
    name: 'The Shadow',
    title: 'Mist Blade',
    gender: 'male',
    color: '#281e36',
    rimColor: '#a684d4',
    sashColor: '#4ad6c0',
    headbandColor: '#9f74e8',
    auraColor: '#b084ff',
    heightScale: 0.9,
    torsoScale: 0.86,
    limbScale: 0.83,
    power: 0.92,
    speed: 1.2,
    defense: 1.02,
    special: 0.95,
    description: 'Lean, razor-fast shinobi with back kicks, flash cross-ups, and Eclipse Execution.',
    specialNames: ['Mist Strike', 'Shadow Cross-Up', 'Eclipse Execution'],
  },
];

export const MOVES: MoveSpec[] = [
  { id: 0, name: 'Jab', limb: 'hand', duration: 0.2, power: 6, cost: 3, reaction: 'head', push: 110 },
  { id: 1, name: 'Cross', limb: 'hand', duration: 0.23, power: 9, cost: 5, reaction: 'stagger', push: 155, rear: true },
  { id: 2, name: 'Hook', limb: 'hand', duration: 0.26, power: 11, cost: 6, reaction: 'twist', push: 145 },
  { id: 3, name: 'Front Kick', limb: 'foot', duration: 0.28, power: 12, cost: 8, reaction: 'body', push: 185 },
  { id: 4, name: 'Roundhouse', limb: 'foot', duration: 0.31, power: 14, cost: 10, reaction: 'twist', push: 215, rear: true },
  { id: 5, name: 'Side Kick', limb: 'foot', duration: 0.32, power: 15, cost: 11, reaction: 'stagger', push: 235 },
  { id: 6, name: 'Uppercut', limb: 'hand', duration: 0.33, power: 13, cost: 14, reaction: 'launch', push: 130 },
  { id: 7, name: 'Palm Strike', limb: 'hand', duration: 0.3, power: 12, cost: 13, reaction: 'stagger', push: 345 },
  { id: 8, name: 'Sweep', limb: 'foot', duration: 0.38, power: 10, cost: 14, reaction: 'fall', push: 180 },
  { id: 9, name: 'Flying Kick', limb: 'foot', duration: 0.36, power: 16, cost: 15, reaction: 'launch', push: 295 },
  { id: 10, name: 'Low Body Punch', limb: 'hand', duration: 0.27, power: 9, cost: 5, reaction: 'body', push: 150 },
  { id: 11, name: 'Rising Knee Finisher', limb: 'foot', duration: 0.44, power: 27, cost: 0, reaction: 'launch', push: 610, isKnee: true },
  { id: 12, name: 'High Crescent Kick', limb: 'foot', duration: 0.4, power: 16, cost: 13, reaction: 'twist', push: 310 },
  { id: 13, name: 'Wuxia Sky-Rider Kick', limb: 'foot', duration: 0.68, power: 24, cost: 22, reaction: 'launch', push: 470 },
  { id: 14, name: 'Driving Elbow', limb: 'hand', duration: 0.27, power: 13, cost: 9, reaction: 'body', push: 195, isElbow: true },
  { id: 15, name: 'Twin Dragon Palms', limb: 'hand', duration: 0.38, power: 25, cost: 16, reaction: 'launch', push: 520 },
  { id: 16, name: 'Spinning Heel Finisher', limb: 'foot', duration: 0.48, power: 24, cost: 16, reaction: 'launch', push: 570 },
  { id: 17, name: 'Heavenly Axe Descent', limb: 'foot', duration: 0.6, power: 32, cost: 20, reaction: 'fall', push: 150 },
  { id: 18, name: 'Back Kick', limb: 'foot', duration: 0.33, power: 15, cost: 10, reaction: 'stagger', push: 330, isBackAttack: true },
  { id: 19, name: 'Face Kick', limb: 'foot', duration: 0.33, power: 16, cost: 10, reaction: 'head', push: 335, rear: true },
  { id: 20, name: 'Rising Ascent Kick', limb: 'foot', duration: 0.2, power: 11, cost: 8, reaction: 'body', push: 75 },
  { id: 21, name: 'Air Face Kick L', limb: 'foot', duration: 0.14, power: 9, cost: 3, reaction: 'head', push: 55 },
  { id: 22, name: 'Air Face Kick R', limb: 'foot', duration: 0.14, power: 9, cost: 3, reaction: 'head', push: 55, rear: true },
  { id: 23, name: 'Air Tempest Kick', limb: 'foot', duration: 0.21, power: 16, cost: 5, reaction: 'launch', push: 360, rear: true },
  { id: 24, name: 'Shoulder Barge', limb: 'hand', duration: 0.26, power: 10, cost: 5, reaction: 'stagger', push: 215 },
  { id: 25, name: 'Iron Haymaker', limb: 'hand', duration: 0.29, power: 13, cost: 7, reaction: 'twist', push: 235, rear: true },
  { id: 26, name: 'Crane Whip', limb: 'hand', duration: 0.19, power: 7, cost: 3, reaction: 'head', push: 105 },
  { id: 27, name: 'Swallow Crescent', limb: 'foot', duration: 0.27, power: 13, cost: 8, reaction: 'twist', push: 180 },
  { id: 28, name: 'Tiger Claw', limb: 'hand', duration: 0.2, power: 8, cost: 4, reaction: 'head', push: 120 },
  { id: 29, name: 'Fang Hook', limb: 'hand', duration: 0.23, power: 11, cost: 6, reaction: 'twist', push: 165, rear: true },
  { id: 30, name: 'Mist Thrust', limb: 'hand', duration: 0.17, power: 6, cost: 3, reaction: 'head', push: 95 },
  { id: 31, name: 'Eclipse Snap Kick', limb: 'foot', duration: 0.24, power: 11, cost: 7, reaction: 'head', push: 155 },
  { id: 32, name: 'Dash Belly Punch', limb: 'hand', duration: 0.25, power: 12, cost: 0, reaction: 'body', push: 85 },
  { id: 33, name: 'Crushing Rush Punch', limb: 'hand', duration: 0.27, power: 16, cost: 0, reaction: 'body', push: 95, rear: true },
  { id: 34, name: 'Rapid Punch L', limb: 'hand', duration: 0.092, power: 4, cost: 0, reaction: 'body', push: 22 },
  { id: 35, name: 'Rapid Punch R', limb: 'hand', duration: 0.092, power: 4, cost: 0, reaction: 'body', push: 22, rear: true },
  { id: 36, name: 'Mountain Back Slam', limb: 'hand', duration: 0.48, power: 38, cost: 0, reaction: 'fall', push: 150 },
  { id: 37, name: 'Sweeping Shin Whip', limb: 'foot', duration: 0.23, power: 9, cost: 5, reaction: 'stagger', push: 115, rear: true },
  { id: 38, name: 'Knee-to-Face Kick', limb: 'foot', duration: 0.33, power: 16, cost: 10, reaction: 'launch', push: 260 },
  { id: 39, name: 'Jade Swan Flick', limb: 'hand', duration: 0.145, power: 7, cost: 3, reaction: 'head', push: 65 },
  { id: 40, name: 'Lotus Gut Palm', limb: 'hand', duration: 0.155, power: 8, cost: 3, reaction: 'body', push: 70, rear: true },
  { id: 41, name: 'Silk Thread Palm', limb: 'hand', duration: 0.155, power: 8, cost: 3, reaction: 'body', push: 75 },
  { id: 42, name: 'Swallow Sky Uppercut', limb: 'hand', duration: 0.25, power: 14, cost: 8, reaction: 'launch', push: 185, rear: true },
  { id: 43, name: 'High Split Axe Kick', limb: 'foot', duration: 0.29, power: 14, cost: 8, reaction: 'body', push: 155 },
  { id: 44, name: 'Sky Spring Kick', limb: 'foot', duration: 0.22, power: 16, cost: 0, reaction: 'body', push: 60 },
  { id: 45, name: 'Reverse Swallow Kick', limb: 'foot', duration: 0.24, power: 22, cost: 0, reaction: 'head', push: 65, rear: true },
  { id: 46, name: 'Falling Crane Heel', limb: 'foot', duration: 0.34, power: 40, cost: 0, reaction: 'fall', push: 280 },
];

// Per-style alternating basic combo chains
export const STYLE_BASIC_COMBOS: Record<number, { punch: number[]; kick: number[] }> = {
  0: { punch: [24, 25, 14, 19], kick: [3, 4, 5, 19] },         // Mountain: Shoulder Barge -> Iron Haymaker -> Elbow -> Face Kick
  1: { punch: [39, 40, 41, 42], kick: [27, 37, 43, 19, 38] },  // Crane: Jade Swan -> Lotus Palm -> Silk Palm -> Uppercut / Swallow Crescent -> Shin Whip -> Split Axe -> Face Kick -> Knee-to-Face
  2: { punch: [28, 29, 2, 19], kick: [3, 4, 5, 19] },          // Tiger: Tiger Claw -> Fang Hook -> Hook -> Face Kick
  3: { punch: [30, 1, 14, 19], kick: [31, 4, 5, 19] },         // Shadow: Mist Thrust -> Cross -> Elbow -> Face Kick / Eclipse Snap
};

// Per-style sequences: [Special, Super1, Super2]
export const STYLE_SPECIAL_SEQUENCES: Record<number, [number[], number[], number[]]> = {
  0: [
    // Mountain Special (Iron Barrage): Dash Belly Punch -> Rush Heavy Punch -> 12 Alternating Rapid Punches -> Brutal Back Slam
    [32, 33, 34, 35, 34, 35, 34, 35, 34, 35, 34, 35, 34, 35, 36],
    [24, 14, 6, 36],         // Mountain Super1: Boulder Cleave
    [32, 18, 15, 36],        // Mountain Super2: Mountain Collapse
  ],
  1: [
    [39, 11, 44, 45, 46],    // Crane Special: Double-Air Switch (flick -> knee launch -> bounce off rival -> cross-over reverse kick -> diving heel slam)
    [11, 9, 13, 16],         // Crane Super1: Sky-Rider Blitz
    [6, 9, 12, 4, 13],       // Crane Super2: Nine-Heavens Tempest
  ],
  2: [
    [28, 29, 34, 35, 34, 35, 6, 15], // Tiger Special: Crimson Flurry (claw rush + uppercut + twin palm blast)
    [0, 1, 14, 2, 11],               // Tiger Super1: Tiger Pounce
    [10, 1, 2, 6, 15],               // Tiger Super2: Raging Fang Rush
  ],
  3: [
    [30, 8, 18, 31, 12],     // Shadow Special: Mist Strike (flash thrust -> sweep -> back kick -> crescent)
    [0, 18, 4, 16],          // Shadow Super1: Shadow Cross-Up
    [6, 18, 9, 16, 17],      // Shadow Super2: Eclipse Execution
  ],
};

export const STYLE_SPECIAL_DAMAGE: Record<number, [number[], number[], number[]]> = {
  0: [
    [12, 16, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 38],
    [20, 24, 30, 56],
    [24, 30, 42, 76],
  ],
  1: [
    [12, 20, 16, 22, 40],
    [24, 28, 34, 46],
    [24, 26, 30, 34, 62],
  ],
  2: [
    [14, 16, 7, 7, 7, 7, 18, 36],
    [18, 20, 24, 26, 44],
    [22, 26, 30, 36, 62],
  ],
  3: [
    [16, 18, 22, 22, 34],
    [22, 28, 32, 48],
    [24, 28, 32, 38, 56],
  ],
};

export const DEFAULT_CONTROLS: Record<string, Vec2> = {
  Punch: { x: 1196, y: 632 },
  Kick: { x: 1084, y: 644 },
  Guard: { x: 974, y: 644 },
  Dash: { x: 1004, y: 548 },
  Jump: { x: 1112, y: 516 },
  Sweep: { x: 1208, y: 526 },
  Special: { x: 1000, y: 446 },
  Super1: { x: 1108, y: 404 },
  Super2: { x: 1208, y: 424 },
};

export const DEFAULT_JOYSTICK_CENTER: Vec2 = { x: 126, y: 578 };
