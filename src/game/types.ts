export interface Vec2 {
  x: number;
  y: number;
}

export type GameModeId = 0 | 1 | 2 | 3 | 4 | 5; // Sparring, Practice, Watch AI, Tournament, Survival, Watch AI Survival
export type PracticePartner = 'Stationary' | 'Defending' | 'Fighting';
export type ReactionType = '' | 'head' | 'body' | 'twist' | 'stagger' | 'launch' | 'fall' | 'ko' | 'landing';
export type LocomotionState = 'stand' | 'rest' | 'guard' | 'forward' | 'backward' | 'retreat' | 'action';

export interface FighterStyle {
  id: number;
  name: string;
  title: string;
  gender: 'male' | 'female';
  color: string;
  rimColor: string;
  sashColor: string;
  headbandColor: string;
  auraColor: string;
  heightScale: number;
  torsoScale: number;
  limbScale: number;
  power: number;
  speed: number;
  defense: number;
  special: number;
  description: string;
  specialNames: [string, string, string];
}

export interface MoveSpec {
  id: number;
  name: string;
  limb: 'hand' | 'foot';
  duration: number;
  power: number;
  cost: number;
  reaction: ReactionType;
  push: number;
  rear?: boolean;
  isKnee?: boolean;
  isElbow?: boolean;
  isBackAttack?: boolean;
  activeWindow?: [number, number];
  blockStun?: number;
}

export interface Pose {
  hip: Vec2;
  waist: Vec2;
  chest: Vec2;
  neck: Vec2;
  head: Vec2;
  sa: Vec2;
  sb: Vec2;
  ea: Vec2;
  eb: Vec2;
  handA: Vec2;
  handB: Vec2;
  ka: Vec2;
  kb: Vec2;
  footA: Vec2;
  footB: Vec2;
  toeA: number;
  toeB: number;
  extension: number;
  headTilt: number;
  squash: number;
  spineBend: number;
}

export interface MotionData {
  state: LocomotionState;
  cycle: number;
  direction: number;
  face: number;
  idle: number;
  blend: number;
  feet: [Vec2, Vec2];
  start: [Vec2, Vec2];
  end: [Vec2, Vec2];
  swing: [boolean, boolean];
  angles: [number, number];
}

