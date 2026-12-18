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
    description: 'Towering powerhouse in flowing blue split robes with braced defense, heavy strikes, and Iron Root Annihilation.',
    specialNames: ['Iron Root Annihilation', 'Mountain Breaker', 'Iron Fortress'],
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
    specialNames: ['Thousand Feather Dance', 'Silken Tempest', 'Wing Guard Counter'],
  },
  {
    id: 2,
    name: 'The Tiger',
    title: 'Crimson Fang',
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
    description: 'Relentless close-range rushdown fighter in amber-orange robes with ferocious knees, pounces, and Crimson Fang Rampage.',
    specialNames: ['Crimson Fang Rampage', 'Crimson Maul', 'Tiger Pounce'],
  },
  {
    id: 3,
    name: 'The Shadow',
    title: 'Silent Reaper',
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
    description: 'Mobile technical fighter in flowing jade-teal robes with low-profile slips, spacing checks, and Silence Before Dawn.',
    specialNames: ['Silence Before Dawn', 'Silent Interception', 'Empty Gate'],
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
  // 76..101: Four-Fighter v1.0 Bespoke Poses
  { id: 76, name: 'Iron Hammer', limb: 'hand', duration: 0.55, power: 28, cost: 12, reaction: 'stagger', push: 320, rear: true, activeWindow: [0.28, 0.56], blockStun: 0.14 },
  { id: 77, name: 'Earthquake Stomp', limb: 'foot', duration: 0.6, power: 29, cost: 25, reaction: 'stagger', push: 260, activeWindow: [0.32, 0.52], blockStun: 0.14 },
  { id: 78, name: 'Iron Fortress', limb: 'hand', duration: 0.63, power: 0, cost: 25, reaction: 'stagger', push: 0, activeWindow: [0.15, 0.4], blockStun: 0.1 },
  { id: 79, name: 'Earthbreaker', limb: 'hand', duration: 0.5, power: 15, cost: 7, reaction: 'fall', push: 120, rear: true, activeWindow: [0.24, 0.48], blockStun: 0.1 },
  { id: 80, name: 'Iron Rising Kick', limb: 'foot', duration: 0.6, power: 24, cost: 12, reaction: 'launch', push: 180, activeWindow: [0.28, 0.52], blockStun: 0.12 },
  { id: 81, name: 'Rising Dragon', limb: 'foot', duration: 0.62, power: 22, cost: 10, reaction: 'stagger', push: 220, activeWindow: [0.28, 0.5], blockStun: 0.12 },
  { id: 82, name: 'Iron Reversal Kick', limb: 'foot', duration: 0.64, power: 23, cost: 10, reaction: 'stagger', push: 260, rear: true, activeWindow: [0.28, 0.52], blockStun: 0.12 },
  { id: 83, name: 'Mountain Clinch Reach', limb: 'hand', duration: 0.5, power: 0, cost: 25, reaction: 'stagger', push: 0, activeWindow: [0.2, 0.4], blockStun: 0.1 },
  { id: 84, name: 'Tiger Knee', limb: 'foot', duration: 0.46, power: 19, cost: 8, reaction: 'stagger', push: 180, rear: true, isKnee: true, activeWindow: [0.26, 0.5], blockStun: 0.12 },
  { id: 85, name: 'Rising Talon', limb: 'foot', duration: 0.56, power: 21, cost: 11, reaction: 'launch', push: 160, activeWindow: [0.28, 0.52], blockStun: 0.12 },
  { id: 86, name: 'Earth Fang', limb: 'foot', duration: 0.6, power: 27, cost: 25, reaction: 'fall', push: 240, activeWindow: [0.3, 0.52], blockStun: 0.14 },
  { id: 87, name: 'Bloodline Break', limb: 'foot', duration: 0.62, power: 26, cost: 25, reaction: 'stagger', push: 320, activeWindow: [0.32, 0.52], blockStun: 0.14 },
  { id: 88, name: 'Tiger Pounce', limb: 'foot', duration: 0.72, power: 33, cost: 25, reaction: 'fall', push: 360, activeWindow: [0.3, 0.58], blockStun: 0.14 },
  { id: 89, name: 'Pouncing Body Blow', limb: 'hand', duration: 0.46, power: 12, cost: 6, reaction: 'fall', push: 110, rear: true, activeWindow: [0.22, 0.48], blockStun: 0.1 },
  { id: 90, name: 'Lantern Break', limb: 'hand', duration: 0.48, power: 15, cost: 8, reaction: 'launch', push: 120, activeWindow: [0.26, 0.48], blockStun: 0.11 },
  { id: 91, name: 'Hollow Point', limb: 'hand', duration: 0.36, power: 10, cost: 5, reaction: 'body', push: 90, activeWindow: [0.24, 0.5], blockStun: 0.09 },
  { id: 92, name: 'Vanishing Check', limb: 'hand', duration: 0.38, power: 11, cost: 6, reaction: 'stagger', push: 145, activeWindow: [0.28, 0.52], blockStun: 0.1 },
  { id: 93, name: 'Empty Gate', limb: 'hand', duration: 0.62, power: 21, cost: 25, reaction: 'stagger', push: 280, rear: true, activeWindow: [0.32, 0.5], blockStun: 0.13 },
  { id: 94, name: "Reaper's Exit", limb: 'foot', duration: 0.72, power: 22, cost: 25, reaction: 'stagger', push: 300, activeWindow: [0.34, 0.54], blockStun: 0.13 },
  { id: 95, name: 'Fading Heel', limb: 'foot', duration: 0.48, power: 17, cost: 8, reaction: 'stagger', push: 210, activeWindow: [0.28, 0.48], blockStun: 0.11 },
  { id: 96, name: 'Dusk Palm', limb: 'hand', duration: 0.42, power: 13, cost: 6, reaction: 'stagger', push: 190, activeWindow: [0.26, 0.48], blockStun: 0.1 },
  { id: 97, name: 'Wingstep Kick', limb: 'foot', duration: 0.38, power: 14, cost: 7, reaction: 'body', push: 150, activeWindow: [0.28, 0.5], blockStun: 0.1 },
  { id: 98, name: 'Wing Guard Palm', limb: 'hand', duration: 0.42, power: 19, cost: 0, reaction: 'stagger', push: 250, activeWindow: [0.14, 0.34], blockStun: 0.12 },
  { id: 99, name: 'Low Shin Check', limb: 'foot', duration: 0.36, power: 11, cost: 5, reaction: 'body', push: 100, activeWindow: [0.26, 0.5], blockStun: 0.09 },
  { id: 100, name: 'Rear Heel Retreat', limb: 'foot', duration: 0.48, power: 13, cost: 7, reaction: 'stagger', push: 190, activeWindow: [0.28, 0.54], blockStun: 0.1 },
  { id: 101, name: 'Fleeting Moon', limb: 'foot', duration: 0.68, power: 24, cost: 25, reaction: 'fall', push: 220, activeWindow: [0.28, 0.56], blockStun: 0.12 },
];

