import { FighterStyle, MoveSpec, Vec2 } from './types';

export const VIEWPORT_W = 1280;
export const VIEWPORT_H = 720;
export const FLOOR_Y = 515;
export const LEFT_EDGE = 75;
export const RIGHT_EDGE = 2485;
export const HOLD_SECONDS = 0.34;
export const MAX_HP = 350;
export const SURVIVAL_MAX_HP = 580;
export const ROUND_SECONDS = 120;
export const SPECIAL_REFILL_SECONDS = 60;
export const RETREAT_MIN_GAP = 205;
export const RETREAT_REENGAGE_DELAY = 0.85;

export const ARENAS = [
  { id: 0, name: 'Cloud Temple', image: '/art/arena0.jpg', petalColor: '#d98f4e' },
  { id: 1, name: 'Blossom Courtyard', image: '/art/arena1.jpg', petalColor: '#e2889b' },
  { id: 2, name: 'Silver Lake', image: '/art/arena2.jpg', petalColor: '#9dbdc7' },
] as const;

export const MODE_NAMES = [
  'Sparring',
  'Practice',
  'Watch AI',
  'Tournament',
  'Survival',
  'Watch AI Survival',
] as const;

export const FIGHTER_STYLES: FighterStyle[] = [
  {
    id: 0,
    name: 'The Mountain',
    title: 'Iron Root',
    gender: 'male',
    color: '#1b64c8',
    rimColor: '#589cf5',
    sashColor: '#1b64c8',
    headbandColor: '#1b64c8',
    auraColor: '#3a88f2',
    heightScale: 1.13,
    torsoScale: 1.38,
    limbScale: 1.36,
    power: 1.17,
    speed: 0.87,
    defense: 0.88,
    special: 1.12,
    description: 'Towering powerhouse in flowing blue split robes with heavy muscular strikes and ground-cracking finishers.',
    specialNames: ['Iron Barrage', 'Boulder Cleave', 'Mountain Collapse'],
  },
  {
    id: 1,
    name: 'The Crane',
    title: 'Silken Tempest',
    gender: 'female',
    color: '#c41e32',
    rimColor: '#e85f70',
    sashColor: '#c41e32',
    headbandColor: '#c41e32',
    auraColor: '#dc3b4f',
    heightScale: 1.13,
    torsoScale: 1.15,
    limbScale: 1.15,
    power: 0.94,
    speed: 1.14,
    defense: 1.0,
    special: 1.04,
    description: 'Agile Wuxia martial artist in flowing crimson & white split robes with rapid counters, evasive rolls, and Thousand Feather Dance.',
    specialNames: ['Thousand Feather Dance', 'Silken Tempest', 'Heavenly Crane'],
  },
  {
    id: 2,
    name: 'The Tiger',
    title: 'Amber Fang',
    gender: 'male',
    color: '#d96b1f',
    rimColor: '#f2934b',
    sashColor: '#d96b1f',
    headbandColor: '#d96b1f',
    auraColor: '#e87a24',
    heightScale: 1.03,
    torsoScale: 1.1,
    limbScale: 1.1,
    power: 1.1,
    speed: 1.03,
    defense: 1.06,
    special: 1.06,
    description: 'Relentless pressure combos and ferocious palm blasts in flowing split amber-orange garments.',
    specialNames: ['Crimson Flurry', 'Tiger Pounce', 'Raging Fang Rush'],
  },
  {
    id: 3,
    name: 'The Shadow',
    title: 'Mist Blade',
    gender: 'male',
    color: '#1b9984',
    rimColor: '#48c4af',
    sashColor: '#1b9984',
    headbandColor: '#1b9984',
    auraColor: '#27b8a0',
    heightScale: 0.9,
    torsoScale: 0.86,
    limbScale: 0.83,
    power: 0.92,
    speed: 1.2,
    defense: 1.02,
    special: 0.95,
    description: 'Lean, razor-fast shinobi in flowing split jade-teal robes with flash cross-ups and Eclipse Execution.',
    specialNames: ['Mist Strike', 'Shadow Cross-Up', 'Eclipse Execution'],
  },
];