export interface SashNode {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

export interface PendingAction {
  kind: string;
  dir: Vec2;
}

export type RelativeDirection =
  | 'neutral'
  | 'forward'
  | 'back'
  | 'up'
  | 'down'
  | 'up-forward'
  | 'down-forward'
  | 'up-back'
  | 'down-back';

export type AttackButton = 'punch' | 'kick' | 'dash' | 'special';

export type MoveCategory =
  | 'basic'
  | 'combo'
  | 'sweep'
  | 'dash'
  | 'special'
  | 'ultimate';

export type HitEffectType =
  | 'lightFlinch'
  | 'stagger'
  | 'launch'
  | 'knockdown'
  | 'pushback'
  | 'counter';

export type FighterId = 'mountain' | 'crane' | 'tiger' | 'shadow';

export type V1Effect =
  | 'flinch'
  | 'stagger'
  | 'heavyStagger'
  | 'launch'
  | 'knockdown'
  | 'sweep'
  | 'fallContinue'
  | 'brace'
  | 'deflect';

export type HitHeight = 'low' | 'mid' | 'high' | 'air';

export type AbilityKey = 'brace' | 'deflect' | 'grapple';

export type LimbRole =
  | 'leadHand'
  | 'rearHand'
  | 'leadElbow'
  | 'rearElbow'
  | 'leadFoot'
  | 'rearFoot'
  | 'leadKnee'
  | 'rearKnee'
  | 'groundShock';

export interface MoveHitGroup {
  fromF: number;
  toF: number;
  damage: number;
  rangeH: number;
  knockbackH: number;
  stunF: number;
  effect: V1Effect;
  height: HitHeight;
  limb: LimbRole;
  continueOn?: 'hit' | 'hitOrBlock';
  event?: 'grappleCapture' | 'grappleSlam';
  stepH?: number;
  hitStopF?: number;
  poseId?: number;
  label?: string;
}

export interface V1AirborneSpec {
  takeoffF: number;
  forwardH: number; // signed (+ forward, - back)
  peakH: number;
  flightF: number;
  airStartupF?: number;
  airActiveF?: number;
  vaultCross?: boolean;
}

export interface V1Move {
  id: string;
  fighter: FighterId;
  name: string;
  category: MoveCategory;
  sequenceLabel: string;
  poseMoveId: number;
  airPoseMoveId?: number;
  startupF: number;
  activeF: number;
  recoveryF: number;
  state: 'ground' | 'air' | 'groundOrAir';
  hits: MoveHitGroup[];
  energyCost: number;
  cooldownSec?: number;
  routeTravelH?: number;
  postHitRetreatH?: number;
  retreatThenReturn?: { retreatH: number; retreatEndF: number; brakeEndF: number; returnH: number };
  airborneSpec?: V1AirborneSpec;
  launchSpec?: { peakH: number; driftH: number };
  landingRecovery?: boolean;
  lowProfileWindowF?: [number, number];
  isSpinOrTurn?: boolean;
  evadeKind?: '' | 'sidestepHop' | 'sidestepSlip' | 'backflip' | 'rollForward' | 'rollBack';
  tokenGranted?: 'sweepFall';
  tokenRequired?: 'sweepFall';
  abilityKey?: AbilityKey;
  ultimate?: boolean;
  blockable: boolean;
  interruptible: boolean;
  description: string;
}

export interface RouteEdge {
  from: string;
  button: AttackButton;
  direction: RelativeDirection;
  to: string;
  condition: 'hit' | 'sweepFall' | 'dashLate' | 'landingHit';
  bufferF: number;
  minRecoveryF: number;
  routeContext?: string;
  nextRouteContext?: string;
  terminal?: boolean;
  limbVariant?: 'lead' | 'rear';
  travelRangeF?: [number, number];
}

export interface StarterEntry {
  fighter: FighterId;
  button: AttackButton;
  direction: RelativeDirection;
  moveId: string;
  modifier?: 'dash';
}

export interface BufferedV1Input {
  kind: AttackButton | 'Sweep';
  dir: Vec2;
  relDir: RelativeDirection;
  ttlF: number;
}

export interface FighterMove {
  id: string;
  character: 'crane' | 'mountain' | 'tiger' | 'shadow';
  name: string;
  category: MoveCategory;
  input: {
    direction?: RelativeDirection;
    button: AttackButton;
    sequenceLabel: string;
    requiresUltimateMeter?: boolean;
  };
  poseMoveId: number;
  damage: number;
  energyCost: number;
  cooldownSec?: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  range: number;
  hitEffect: HitEffectType;
  reaction: ReactionType;
  push: number;
  canBeBlocked: boolean;
  canBeInterrupted: boolean;
  requiresConfirmedHit?: boolean;
  followUpMoveIds?: string[];
  animationKey: string;
  description: string;
}

export interface Fighter {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  style: number;
  gender: 'male' | 'female';
  stats: FighterStyle;
  color: string;
  rimColor: string;
  sashColor: string;
  headbandColor: string;
  auraColor: string;
  hp: number;
  maxHp: number;
  energy: number;
  gait: number;
  walk: number;
  motion: MotionData | null;
  knockdown: boolean;
  attack: number;
  attackT: number;
  hit: boolean;
  contactClampDist: number | null;
  queue: string;
  queuedDirection: Vec2;
  pendingActions: PendingAction[];
  aerialDrive: number;
  airComboStage: number;
  kickChainStage: number;
  comboChainTimer: number;
  indices: [number, number, number];
  stun: number;
  cooldown: number;
  reaction: ReactionType;
  reactionT: number;
  guard: boolean;
  parry: number;
  guardCd: number;
  guardLock: number;
  guardRecoil: number;
  sweepCd: number;
  smackCd: number;
  gutBend: number;
  think: number;
  plan: 'approach' | 'guard' | 'retreat';
  lastTip: Vec2 | null;
  visualTip: Vec2 | null;
  tipTrail: Vec2[];
  dash: number;
  dashTotal: number;
  dashDir: number;
  dashCd: number;
  airDash: boolean;
  dodge: number;
  land: number;
  wallCd: number;
  flash: number;
  points: number;
  milestoneUsed: number;
  specialKind: number;
  specialTarget: number;
  specialConfirmed: boolean;
  specialCharge: number;
  specialCrossed: boolean;
  crossTime: number;
  juggle: number;
  focus: number;
  meter: number;
  specialStage: number;
  finalLaunch: boolean;
  hurtLoad: number;
  retreat: number;
  rest: number;
  chargeCd: number;
  assistCd: number;
  naked: boolean;
  attackFacing: number;
  evade: '' | 'backflip' | 'rollForward' | 'rollBack' | 'sidestep';
  evadeT: number;
  evadeDuration: number;
  evadeCd: number;
  crouching: boolean;
  invulnerable: number;
  counterActive: number;
  counterTriggered: boolean;
  craneMoveId: string;
  craneLastHitMoveId: string;
  craneLastHitConnected: boolean;
  craneComboWindow: number;
  specialCooldowns: Record<string, number>;
  // Shared v1.0 4-fighter combat state
  v1MoveId: string;
  v1RouteContext: string;
  v1TerminalChain: boolean;
  v1LimbVariant: '' | 'lead' | 'rear';
  v1AirStarted: boolean;
  v1GroupHitMask: number;
  v1GroupFailed: boolean;
  v1GroupFailedAtF: number;
  v1LastHitMoveId: string;
  v1LastHitConnected: boolean;
  v1LastHitBlocked: boolean;
  v1ComboWindow: number;
  v1LandingPending: boolean;
  v1LandingMoveId: string;
  v1LandingConfirm: boolean;
  v1LandingTimer: number;
  v1RecoveryElapsedF: number;
  v1UsedAirAction: boolean;
  v1JuggleLaunched: boolean;
  v1JuggleAirHit: boolean;
  sweepTokenTargetUid: number;
  sweepTokenTimer: number;
  sweepTokenFromId: string;
  bufferedInput: BufferedV1Input | null;
  braceActive: number;
  braceConsumed: boolean;
  deflectFollowUpQueued: boolean;
  deflectCueTimer: number;
  comboHitCount: number;
  dashTravelUsedH: number;
  v1TravelRemainingPx: number;
  v1TravelSpeedPx: number;
  knockdownStage: '' | 'fall' | 'down' | 'getup';
  grapplePhase: '' | 'reach' | 'captured' | 'slam' | 'failed';
  poseFrom: Partial<Pose> | null;
  transitionElapsed: number;
  transitionDuration: number;
  headband: SashNode[];
  ponytail: SashNode[];
  waistSash: SashNode[];
  waistSashB: SashNode[];
  hemLeft: SashNode[];
  hemRight: SashNode[];
  springChestLag: number;
  springHeadWhip: number;
  squashBias: number;
  throwVictimUid: number;
  throwCapturedByUid: number;
  throwProgress: number;
  throwDir: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface BloodParticle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  splat: boolean;
}

export interface ImpactRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  heavy: boolean;
  color: string;
  angle: number;
}