// Per-style alternating basic combo chains (used by Survival enemies / fallback)
export const STYLE_BASIC_COMBOS: Record<number, { punch: number[]; kick: number[] }> = {
  0: { punch: [24, 25, 14, 2], kick: [3, 4, 5, 19] },
  1: { punch: [60, 61, 62], kick: [68, 69, 27] },
  2: { punch: [28, 29, 52, 2], kick: [3, 53, 5, 19] },
  3: { punch: [30, 1, 57, 2], kick: [31, 56, 5, 19] },
};

// Legacy sequence arrays preserved for reference
export const STYLE_SPECIAL_SEQUENCES: Record<number, [number[], number[], number[]]> = {
  0: [
    [24, 32, 33, 76, 59],
    [33],
    [78],
  ],
  1: [
    [39, 40, 41, 44, 45, 46],
    [41, 40, 18],
    [16],
  ],
  2: [
    [1, 2, 4, 84, 55],
    [1, 2, 84],
    [88],
  ],
  3: [
    [30, 57, 99, 92, 96],
    [57, 99],
    [93],
  ],
};

export const STYLE_SPECIAL_DAMAGE: Record<number, [number[], number[], number[]]> = {
  0: [
    [48, 44, 45, 54, 79],
    [118],
    [0],
  ],
  1: [
    [32, 27, 29, 35, 41, 61],
    [27, 29, 48],
    [72],
  ],
  2: [
    [42, 35, 40, 47, 76],
    [31, 33, 52],
    [94],
  ],
  3: [
    [32, 28, 32, 38, 68],
    [32, 45],
    [59],
  ],
};

export const DEFAULT_CONTROLS: Record<string, Vec2> = {
  Punch: { x: 1175, y: 604 },
  Kick: { x: 1035, y: 622 },
  Dash: { x: 1058, y: 494 },
  Special: { x: 1188, y: 472 },
};

export const DEFAULT_JOYSTICK_CENTER: Vec2 = { x: 126, y: 578 };