export const MOVES: MoveSpec[] = [
  { id: 0, name: 'Jab', limb: 'hand', duration: 0.2, power: 6, cost: 3, reaction: 'head', push: 110, activeWindow: [0.22, 0.56], blockStun: 0.1 },
  { id: 1, name: 'Cross', limb: 'hand', duration: 0.23, power: 9, cost: 5, reaction: 'stagger', push: 155, rear: true, activeWindow: [0.24, 0.58], blockStun: 0.11 },
  { id: 2, name: 'Hook', limb: 'hand', duration: 0.26, power: 11, cost: 6, reaction: 'twist', push: 145, rear: true, activeWindow: [0.26, 0.58], blockStun: 0.1 },
  { id: 3, name: 'Front Kick', limb: 'foot', duration: 0.28, power: 12, cost: 8, reaction: 'body', push: 185, activeWindow: [0.25, 0.58], blockStun: 0.1 },
  { id: 4, name: 'Roundhouse', limb: 'foot', duration: 0.31, power: 14, cost: 10, reaction: 'twist', push: 215, rear: true, activeWindow: [0.28, 0.6], blockStun: 0.1 },
  { id: 5, name: 'Side Kick', limb: 'foot', duration: 0.32, power: 15, cost: 11, reaction: 'stagger', push: 235, activeWindow: [0.26, 0.58], blockStun: 0.09 },
  { id: 6, name: 'Uppercut', limb: 'hand', duration: 0.33, power: 13, cost: 14, reaction: 'launch', push: 130, activeWindow: [0.25, 0.58], blockStun: 0.08 },
  { id: 7, name: 'Palm Strike', limb: 'hand', duration: 0.3, power: 12, cost: 13, reaction: 'stagger', push: 345, activeWindow: [0.24, 0.58], blockStun: 0.12 },
  { id: 8, name: 'Sweep', limb: 'foot', duration: 0.38, power: 10, cost: 14, reaction: 'fall', push: 180, activeWindow: [0.26, 0.62], blockStun: 0.07 },
  { id: 9, name: 'Flying Kick', limb: 'foot', duration: 0.36, power: 16, cost: 15, reaction: 'launch', push: 295, activeWindow: [0.22, 0.7], blockStun: 0.09 },
  { id: 10, name: 'Low Body Punch', limb: 'hand', duration: 0.27, power: 9, cost: 5, reaction: 'body', push: 150, activeWindow: [0.24, 0.58], blockStun: 0.1 },
  { id: 11, name: 'Rising Knee Finisher', limb: 'foot', duration: 0.44, power: 27, cost: 0, reaction: 'launch', push: 610, isKnee: true, activeWindow: [0.24, 0.64], blockStun: 0.09 },
  { id: 12, name: 'High Crescent Kick', limb: 'foot', duration: 0.4, power: 16, cost: 13, reaction: 'twist', push: 310, activeWindow: [0.26, 0.62], blockStun: 0.09 },
  { id: 13, name: 'Wuxia Sky-Rider Kick', limb: 'foot', duration: 0.68, power: 24, cost: 22, reaction: 'launch', push: 470, activeWindow: [0.22, 0.76], blockStun: 0.11 },
  { id: 14, name: 'Driving Elbow', limb: 'hand', duration: 0.27, power: 13, cost: 9, reaction: 'body', push: 195, isElbow: true, activeWindow: [0.24, 0.58], blockStun: 0.1 },
  { id: 15, name: 'Twin Dragon Palms', limb: 'hand', duration: 0.38, power: 25, cost: 16, reaction: 'launch', push: 520, activeWindow: [0.26, 0.64], blockStun: 0.12 },
  { id: 16, name: 'Spinning Heel Finisher', limb: 'foot', duration: 0.48, power: 24, cost: 16, reaction: 'launch', push: 570, activeWindow: [0.28, 0.66], blockStun: 0.09 },
  { id: 17, name: 'Heavenly Axe Descent', limb: 'foot', duration: 0.6, power: 32, cost: 20, reaction: 'fall', push: 150, activeWindow: [0.3, 0.68], blockStun: 0.1 },
  { id: 18, name: 'Back Kick', limb: 'foot', duration: 0.33, power: 15, cost: 10, reaction: 'stagger', push: 330, isBackAttack: true, activeWindow: [0.25, 0.6], blockStun: 0.09 },
  { id: 19, name: 'Face Kick', limb: 'foot', duration: 0.33, power: 16, cost: 10, reaction: 'head', push: 335, rear: true, activeWindow: [0.26, 0.6], blockStun: 0.09 },
  { id: 20, name: 'Rising Ascent Kick', limb: 'foot', duration: 0.2, power: 11, cost: 8, reaction: 'body', push: 75, activeWindow: [0.2, 0.68], blockStun: 0.09 },
  { id: 21, name: 'Air Face Kick L', limb: 'foot', duration: 0.14, power: 9, cost: 3, reaction: 'head', push: 55, activeWindow: [0.18, 0.72], blockStun: 0.08 },
  { id: 22, name: 'Air Face Kick R', limb: 'foot', duration: 0.14, power: 9, cost: 3, reaction: 'head', push: 55, rear: true, activeWindow: [0.18, 0.72], blockStun: 0.08 },
  { id: 23, name: 'Air Tempest Kick', limb: 'foot', duration: 0.21, power: 16, cost: 5, reaction: 'launch', push: 360, rear: true, activeWindow: [0.2, 0.72], blockStun: 0.09 },
  { id: 24, name: 'Shoulder Barge', limb: 'hand', duration: 0.26, power: 10, cost: 5, reaction: 'stagger', push: 215, activeWindow: [0.24, 0.6], blockStun: 0.1 },
  { id: 25, name: 'Iron Haymaker', limb: 'hand', duration: 0.29, power: 13, cost: 7, reaction: 'twist', push: 235, rear: true, activeWindow: [0.26, 0.62], blockStun: 0.1 },
  { id: 26, name: 'Crane Whip', limb: 'hand', duration: 0.19, power: 7, cost: 3, reaction: 'head', push: 105, activeWindow: [0.2, 0.58], blockStun: 0.1 },
  { id: 27, name: 'Swallow Crescent', limb: 'foot', duration: 0.27, power: 13, cost: 8, reaction: 'twist', push: 180, activeWindow: [0.24, 0.6], blockStun: 0.1 },
  { id: 28, name: 'Tiger Claw', limb: 'hand', duration: 0.2, power: 8, cost: 4, reaction: 'head', push: 120, activeWindow: [0.22, 0.58], blockStun: 0.1 },
  { id: 29, name: 'Fang Hook', limb: 'hand', duration: 0.23, power: 11, cost: 6, reaction: 'twist', push: 165, rear: true, activeWindow: [0.24, 0.58], blockStun: 0.1 },
  { id: 30, name: 'Mist Thrust', limb: 'hand', duration: 0.17, power: 6, cost: 3, reaction: 'head', push: 95, activeWindow: [0.2, 0.56], blockStun: 0.1 },
  { id: 31, name: 'Eclipse Snap Kick', limb: 'foot', duration: 0.24, power: 11, cost: 7, reaction: 'head', push: 155, activeWindow: [0.22, 0.58], blockStun: 0.1 },
  { id: 32, name: 'Dash Belly Punch', limb: 'hand', duration: 0.25, power: 12, cost: 0, reaction: 'body', push: 85, activeWindow: [0.2, 0.68], blockStun: 0.1 },
  { id: 33, name: 'Crushing Rush Punch', limb: 'hand', duration: 0.27, power: 16, cost: 0, reaction: 'body', push: 95, rear: true, activeWindow: [0.22, 0.68], blockStun: 0.11 },
  { id: 34, name: 'Rapid Punch L', limb: 'hand', duration: 0.125, power: 4, cost: 0, reaction: 'body', push: 22, activeWindow: [0.24, 0.8], blockStun: 0.08 },
  { id: 35, name: 'Rapid Punch R', limb: 'hand', duration: 0.125, power: 4, cost: 0, reaction: 'body', push: 22, rear: true, activeWindow: [0.24, 0.8], blockStun: 0.08 },
  { id: 36, name: 'Mountain Back Slam', limb: 'hand', duration: 0.48, power: 38, cost: 0, reaction: 'fall', push: 150, activeWindow: [0.22, 0.7], blockStun: 0.09 },
  { id: 37, name: 'Sweeping Shin Whip', limb: 'foot', duration: 0.23, power: 9, cost: 5, reaction: 'stagger', push: 115, rear: true, activeWindow: [0.24, 0.6], blockStun: 0.1 },
  { id: 38, name: 'Knee-to-Face Kick', limb: 'foot', duration: 0.33, power: 16, cost: 10, reaction: 'launch', push: 260, activeWindow: [0.28, 0.64], blockStun: 0.09 },
  { id: 39, name: 'Jade Swan Flick', limb: 'hand', duration: 0.145, power: 7, cost: 3, reaction: 'head', push: 65, activeWindow: [0.16, 0.7], blockStun: 0.1 },
  { id: 40, name: 'Lotus Gut Palm', limb: 'hand', duration: 0.155, power: 8, cost: 3, reaction: 'body', push: 70, rear: true, activeWindow: [0.16, 0.7], blockStun: 0.1 },
  { id: 41, name: 'Silk Thread Palm', limb: 'hand', duration: 0.155, power: 8, cost: 3, reaction: 'body', push: 75, activeWindow: [0.16, 0.7], blockStun: 0.1 },
  { id: 42, name: 'Swallow Sky Uppercut', limb: 'hand', duration: 0.25, power: 14, cost: 8, reaction: 'launch', push: 185, rear: true, activeWindow: [0.22, 0.62], blockStun: 0.08 },
  { id: 43, name: 'High Split Axe Kick', limb: 'foot', duration: 0.29, power: 14, cost: 8, reaction: 'body', push: 155, activeWindow: [0.28, 0.64], blockStun: 0.09 },
  { id: 44, name: 'Sky Spring Kick', limb: 'foot', duration: 0.22, power: 16, cost: 0, reaction: 'body', push: 60, activeWindow: [0.18, 0.74], blockStun: 0.09 },
  { id: 45, name: 'Reverse Swallow Kick', limb: 'foot', duration: 0.24, power: 22, cost: 0, reaction: 'head', push: 65, rear: true, activeWindow: [0.18, 0.74], blockStun: 0.09 },
  { id: 46, name: 'Falling Crane Heel', limb: 'foot', duration: 0.34, power: 40, cost: 0, reaction: 'fall', push: 280, activeWindow: [0.2, 0.76], blockStun: 0.09 },
  { id: 47, name: 'Dash Torso Punch', limb: 'hand', duration: 0.28, power: 15, cost: 0, reaction: 'launch', push: 460, activeWindow: [0.18, 0.72], blockStun: 0.09 },
  { id: 48, name: 'Body Snap Kick L', limb: 'foot', duration: 0.19, power: 7, cost: 4, reaction: 'body', push: 45, activeWindow: [0.18, 0.68], blockStun: 0.09 },
  { id: 49, name: 'Body Snap Kick R', limb: 'foot', duration: 0.19, power: 8, cost: 4, reaction: 'body', push: 50, rear: true, activeWindow: [0.18, 0.68], blockStun: 0.09 },
  { id: 50, name: 'Alternate Crescent Kick', limb: 'foot', duration: 0.21, power: 9, cost: 4, reaction: 'twist', push: 60, activeWindow: [0.18, 0.68], blockStun: 0.09 },
  { id: 51, name: 'Spinning Face Kick', limb: 'foot', duration: 0.34, power: 18, cost: 8, reaction: 'launch', push: 480, rear: true, activeWindow: [0.22, 0.68], blockStun: 0.08 },
  { id: 52, name: 'Tiger Rend Slash', limb: 'hand', duration: 0.24, power: 13, cost: 6, reaction: 'body', push: 130, activeWindow: [0.22, 0.6], blockStun: 0.1 },
  { id: 53, name: 'Crimson Whip Kick', limb: 'foot', duration: 0.28, power: 14, cost: 8, reaction: 'twist', push: 195, activeWindow: [0.24, 0.6], blockStun: 0.1 },
  { id: 54, name: 'Tiger Pounce Fang', limb: 'hand', duration: 0.32, power: 18, cost: 0, reaction: 'body', push: 95, activeWindow: [0.2, 0.68], blockStun: 0.1 },
  { id: 55, name: 'Crimson Roar Blast', limb: 'hand', duration: 0.38, power: 34, cost: 0, reaction: 'launch', push: 520, activeWindow: [0.22, 0.72], blockStun: 0.11 },
  { id: 56, name: 'Shadow Gale Kick', limb: 'foot', duration: 0.24, power: 13, cost: 7, reaction: 'head', push: 145, rear: true, activeWindow: [0.22, 0.6], blockStun: 0.1 },
  { id: 57, name: 'Mist Flash Slash', limb: 'hand', duration: 0.23, power: 16, cost: 6, reaction: 'twist', push: 120, activeWindow: [0.2, 0.68], blockStun: 0.1 },
  { id: 58, name: 'Phantom Heel Drop', limb: 'foot', duration: 0.36, power: 36, cost: 0, reaction: 'fall', push: 240, activeWindow: [0.22, 0.74], blockStun: 0.09 },
  { id: 59, name: 'Arm-Whip Smackdown', limb: 'hand', duration: 0.72, power: 46, cost: 18, reaction: 'fall', push: 240, activeWindow: [0.22, 0.75], blockStun: 0.12 },
  // 60..75: The Crane — Silken Tempest bespoke poses
  { id: 60, name: 'Crane Jab', limb: 'hand', duration: 0.185, power: 6, cost: 3, reaction: 'head', push: 95, activeWindow: [0.22, 0.62], blockStun: 0.09 },
  { id: 61, name: 'Twin Wing Strike', limb: 'hand', duration: 0.215, power: 8, cost: 4, reaction: 'body', push: 118, rear: true, activeWindow: [0.22, 0.62], blockStun: 0.1 },
  { id: 62, name: 'Feather Hook', limb: 'hand', duration: 0.27, power: 11, cost: 6, reaction: 'twist', push: 165, rear: true, activeWindow: [0.24, 0.58], blockStun: 0.1 },
  { id: 63, name: 'Wing Elbow', limb: 'hand', duration: 0.26, power: 11, cost: 7, reaction: 'body', push: 190, isElbow: true, activeWindow: [0.22, 0.58], blockStun: 0.1 },
  { id: 64, name: 'Feather Body Tap', limb: 'hand', duration: 0.2, power: 7, cost: 4, reaction: 'body', push: 110, activeWindow: [0.22, 0.6], blockStun: 0.09 },
  { id: 65, name: 'Spinning Feather', limb: 'hand', duration: 0.33, power: 12, cost: 8, reaction: 'twist', push: 195, rear: true, activeWindow: [0.26, 0.6], blockStun: 0.1 },
  { id: 66, name: 'Flying Wing Punch', limb: 'hand', duration: 0.35, power: 13, cost: 11, reaction: 'head', push: 230, activeWindow: [0.2, 0.66], blockStun: 0.1 },
  { id: 67, name: 'Crane Palm', limb: 'hand', duration: 0.27, power: 10, cost: 8, reaction: 'stagger', push: 260, activeWindow: [0.2, 0.58], blockStun: 0.1 },
  { id: 68, name: 'Crane Front Kick', limb: 'foot', duration: 0.25, power: 10, cost: 6, reaction: 'body', push: 165, activeWindow: [0.22, 0.6], blockStun: 0.09 },
  { id: 69, name: 'Twin Crane Kicks', limb: 'foot', duration: 0.275, power: 12, cost: 7, reaction: 'body', push: 185, rear: true, activeWindow: [0.22, 0.6], blockStun: 0.09 },
  { id: 70, name: 'Rear Wing Kick', limb: 'foot', duration: 0.3, power: 13, cost: 9, reaction: 'head', push: 245, activeWindow: [0.22, 0.6], blockStun: 0.09 },
  { id: 71, name: 'Crouching Crescent', limb: 'foot', duration: 0.325, power: 13, cost: 9, reaction: 'head', push: 210, activeWindow: [0.24, 0.6], blockStun: 0.09 },
  { id: 72, name: 'Wing Sweep', limb: 'foot', duration: 0.37, power: 10, cost: 9, reaction: 'fall', push: 145, activeWindow: [0.22, 0.56], blockStun: 0.08 },
  { id: 73, name: 'Wing Guard Counter', limb: 'hand', duration: 0.6, power: 18, cost: 14, reaction: 'stagger', push: 290, activeWindow: [0.1, 0.68], blockStun: 0.12 },
  { id: 74, name: 'Featherstorm', limb: 'foot', duration: 0.38, power: 16, cost: 15, reaction: 'fall', push: 165, activeWindow: [0.22, 0.62], blockStun: 0.08 },
  { id: 75, name: 'Returning Feather', limb: 'foot', duration: 0.4, power: 17, cost: 15, reaction: 'launch', push: 245, activeWindow: [0.24, 0.64], blockStun: 0.09 },
];