export interface PowerWave {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface GhostTrail {
  pose: Pose;
  color: string;
  face: number;
  gender: 'male' | 'female';
  style?: number;
  headbandColor?: string;
  naked?: boolean;
  life: number;
  maxLife: number;
}

export type HitSparkKind = 'light' | 'heavy' | 'block' | 'parry' | 'guardBreak';

export interface HitSpark {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  kind: HitSparkKind;
  color: string;
}

export interface SmearArc {
  points: Vec2[];
  life: number;
  maxLife: number;
  wide: boolean;
  color: string;
}

export interface GroundCrack {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SlashLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface DustCloud {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  musicLevel: number;
  vibrationEnabled: boolean;
  shakeEnabled: boolean;
  lowPowerMode: boolean;
  controlScale: number;
  difficulty: number;
  aggression: number;
  showTouchControls: 'auto' | 'always' | 'off';
  controls: Record<string, Vec2>;
  joystickCenter: Vec2;
  styleChoice: number;
  enemyChoice: number;
  arenaChoice: number;
}

export interface PlayerProgress {
  xp: number;
  wins: number;
  bestCombo: number;
  bestSurvival: number;
}

export interface HudSnapshot {
  screen: 'MENU' | 'PLAYING' | 'PAUSED' | 'RESULTS';
  mode: GameModeId;
  practicePartner: PracticePartner;
  stage: number;
  wave: number;
  timerText: string;
  timerUrgent: boolean;
  playerHp: number;
  playerMaxHp: number;
  playerEnergy: number;
  playerName: string;
  playerPoints: number;
  playerMeter: number;
  canSuper1: boolean;
  canSuper2: boolean;
  nextMilestone: number;
  rivalHp: number;
  rivalMaxHp: number;
  rivalEnergy: number;
  rivalName: string;
  activeRivals: number;
  combo: number;
  bestCombo: number;
  challengeGoal: number;
  announcement: string;
  mpMoveLabel: string;
  resultTitle: string;
  resultWinner: string;
  campaignNext: boolean;
  isTournamentWin: boolean;
  hits: number;
  parries: number;
  survivalKills: number;
  survivalTime: string;
  bestSurvival: number;
  editingControls: boolean;
}
