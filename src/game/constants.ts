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
    color: '#19242b',
    rimColor: '#5c8194',
    sashColor: '#d9a443',
    auraColor: '#e5b75a',
    power: 1.17,
    speed: 0.87,
    defense: 0.88,
    special: 1.12,
    description: 'Heavy strikes, rooted iron stances, and ground-cracking finishers.',
    specialNames: ['Iron Barrage', 'Boulder Cleave', 'Mountain Collapse'],
  },
  {
    id: 1,
    name: 'The Crane',
    title: 'Agile Heroine · Sky Gale',
    gender: 'female',
    color: '#1a494f',
    rimColor: '#69c6d0',
    sashColor: '#f2e0b4',
    auraColor: '#7be0ea',
    power: 0.94,
    speed: 1.14,
    defense: 1.0,
    special: 1.04,
    description: 'Agile female Wuxia master with flowing robes, soaring kicks, and tempest chains.',
    specialNames: ['Gale Talons', 'Sky-Rider Blitz', 'Nine-Heavens Tempest'],
  },
  {
    id: 2,
    name: 'The Tiger',
    title: 'Crimson Fang',
    gender: 'male',
    color: '#8c2317',
    rimColor: '#e67c5c',
    sashColor: '#f4c057',
    auraColor: '#ff7048',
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
    color: '#2a1f36',
    rimColor: '#a282cf',
    sashColor: '#5fd1c1',
    auraColor: '#b084ff',
    power: 0.92,
    speed: 1.2,
    defense: 1.02,
    special: 0.95,
    description: 'Razor-fast footwork, back kicks, flash cross-ups, and Eclipse Execution.',
    specialNames: ['Mist Strike', 'Shadow Cross-Up', 'Eclipse Execution'],
  },
];

export const MOVES: MoveSpec[] = [
  { id: 0, name: 'Jab', limb: 'hand', duration: 0.21, power: 6, cost: 3, reaction: 'head', push: 135 },
  { id: 1, name: 'Cross', limb: 'hand', duration: 0.25, power: 9, cost: 5, reaction: 'stagger', push: 205, rear: true },
  { id: 2, name: 'Hook', limb: 'hand', duration: 0.28, power: 11, cost: 6, reaction: 'twist', push: 185 },
  { id: 3, name: 'Front Kick', limb: 'foot', duration: 0.3, power: 12, cost: 9, reaction: 'body', push: 235 },
  { id: 4, name: 'Roundhouse', limb: 'foot', duration: 0.34, power: 14, cost: 11, reaction: 'twist', push: 275, rear: true },
  { id: 5, name: 'Side Kick', limb: 'foot', duration: 0.36, power: 15, cost: 12, reaction: 'stagger', push: 325 },
  { id: 6, name: 'Uppercut', limb: 'hand', duration: 0.33, power: 13, cost: 14, reaction: 'launch', push: 130 },
  { id: 7, name: 'Palm Strike', limb: 'hand', duration: 0.3, power: 12, cost: 13, reaction: 'stagger', push: 345 },
  { id: 8, name: 'Sweep', limb: 'foot', duration: 0.38, power: 10, cost: 10, reaction: 'fall', push: 180 },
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
];

// Per-style sequences: [Special, Super1, Super2]
export const STYLE_SPECIAL_SEQUENCES: Record<number, [number[], number[], number[]]> = {
  0: [
    [10, 14, 7, 15],         // Mountain Special: Iron Barrage
    [14, 6, 17],             // Mountain Super1: Boulder Cleave
    [6, 18, 15, 17],         // Mountain Super2: Mountain Collapse
  ],
  1: [
    [3, 4, 12, 18],          // Crane Special: Gale Talons
    [11, 9, 13, 16],         // Crane Super1: Sky-Rider Blitz
    [6, 9, 12, 4, 13],       // Crane Super2: Nine-Heavens Tempest
  ],
  2: [
    [0, 1, 2, 10, 15],       // Tiger Special: Crimson Flurry
    [0, 1, 14, 2, 11],       // Tiger Super1: Tiger Pounce
    [10, 1, 2, 6, 15],       // Tiger Super2: Raging Fang Rush
  ],
  3: [
    [10, 18, 8, 7],          // Shadow Special: Mist Strike
    [0, 18, 4, 16],          // Shadow Super1: Shadow Cross-Up
    [6, 18, 9, 16, 17],      // Shadow Super2: Eclipse Execution
  ],
};

export const STYLE_SPECIAL_DAMAGE: Record<number, [number[], number[], number[]]> = {
  0: [
    [18, 22, 26, 40],
    [28, 34, 68],
    [28, 30, 42, 78],
  ],
  1: [
    [18, 24, 28, 32],
    [24, 28, 34, 46],
    [24, 26, 30, 34, 62],
  ],
  2: [
    [14, 16, 18, 20, 36],
    [18, 20, 24, 26, 44],
    [22, 26, 30, 36, 62],
  ],
  3: [
    [18, 26, 22, 34],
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