// Per-style alternating basic combo chains (strictly Lead A -> Rear B -> Lead A -> Rear B)
export const STYLE_BASIC_COMBOS: Record<number, { punch: number[]; kick: number[] }> = {
  0: { punch: [24, 25, 14, 2], kick: [3, 4, 5, 19] },          // Mountain: Shoulder Barge (L) -> Iron Haymaker (R) -> Elbow (L) -> Hook (R)
  1: { punch: [60, 61, 62], kick: [68, 69, 27] },              // Crane: Crane Jab (C01) -> Twin Wing Strike (C02) -> Feather Hook (C03) / Front -> Twin -> Crescent
  2: { punch: [28, 29, 52, 2], kick: [3, 53, 5, 19] },         // Tiger: Tiger Claw (L) -> Fang Hook (R) -> Tiger Rend (L) -> Hook (R)
  3: { punch: [30, 1, 57, 2], kick: [31, 56, 5, 19] },         // Shadow: Mist Thrust (L) -> Cross (R) -> Mist Flash (L) -> Hook (R)
};

// Per-style sequences: [Special/Ultimate, Super1, Super2]
export const STYLE_SPECIAL_SEQUENCES: Record<number, [number[], number[], number[]]> = {
  0: [
    // Mountain Special (Iron Barrage): Dash Belly Punch -> Rush Heavy Punch -> 12 Alternating Rapid Punches -> Brutal Back Slam
    [32, 33, 34, 35, 34, 35, 34, 35, 34, 35, 34, 35, 34, 35, 36],
    [24, 14, 6, 36],         // Mountain Super1: Boulder Cleave
    [32, 18, 15, 36],        // Mountain Super2: Mountain Collapse
  ],
  1: [
    // Crane Ultimate (C45 Thousand Feather Dance): Opening palm -> 3 rapid alternating palms -> 2 aerial spin kicks -> vault over rival to back -> diving heel slam down
    [39, 40, 41, 39, 11, 44, 45, 46],
    [41, 40, 18],            // Crane Special + Forward (C39 Silken Tempest): rapid palms into turning kick
    [16],                    // Crane Special + Up (C40 Heavenly Crane)
  ],
  2: [
    [28, 52, 34, 35, 34, 35, 54, 55], // Tiger Special: Crimson Flurry (claw -> rend slash -> rapid chest barrage -> pounce fang -> crimson roar blast)
    [0, 52, 14, 2, 11],               // Tiger Super1: Tiger Pounce
    [10, 52, 2, 54, 55],              // Tiger Super2: Raging Fang Rush
  ],
  3: [
    [30, 56, 57, 18, 58],    // Shadow Special: Mist Strike (mist thrust -> gale kick -> mist flash cross-up -> back kick -> phantom heel drop)
    [0, 57, 4, 16],          // Shadow Super1: Shadow Cross-Up
    [6, 18, 57, 16, 58],     // Shadow Super2: Eclipse Execution
  ],
};

export const STYLE_SPECIAL_DAMAGE: Record<number, [number[], number[], number[]]> = {
  0: [
    [12, 16, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 38],
    [20, 24, 30, 56],
    [24, 30, 42, 76],
  ],
  1: [
    [9, 8, 8, 9, 14, 14, 16, 30],
    [8, 9, 13],
    [22],
  ],
  2: [
    [12, 16, 6, 6, 6, 6, 22, 36],
    [18, 22, 24, 26, 44],
    [22, 26, 30, 36, 62],
  ],
  3: [
    [14, 18, 22, 22, 38],
    [22, 28, 32, 48],
    [24, 28, 32, 38, 58],
  ],
};

export const DEFAULT_CONTROLS: Record<string, Vec2> = {
  Punch: { x: 1175, y: 604 },
  Kick: { x: 1035, y: 622 },
  Dash: { x: 1058, y: 494 },
  Special: { x: 1188, y: 472 },
};

export const DEFAULT_JOYSTICK_CENTER: Vec2 = { x: 126, y: 578 };
