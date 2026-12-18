import { AudioEngine } from './audio';
import {
  ARENAS,
  DEFAULT_CONTROLS,
  DEFAULT_JOYSTICK_CENTER,
  FIGHTER_STYLES,
  FLOOR_Y,
  HOLD_SECONDS,
  LEFT_EDGE,
  MAX_HP,
  MOVES,
  RETREAT_MIN_GAP,
  RETREAT_REENGAGE_DELAY,
  RIGHT_EDGE,
  ROUND_SECONDS,
  SPECIAL_REFILL_SECONDS,
  STYLE_BASIC_COMBOS,
  STYLE_SPECIAL_DAMAGE,
  STYLE_SPECIAL_SEQUENCES,
  SURVIVAL_MAX_HP,
  VIEWPORT_H,
  VIEWPORT_W,
} from './constants';
import {
  HP_SCALE,
  STAGE_H,
  V1_MOVES,
  WALK_SPEED_MULTIPLIER,
  fighterIdFromStyle,
  getActiveHitGroup,
  getMoveActiveFrames,
  getMoveStartupFrames,
  getMoveTotalFrames,
  resolveCanonicalMoveId,
  resolveChainEdge,
  resolveStarterMove,
} from './fighterMoves';
import {
  advanceMotion,
  captureTransitionFrom,
  clampMotionFeet,
  createMotion,
  resolvePose,
} from './poses';
import {
  clamp,
  createSashChain,
  drawFightingAura,
  drawFluidFighter,
  lerp,
  lerpV,
  smoothstep,
  stepSashChain,
} from './rig';
import {
  AttackButton,
  BloodParticle,
  DustCloud,
  Fighter,
  FighterId,
  GameModeId,
  GameSettings,
  GhostTrail,
  GroundCrack,
  HitSpark,
  HudSnapshot,
  ImpactRing,
  MoveHitGroup,
  MoveSpec,
  Particle,
  PlayerProgress,
  Pose,
  PowerWave,
  PracticePartner,
  RelativeDirection,
  RouteEdge,
  SlashLine,
  SmearArc,
  V1Move,
  Vec2,
} from './types';
import {
  drawArenaBackdrop,
  drawContactShadow,
  drawDriftingLeaves,
  drawDustClouds,
  drawFighterOverlays,
  drawGroundCracks,
  drawSmearArcs,
  drawVfx,
  loadRenderAssets,
  RenderAssets,
} from './vfx';

const STORAGE_KEY = 'wuxia_combat_save_v1';
const GRAVITY = 1330;
const MAX_AIR_APEX_Y = 165;
const HARD_MAX_AIR_Y = 205;

function capAirLaunchVy(currentY: number, desiredVy: number, maxApexY = MAX_AIR_APEX_Y): number {
  if (desiredVy <= 0) return desiredVy;
  const remaining = Math.max(0, maxApexY - currentY);
  const maxAllowedVy = Math.sqrt(2 * GRAVITY * remaining);
  return Math.min(desiredVy, maxAllowedVy);
}

interface Contact {
  a: Fighter;
  b: Fighter;
  move: MoveSpec;
  point: Vec2;
  id: number;
  group?: MoveHitGroup;
  groupIndex?: number;
}

function closestDistanceBetweenSegments(
  p1: Vec2,
  p2: Vec2,
  q1: Vec2,
  q2: Vec2
): { dist: number; ptA: Vec2 } {
  const ux = p2.x - p1.x;
  const uy = p2.y - p1.y;
  const vx = q2.x - q1.x;
  const vy = q2.y - q1.y;
  const wx = p1.x - q1.x;
  const wy = p1.y - q1.y;

  const a = ux * ux + uy * uy;
  const b = ux * vx + uy * vy;
  const c = vx * vx + vy * vy;
  const d = ux * wx + uy * wy;
  const e = vx * wx + vy * wy;
  const denom = a * c - b * b;

  let sc = 0;
  let tc = 0;
  if (denom < 1e-6) {
    sc = 0;
    tc = c > 1e-6 ? clamp(e / c, 0, 1) : 0;
  } else {
    sc = clamp((b * e - c * d) / denom, 0, 1);
    tc = clamp((a * e - b * d) / denom, 0, 1);
  }

  // Refine closest points on finite segments
  const px = p1.x + sc * ux;
  const py = p1.y + sc * uy;
  const qx = q1.x + tc * vx;
  const qy = q1.y + tc * vy;
  return {
    dist: Math.hypot(px - qx, py - qy),
    ptA: { x: px, y: py },
  };
}

export class WuxiaEngine {
  public settings: GameSettings;
  public progress: PlayerProgress;
  public mode: GameModeId = 0;
  public practicePartner: PracticePartner = 'Stationary';
  public screen: 'MENU' | 'PLAYING' | 'PAUSED' | 'RESULTS' = 'MENU';

  public fighters: Fighter[] = [];
  public stage = 1;
  public wave = 1;
  private waveKills = 0;
  private waveTarget = 2;
  public campaignActive = false;
  public campaignNext = false;
  public isTournamentWin = false;
  public survivalHp = MAX_HP;
  public carriedPoints = 0;
  public carriedMilestone = 0;
  private survivalKills = 0;
  private survivalElapsed = 0;
  private survivalLevelRemaining = 90;
  private survivalSpawnTimer = 0;
  private survivalNextSide = 1;
  private survivalPendingSides: number[] = [];
  private survivalFocusUid = -1;
  private survivalAttackerUid = -1;
  private survivalTurnTimer = 0;
  private nextSurvivalUid = 2;

  public running = false;
  public over = false;
  public watch = false;
  public practice = false;

  public cameraX = 0;
  public cameraZoom = 1.0;
  public visualTime = 0;
  public phase = 0;
  public freeze = 0;
  public shake = 0;
  public koTime = 0;
  public roundRemaining = ROUND_SECONDS;
  public roundResult = '';

  public hits = 0;
  public parries = 0;
  public combo = 0;
  public comboTimer = 0;
  public challengeGoal = 3;
  public announcement = '';
  public announcementTime = 0;
  private mpMoveLabel = '';
  private mpMoveTime = 0;
  private levelBanner = '';
  private levelBannerTime = 0;

  public effects: Particle[] = [];
  public blood: BloodParticle[] = [];
  public dust: DustCloud[] = [];
  public rings: ImpactRing[] = [];
  public waves: PowerWave[] = [];
  public trails: GhostTrail[] = [];
  public smears: SmearArc[] = [];
  public cracks: GroundCrack[] = [];
  public slashLines: SlashLine[] = [];
  public hitSparks: HitSpark[] = [];
  public eclipseAlpha = 0;
  public superFlash = 0;

  public editingControls = false;
  private editTarget = '';
  private editOffset: Vec2 = { x: 0, y: 0 };

  private keysDown = new Set<string>();
  private stickId: number | null = null;
  private stick: Vec2 = { x: 0, y: 0 };
  private touches = new Map<number, string>();
  private holds = new Map<number, { name: string; time: number; fired: boolean }>();
  private lastTap = new Map<string, number>();
  private tapCount = new Map<string, number>();
  private inputClock = 0;
  private guardHeld = false;
  private prevZoneDir: RelativeDirection = 'neutral';
  private jumpStartClock = -10;
  private isTouchDevice = false;

  private audio = new AudioEngine();
  private assets: RenderAssets;
  private rafId: number | null = null;
  private lastTs = 0;
  private accumulator = 0;
  private frameCounter = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private lastHudEmit = 0;

  constructor(onHudUpdate: (snap: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.assets = loadRenderAssets();
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    this.settings = {
      soundEnabled: true,
      musicEnabled: true,
      musicLevel: 0.4,
      vibrationEnabled: false,
      shakeEnabled: true,
      lowPowerMode: false,
      controlScale: 1.0,
      difficulty: 1,
      aggression: 0.65,
      showTouchControls: 'always',
      controls: structuredClone(DEFAULT_CONTROLS),
      joystickCenter: { ...DEFAULT_JOYSTICK_CENTER },
      styleChoice: 0,
      enemyChoice: 2,
      arenaChoice: 0,
    };

    this.progress = {
      xp: 0,
      wins: 0,
      bestCombo: 0,
      bestSurvival: 0,
    };

    this.loadSavedState();
    this.resetMatch();
    this.configurePreviewStance();
  }

  private loadSavedState(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.settings) {
        this.settings = {
          ...this.settings,
          ...data.settings,
          controls: { ...DEFAULT_CONTROLS, ...(data.settings.controls || {}) },
          joystickCenter: data.settings.joystickCenter || { ...DEFAULT_JOYSTICK_CENTER },
        };
        if (!data.controlsAlwaysDefaulted && this.settings.showTouchControls === 'auto') {
          this.settings.showTouchControls = 'always';
        }
        if (!data.fourButtonLayoutV2) {
          this.settings.controls = structuredClone(DEFAULT_CONTROLS);
        } else {
          const cleanControls: Record<string, Vec2> = {};
          for (const key of Object.keys(DEFAULT_CONTROLS)) {
            cleanControls[key] = data.settings.controls?.[key] ?? { ...DEFAULT_CONTROLS[key] };
          }
          this.settings.controls = cleanControls;
        }
      }
      if (data.progress) {
        this.progress = {
          ...this.progress,
          ...data.progress,
          bestSurvival: Math.min(3, Math.max(0, Number(data.progress.bestSurvival) || 0)),
        };
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  public saveState(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          settings: this.settings,
          progress: this.progress,
          controlsAlwaysDefaulted: true,
          bigPunchKickLayout: true,
          smackdownControlLayout: true,
          fourButtonLayoutV2: true,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  public startLoop(canvas: HTMLCanvasElement): () => void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    const step = (ts: number) => {
      if (!this.lastTs) this.lastTs = ts;
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (this.settings.lowPowerMode) {
        this.accumulator += rawDt;
        if (this.accumulator < 1 / 31) {
          this.rafId = requestAnimationFrame(step);
          return;
        }
        this.update(this.accumulator);
        this.accumulator = 0;
      } else {
        this.update(rawDt);
      }

      this.render(ctx);
      this.audio.syncMusic(
        this.settings.musicEnabled && this.running && !this.over,
        this.settings.musicLevel
      );

      if (ts - this.lastHudEmit > 50) {
        this.lastHudEmit = ts;
        this.emitHud();
      }

      this.rafId = requestAnimationFrame(step);
    };

    this.rafId = requestAnimationFrame(step);

    const onKeyDown = (e: KeyboardEvent) => this.handleKey(e, true);
    const onKeyUp = (e: KeyboardEvent) => this.handleKey(e, false);
    const onBlur = () => {
      this.keysDown.clear();
      if (this.running && !this.over) {
        this.pauseGame();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      this.audio.dispose();
    };
  }

  private makeFighter(x: number, face: number, uid: number, styleId: number): Fighter {
    const st = FIGHTER_STYLES[clamp(styleId, 0, FIGHTER_STYLES.length - 1)];
    const isPlayer = uid === 0;
    const isSurvivalEnemy = !isPlayer && (this.mode === 4 || this.mode === 5);

    // MP and 1-on-1 opponents retain their full character outfits and strict single-color attachments.
    // Normal enemies in Survival mode render as pure all-black silhouettes while retaining gender & scale.
    const color = isSurvivalEnemy ? '#0b0b0d' : st.color;
    const rim = isSurvivalEnemy ? '#3a3d45' : st.rimColor;
    const sash = isSurvivalEnemy ? '#0b0b0d' : st.sashColor;
    const headbandColor = isSurvivalEnemy ? '#0b0b0d' : st.headbandColor;
    const aura = isSurvivalEnemy ? '#484d57' : st.auraColor;

    const hbCount = st.id === 3 ? 9 : st.id === 0 ? 5 : 6;
    const ptCount = st.id === 1 ? 9 : 7;
    const hemCount = 9;
    const baseMaxHp = isPlayer && (this.mode === 4 || this.mode === 5) ? SURVIVAL_MAX_HP : MAX_HP;

    const f: Fighter = {
      uid,
      x,
      y: 0,
      vx: 0,
      vy: 0,
      face,
      style: st.id,
      gender: st.gender,
      stats: st,
      color,
      rimColor: rim,
      sashColor: sash,
      headbandColor,
      auraColor: aura,
      hp: baseMaxHp,
      maxHp: baseMaxHp,
      energy: 100,
      gait: 0,
      walk: 0,
      motion: null,
      knockdown: false,
      attack: -1,
      attackT: 0,
      hit: false,
      contactClampDist: null,
      queue: '',
      queuedDirection: { x: 0, y: 0 },
      pendingActions: [],
      aerialDrive: 0,
      airComboStage: -1,
      kickChainStage: -1,
      comboChainTimer: 0,
      indices: [0, 0, 0],
      stun: 0,
      cooldown: 0,
      reaction: '',
      reactionT: 0,
      guard: false,
      parry: 0,
      guardCd: 0,
      guardLock: 0,
      guardRecoil: 0,
      sweepCd: 0,
      smackCd: 0,
      gutBend: 0,
      think: 0,
      plan: 'approach',
      lastTip: null,
      visualTip: null,
      tipTrail: [],
      dash: 0,
      dashTotal: 0.18,
      dashDir: face,
      dashCd: 0,
      airDash: false,
      dodge: 0,
      land: 0,
      wallCd: 0,
      flash: 0,
      points: 0,
      milestoneUsed: 0,
      specialKind: 0,
      specialTarget: -1,
      specialConfirmed: false,
      specialCharge: 0,
      specialCrossed: false,
      crossTime: 0,
      juggle: 0,
      focus: 0,
      meter: 100,
      specialStage: -1,
      finalLaunch: false,
      hurtLoad: 0,
      retreat: 0,
      rest: 0,
      chargeCd: 0,
      assistCd: 2.4 + Math.random() * 2.2,
      naked: isSurvivalEnemy,
      attackFacing: face,
      evade: '',
      evadeT: 0,
      evadeDuration: 0,
      evadeCd: 0,
      crouching: false,
      invulnerable: 0,
      counterActive: 0,
      counterTriggered: false,
      craneMoveId: '',
      craneLastHitMoveId: '',
      craneLastHitConnected: false,
      craneComboWindow: 0,
      specialCooldowns: {},
      v1MoveId: '',
      v1RouteContext: '',
      v1TerminalChain: false,
      v1LimbVariant: '',
      v1AirStarted: false,
      v1GroupHitMask: 0,
      v1GroupFailed: false,
      v1GroupFailedAtF: 0,
      v1LastHitMoveId: '',
      v1LastHitConnected: false,
      v1LastHitBlocked: false,
      v1ComboWindow: 0,
      v1LandingPending: false,
      v1LandingMoveId: '',
      v1LandingConfirm: false,
      v1LandingTimer: 0,
      v1RecoveryElapsedF: 0,
      v1UsedAirAction: false,
      v1JuggleLaunched: false,
      v1JuggleAirHit: false,
      sweepTokenTargetUid: -1,
      sweepTokenTimer: 0,
      sweepTokenFromId: '',
      bufferedInput: null,
      braceActive: 0,
      braceConsumed: false,
      deflectFollowUpQueued: false,
      deflectCueTimer: 0,
      comboHitCount: 0,
      dashTravelUsedH: 0,
      v1TravelRemainingPx: 0,
      v1TravelSpeedPx: 0,
      knockdownStage: '',
      grapplePhase: '',
      poseFrom: null,
      transitionElapsed: 1,
      transitionDuration: 0.1,
      headband: createSashChain(x - face * 10, FLOOR_Y - 165 * st.heightScale, hbCount),
      ponytail: createSashChain(x - face * 14, FLOOR_Y - 160 * st.heightScale, ptCount),
      waistSash: createSashChain(x - face * 8, FLOOR_Y - 82 * st.heightScale, 7),
      waistSashB: createSashChain(x - face * 12, FLOOR_Y - 80 * st.heightScale, 5),
      hemLeft: createSashChain(x + face * 5, FLOOR_Y - 76 * st.heightScale, hemCount),
      hemRight: createSashChain(x - face * 6, FLOOR_Y - 76 * st.heightScale, hemCount),
      springChestLag: 0,
      springHeadWhip: 0,
      squashBias: 1,
      throwVictimUid: -1,
      throwCapturedByUid: -1,
      throwProgress: 0,
      throwDir: face,
    };
    f.motion = createMotion(f);
    return f;
  }

  public configurePreviewStance(): void {
    if (this.fighters.length >= 2 && !this.running && !this.over) {
      this.fighters[0] = this.makeFighter(410, 1, 0, this.settings.styleChoice);
      this.fighters[1] = this.makeFighter(870, -1, 1, this.settings.enemyChoice);
      for (const f of this.fighters) {
        f.motion = createMotion(f);
        f.motion.state = 'guard';
      }
      this.cameraX = 0;
      this.cameraZoom = 1.06;
    }
  }

  public resetMatch(): void {
    this.fighters = [
      this.makeFighter(430, 1, 0, this.settings.styleChoice),
      this.makeFighter(850, -1, 1, this.settings.enemyChoice),
    ];
    this.cameraX = 0;
    this.cameraZoom = 1.0;
    this.freeze = 0;
    this.shake = 0;
    this.over = false;
    this.roundRemaining = ROUND_SECONDS;
    this.roundResult = '';
    this.koTime = 0;
    this.hits = 0;
    this.parries = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.challengeGoal = 3;
    this.effects = [];
    this.blood = [];
    this.dust = [];
    this.rings = [];
    this.waves = [];
    this.trails = [];
    this.smears = [];
    this.cracks = [];
    this.slashLines = [];
    this.hitSparks = [];
    this.eclipseAlpha = 0;
    this.superFlash = 0;
    this.survivalKills = 0;
    this.wave = 1;
    this.waveKills = 0;
    this.waveTarget = this.waveEnemyCount(this.stage, 1);
    this.survivalElapsed = 0;
    this.survivalLevelRemaining = 90;
    this.survivalSpawnTimer = 0;
    this.survivalNextSide = 1;
    this.survivalPendingSides = [];
    this.survivalFocusUid = 1;
    this.survivalAttackerUid = 1;
    this.survivalTurnTimer = 1.4;
    this.nextSurvivalUid = 2;
    this.mpMoveLabel = '';
    this.mpMoveTime = 0;
    this.levelBanner = '';
    this.levelBannerTime = 0;
    this.clearInputs();
  }

  private isSurvivalEnemy(f: Fighter): boolean {
    return (this.mode === 4 || this.mode === 5) && f !== this.fighters[0];
  }

  private waveEnemyCount(level: number, wave: number): number {
    if (wave <= 2) return 2;
    if (wave <= 4) return 3;
    return level >= 2 ? 4 : 3;
  }

  private survivalProgressStep(): number {
    return (clamp(this.stage, 1, 3) - 1) * 5 + (clamp(this.wave, 1, 5) - 1);
  }

  private spawnSurvivalEnemy(side: number, styleId: number): Fighter {
    const p = this.fighters[0];
    const px = p ? p.x : 1100;
    let spawnX = clamp(px + side * 490, LEFT_EDGE + 36, RIGHT_EDGE - 36);
    if (side < 0 && px < LEFT_EDGE + 95) {
      spawnX = clamp(px + 490, LEFT_EDGE + 36, RIGHT_EDGE - 36);
    } else if (side > 0 && px > RIGHT_EDGE - 95) {
      spawnX = clamp(px - 490, LEFT_EDGE + 36, RIGHT_EDGE - 36);
    }
    const uid = this.nextSurvivalUid++;
    const face = spawnX >= px ? -1 : 1;
    const e = this.makeFighter(spawnX, face, uid, styleId);
    // 3 Levels x 5 Waves incremental strength: ~56 HP at Lv1 Wave 1 up to ~154 HP at Lv3 Wave 5
    const progressStep = this.survivalProgressStep();
    const targetEffectiveHp = 56 + progressStep * 7;
    const shortHp = Math.round(targetEffectiveHp / Math.max(0.75, e.stats.defense));
    e.hp = shortHp;
    e.maxHp = shortHp;
    e.naked = true;
    e.think = 0.25 + Math.random() * 0.2;
    e.assistCd = 0.65 + Math.random() * 0.55;
    return e;
  }

  private getPrimarySurvivalRivalUid(): number {
    const p = this.fighters[0];
    const alive = this.fighters.slice(1).filter((e) => e.hp > 0);
    if (alive.length === 0) return -1;
    if (alive.some((e) => e.uid === this.survivalFocusUid)) {
      return this.survivalFocusUid;
    }
    const nearest = this.nearestEnemy(p);
    this.survivalFocusUid = nearest.uid;
    return nearest.uid;
  }

  public startMatch(): void {
    this.audio.unlock();
    if (this.screen === 'PAUSED' && !this.over) {
      this.screen = 'PLAYING';
      this.running = true;
      this.emitHud();
      return;
    }

    const isSurvival = this.mode === 4 || this.mode === 5;
    if (this.campaignNext) {
      this.stage += 1;
      this.settings.enemyChoice = (this.settings.styleChoice + this.stage) % 4;
      this.campaignNext = false;
      this.resetMatch();
      this.fighters[0].points = this.carriedPoints;
      this.fighters[0].milestoneUsed = this.carriedMilestone;
      if (isSurvival) {
        this.fighters[0].hp = clamp(this.survivalHp + 65, 1, this.fighters[0].maxHp);
      }
    } else {
      this.campaignNext = false;
      this.isTournamentWin = false;
      this.stage = 1;
      this.resetMatch();
    }

    this.campaignActive = this.mode >= 3;
    this.practice = this.mode === 1;
    this.watch = this.mode === 2 || this.mode === 5;

    if (isSurvival) {
      // 3 Levels x 5 Waves Survival & Watch AI Survival
      this.wave = 1;
      this.waveKills = 0;
      this.waveTarget = this.waveEnemyCount(1, 1);
      this.fighters[0].x = 1100;
      const rightEnemy = this.spawnSurvivalEnemy(1, this.settings.enemyChoice);
      const leftEnemy = this.spawnSurvivalEnemy(-1, (this.settings.enemyChoice + 1) % 4);
      this.fighters = [this.fighters[0], rightEnemy, leftEnemy];
      this.survivalFocusUid = rightEnemy.uid;
      this.survivalAttackerUid = rightEnemy.uid;
      this.survivalTurnTimer = 1.4;
      this.survivalNextSide = 1;
      this.survivalPendingSides = [];
      this.cameraX = this.fighters[0].x - VIEWPORT_W * 0.5;
      this.levelBanner = 'LEVEL 1 / 3 · WAVE 1 / 5';
      this.levelBannerTime = 2.2;
    }

    this.screen = 'PLAYING';
    this.running = true;
    this.over = false;
    this.mpMoveLabel = '';
    this.mpMoveTime = 0;
    this.announce(
      this.mode === 5
        ? 'Watch AI Survival · Level 1/3 · Wave 1/5'
        : this.mode === 4
        ? 'Survival · Level 1/3 · Wave 1/5'
        : 'Ready to Fight!',
      3.5
    );
    this.emitHud();
  }

  public pauseGame(): void {
    this.clearInputs();
    if (this.editingControls) {
      this.editingControls = false;
      this.saveState();
      this.screen = 'PAUSED';
      this.emitHud();
      return;
    }
    this.running = false;
    if (this.over) return;
    this.screen = 'PAUSED';
    this.emitHud();
  }

  public endCurrentMode(): void {
    this.clearInputs();
    this.running = false;
    this.over = true;
    this.campaignNext = false;
    const isSurvival = this.mode === 4 || this.mode === 5;
    this.roundResult = isSurvival
      ? `Mode Ended · Lv.${this.stage}/3 · Wave ${this.wave}/5`
      : 'Mode Ended';
    if (this.mode === 4) {
      this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.stage);
    }
    this.saveState();
    this.screen = 'RESULTS';
    this.emitHud();
  }

  public returnToMenu(): void {
    this.running = false;
    this.over = false;
    this.campaignActive = false;
    this.campaignNext = false;
    this.isTournamentWin = false;
    this.stage = 1;
    this.wave = 1;
    this.resetMatch();
    this.configurePreviewStance();
    this.screen = 'MENU';
    this.emitHud();
  }

  public startControlEdit(): void {
    this.editingControls = true;
    this.screen = 'PLAYING';
    this.running = false;
    this.announce('Drag buttons or joystick, then tap Save Layout', 30);
    this.emitHud();
  }

  public finishControlEdit(): void {
    this.editingControls = false;
    this.saveState();
    this.screen = 'PAUSED';
    this.emitHud();
  }

  public announce(msg: string, duration = 1.6): void {
    this.announcement = msg;
    this.announcementTime = duration;
  }

  private setMpMoveLabel(msg: string, duration = 2.0): void {
    this.mpMoveLabel = msg;
    this.mpMoveTime = duration;
  }

  private clearInputs(): void {
    this.stickId = null;
    this.stick = { x: 0, y: 0 };
    this.touches.clear();
    this.holds.clear();
    this.lastTap.clear();
    this.tapCount.clear();
    this.guardHeld = false;
    this.prevZoneDir = 'neutral';
    this.jumpStartClock = -10;
  }

  private handleKey(e: KeyboardEvent, pressed: boolean): void {
    if (pressed) this.audio.unlock();
    const code = e.code;

    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) &&
      this.screen === 'PLAYING'
    ) {
      e.preventDefault();
    }

    if (pressed) {
      if (this.keysDown.has(code)) return;
      this.keysDown.add(code);
    } else {
      this.keysDown.delete(code);
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (pressed && this.screen === 'PLAYING') this.pauseGame();
      else if (pressed && this.screen === 'PAUSED') this.startMatch();
      return;
    }

    if (!this.running || this.watch) return;

    // Hold-capable keys (Punch, Kick, Sweep, Special)
    if (code === 'KeyJ' || code === 'KeyZ') {
      this.handleVirtualButton(-101, 'Punch', pressed);
      return;
    }
    if (code === 'KeyK' || code === 'KeyX') {
      this.handleVirtualButton(-102, 'Kick', pressed);
      return;
    }
    if (code === 'KeyI' || code === 'KeyC') {
      this.handleVirtualButton(-103, 'Sweep', pressed);
      return;
    }

    if (!pressed) return;

    const p = this.fighters[0];
    if (!p) return;

    if (code === 'Space') this.performAction(p, 'jump');
    else if (code === 'KeyU' || code === 'KeyV') this.performAction(p, 'SpinKick');
    else if (code === 'KeyE' || code === 'KeyG') this.performAction(p, 'Smackdown');
    else if (code === 'KeyH' || code === 'KeyQ') this.performAction(p, 'Special');
    else if (code === 'Digit1') this.performAction(p, 'Super1');
    else if (code === 'Digit2') this.performAction(p, 'Super2');
    else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      const recent = this.inputClock - (this.lastTap.get('Shift') ?? -10) < 0.28;
      const count = recent ? (this.tapCount.get('Shift') ?? 0) + 1 : 1;
      this.tapCount.set('Shift', count);
      this.lastTap.set('Shift', this.inputClock);
      this.performAction(p, count >= 2 && !this.isV1Controlled(p) ? 'BurstDash' : 'Dash');
    }
  }

  public handleCanvasPointer(
    id: number,
    canvasX: number,
    canvasY: number,
    type: 'down' | 'move' | 'up'
  ): void {
    this.audio.unlock();
    if (type === 'down') {
      if (this.editingControls) {
        for (const [name, pos] of Object.entries(this.settings.controls)) {
          if (Math.hypot(canvasX - pos.x, canvasY - pos.y) < 62 * this.settings.controlScale) {
            this.editTarget = name;
            this.editOffset = { x: pos.x - canvasX, y: pos.y - canvasY };
            return;
          }
        }
        const jc = this.settings.joystickCenter;
        if (Math.hypot(canvasX - jc.x, canvasY - jc.y) < 88 * this.settings.controlScale) {
          this.editTarget = 'Joystick';
          this.editOffset = { x: jc.x - canvasX, y: jc.y - canvasY };
        }
        return;
      }

      if (!this.running || this.watch) return;

      const jc = this.settings.joystickCenter;
      if (
        Math.hypot(canvasX - jc.x, canvasY - jc.y) < 115 * this.settings.controlScale &&
        this.stickId === null
      ) {
        this.stickId = id;
        this.handleCanvasPointer(id, canvasX, canvasY, 'move');
        return;
      }

      const names = Object.keys(this.settings.controls).sort((a, b) => {
        const pa = this.settings.controls[a];
        const pb = this.settings.controls[b];
        return Math.hypot(canvasX - pa.x, canvasY - pa.y) - Math.hypot(canvasX - pb.x, canvasY - pb.y);
      });

      for (const name of names) {
        const pos = this.settings.controls[name];
        if (Math.hypot(canvasX - pos.x, canvasY - pos.y) < this.controlRadius(name)) {
          this.handleVirtualButton(id, name, true);
          return;
        }
      }
    } else if (type === 'move') {
      if (this.editingControls && this.editTarget) {
        const tx = clamp(canvasX + this.editOffset.x, 64, VIEWPORT_W - 64);
        const ty = clamp(canvasY + this.editOffset.y, 260, VIEWPORT_H - 58);
        if (this.editTarget === 'Joystick') {
          this.settings.joystickCenter = { x: tx, y: ty };
        } else {
          this.settings.controls[this.editTarget] = { x: tx, y: ty };
        }
        return;
      }
      if (id === this.stickId) {
        const jc = this.settings.joystickCenter;
        const dx = (canvasX - jc.x) / (65 * this.settings.controlScale);
        const dy = (canvasY - jc.y) / (65 * this.settings.controlScale);
        const len = Math.hypot(dx, dy);
        this.stick = len > 1 ? { x: dx / len, y: dy / len } : { x: dx, y: dy };
      }
    } else {
      if (id === this.stickId) {
        this.stickId = null;
        this.stick = { x: 0, y: 0 };
      }
      this.editTarget = '';
      this.handleVirtualButton(id, '', false);
    }
  }

  private handleVirtualButton(id: number, name: string, pressed: boolean): void {
    if (!pressed) {
      this.holds.delete(id);
      this.touches.delete(id);
      this.guardHeld = Array.from(this.touches.values()).includes('Guard');
      return;
    }

    this.touches.set(id, name);
    this.holds.set(id, { name, time: 0, fired: false });

    if (name === 'Guard') {
      this.guardHeld = true;
      return;
    }

    const p = this.fighters[0];
    if (!p) return;

    const recent = this.inputClock - (this.lastTap.get(name) ?? -10) < 0.27;
    const count = recent ? (this.tapCount.get(name) ?? 0) + 1 : 1;
    this.tapCount.set(name, count);
    this.lastTap.set(name, this.inputClock);

    if (name === 'Dash' && count === 2 && !this.isV1Controlled(p)) {
      this.performAction(p, 'BurstDash');
    } else {
      this.performAction(p, name === 'Jump' ? 'jump' : name);
    }
  }

  private inputVector(): Vec2 {
    let x = this.stick.x;
    let y = this.stick.y;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) x = -1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) x = 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) y = -1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) y = 1;
    return { x, y };
  }

  private nearestEnemy(f: Fighter, preferred = 0): Fighter {
    if (f !== this.fighters[0]) return this.fighters[0];
    let best: Fighter | null = null;
    let minGap = Infinity;
    for (const c of this.fighters.slice(1)) {
      if (c.hp <= 0) continue;
      if (preferred !== 0 && Math.sign(c.x - f.x) !== preferred) continue;
      const gap = Math.abs(c.x - f.x) + Math.abs(c.y - f.y) * 0.35;
      if (gap < minGap) {
        best = c;
        minGap = gap;
      }
    }
    if (!best && preferred !== 0) return this.nearestEnemy(f, 0);
    return best ?? this.fighters[1] ?? f;
  }

  private faceAttack(f: Fighter, dir: Vec2): void {
    const pref = Math.abs(dir.x) > 0.35 && f === this.fighters[0] && !this.watch ? Math.sign(dir.x) : 0;
    const rival = this.nearestEnemy(f, pref);
    if (f === this.fighters[0] && rival !== f && rival.hp > 0) {
      this.survivalFocusUid = rival.uid;
    }
    let facing = Math.sign(rival.x - f.x);
    if (Math.abs(dir.x) > 0.35 && f === this.fighters[0] && !this.watch) {
      facing = Math.sign(dir.x);
    }
    if (facing !== 0 && facing !== f.face) {
      captureTransitionFrom(f, resolvePose(f, this.phase), 0.085);
      f.face = facing;
      if (f.motion) {
        f.motion.face = facing;
        clampMotionFeet(f);
      }
      f.lastTip = null;
      f.visualTip = null;
      f.tipTrail = [];
    }
  }

  public canSuper(f: Fighter, kind: number): boolean {
    return f.points >= kind * 600 && Math.floor(f.points / 600) > f.milestoneUsed;
  }

  public nextMilestone(f: Fighter): number {
    return (f.milestoneUsed + 1) * 600;
  }

  private specialSequence(f: Fighter): number[] {
    return STYLE_SPECIAL_SEQUENCES[f.style]?.[f.specialKind] ?? STYLE_SPECIAL_SEQUENCES[0][0];
  }

  private specialFinal(f: Fighter): boolean {
    return f.specialStage >= 0 && f.specialStage === this.specialSequence(f).length - 1;
  }

  private comboTarget(f: Fighter): Fighter | null {
    return this.fighters.find((e) => e.uid === f.specialTarget && e.hp > 0) ?? null;
  }

  private cancelSpecial(f: Fighter): void {
    const target = this.comboTarget(f);
    if (target && f.specialKind === 2 && target.juggle > 0) {
      target.juggle = 0;
      target.knockdown = true;
    }
    f.specialStage = -1;
    f.specialCharge = 0;
    f.specialConfirmed = false;
    f.attack = -1;
    f.craneMoveId = '';
    f.contactClampDist = null;
    f.queue = '';
    f.pendingActions = [];
    f.cooldown = 0.35;
    f.focus = 0;
  }

  private startSpecialHit(f: Fighter): void {
    const seq = this.specialSequence(f);
    const moveId = seq[f.specialStage];
    if (f.style === 1 && f.specialKind === 1 && moveId === 18) {
      // Turning kick finale of C39 Silken Tempest rotates 180 degrees to drive heel into target
      captureTransitionFrom(f, resolvePose(f, this.phase), 0.06);
      f.face = -f.face;
      if (f.motion) {
        f.motion.face = f.face;
        clampMotionFeet(f);
      }
    }
    this.beginAttack(f, moveId);
    if (f.style === 0 && (moveId === 32 || moveId === 33)) {
      this.spawnBurst(f.x - f.face * 16, FLOOR_Y - 10, f.auraColor, 12);
      this.audio.playSfx('dash', this.settings.soundEnabled, 0.45);
    }
    if (f.style === 1 && f.specialKind === 0) {
      if (moveId === 11) {
        f.y = Math.max(f.y, 1);
        f.vy = 475;
      } else if (moveId === 44) {
        f.y = Math.max(f.y, 24);
        f.vy = 60;
      } else if (moveId === 45) {
        f.specialCrossed = false;
        f.crossTime = 0;
        f.y = Math.max(f.y, 52);
        f.vy = 250;
      } else if (moveId === 46) {
        f.y = Math.max(f.y, 50);
        f.vy = -125;
      }
    } else if (f.style === 2 && moveId === 54) {
      f.y = Math.max(f.y, 1);
      f.vy = 260;
    } else if (f.style === 3 && f.specialKind === 0 && moveId === 57) {
      f.specialCrossed = false;
      f.crossTime = 0;
      f.y = Math.max(f.y, 24);
      f.vy = 165;
    } else if (f.style === 3 && moveId === 58) {
      f.y = Math.max(f.y, 44);
      f.vy = -120;
    }
    if (f.specialKind === 2 && f.specialStage > 0) {
      f.y = Math.max(f.y, 1);
      f.vy = f.specialStage === 1 ? 365 : 145;
    }
    if (f.specialKind === 2 && this.specialFinal(f) && (moveId === 17 || moveId === 58)) {
      f.vy = -380;
    }
    if (f.specialStage === 0) {
      const spName =
        f.style === 1 && f.specialKind === 1
          ? 'Silken Tempest'
          : f.style === 1 && f.specialKind === 0
          ? 'Thousand Feather Dance'
          : f.stats.specialNames[f.specialKind] ?? 'Wuxia Art';
      this.announce(spName, 2.0);
      if (f === this.fighters[0]) this.setMpMoveLabel(spName, 2.2);
    }
    if (f.style === 3 && (f.specialKind === 2 || f.specialKind === 0)) {
      if (f.specialKind === 2) this.eclipseAlpha = 0.52;
      const gx = f.x + f.face * 45;
      const gy = FLOOR_Y - f.y - 95;
      if (f.specialStage === 0 || f.specialKind === 2) {
        this.slashLines.push({
          x1: gx - 95,
          y1: gy - 55,
          x2: gx + 95,
          y2: gy + 55,
          life: 0.24,
          maxLife: 0.24,
          color: f.auraColor,
        });
      }
    }
    if (this.specialFinal(f)) {
      const hues = ['#eed18d', '#71cfff', f.auraColor];
      this.waves.push({
        x: f.x,
        y: FLOOR_Y - 65,
        life: 0.65,
        maxLife: 0.65,
        color: hues[f.specialKind] ?? '#eed18d',
      });
    }
  }

  private isV1Controlled(f: Fighter): boolean {
    return !this.isSurvivalEnemy(f);
  }

  private getV1Move(f: Fighter): V1Move | null {
    return f.v1MoveId ? (V1_MOVES[resolveCanonicalMoveId(f.v1MoveId)] ?? null) : null;
  }

  private isV1UltimateActive(f: Fighter): boolean {
    return Boolean(this.getV1Move(f)?.ultimate);
  }

  private resolveRelativeDirection(iv: Vec2, face: number): RelativeDirection {
    const fwd = iv.x * face;
    const vert = iv.y;
    if (vert < -0.38) {
      if (fwd > 0.38) return 'up-forward';
      if (fwd < -0.38) return 'up-back';
      return 'up';
    }
    if (vert > 0.38) {
      if (fwd > 0.38) return 'down-forward';
      if (fwd < -0.38) return 'down-back';
      return 'down';
    }
    if (fwd > 0.42) return 'forward';
    if (fwd < -0.42) return 'back';
    return 'neutral';
  }

  private getAttackDuration(f: Fighter): number {
    if (f.specialStage < 0 && this.isV1Controlled(f)) {
      const vm = this.getV1Move(f);
      if (vm) {
        if (vm.hits.length > 1 && f.v1GroupFailed) {
          return Math.max(0.08, (f.v1GroupFailedAtF + vm.recoveryF) / 60);
        }
        return Math.max(0.08, getMoveTotalFrames(vm, f.v1AirStarted) / 60);
      }
    }
    return MOVES[f.attack]?.duration ?? 0.25;
  }

  private getActiveWindow(f: Fighter, move: MoveSpec): [number, number] {
    if (f.specialStage < 0 && this.isV1Controlled(f)) {
      const vm = this.getV1Move(f);
      if (vm) {
        const startF = getMoveStartupFrames(vm, f.v1AirStarted);
        const activeF = getMoveActiveFrames(vm, f.v1AirStarted);
        const total = Math.max(1, startF + activeF + vm.recoveryF);
        return [clamp(startF / total, 0.04, 0.8), clamp((startF + activeF) / total, 0.14, 0.96)];
      }
    }
    const isRapidOrSlam = [
      34, 35, 36, 39, 40, 41, 44, 45, 46, 47, 48, 49, 50, 51, 54, 55, 57, 58,
    ].includes(f.attack);
    return (
      move.activeWindow ?? [
        f.attack === 38 || f.attack === 43 ? 0.3 : isRapidOrSlam ? 0.16 : 0.25,
        isRapidOrSlam ? 0.78 : 0.62,
      ]
    );
  }

  private resolveSpecialDirection(fid: FighterId, relDir: RelativeDirection): RelativeDirection {
    if (resolveStarterMove(fid, 'special', relDir)) return relDir;
    if (relDir === 'up-back') return 'back';
    if (relDir === 'down-forward' || relDir === 'down-back') return 'down';
    if (relDir === 'up-forward') return 'up';
    return 'neutral';
  }

  private mapKindToV1Button(kind: string): AttackButton | null {
    if (kind === 'Punch') return 'punch';
    if (kind === 'Kick' || kind === 'Sweep') return 'kick';
    if (kind === 'Dash' || kind === 'BurstDash') return 'dash';
    if (kind === 'Special') return 'special';
    return null;
  }

  private applyV1EvadeMotion(f: Fighter, vm: V1Move): void {
    const kind = vm.evadeKind;
    if (!kind) return;
    const totalSec = Math.max(0.18, getMoveTotalFrames(vm, false) / 60);
    f.evadeT = 0;
    f.evadeDuration = totalSec;
    f.evadeCd = 0.42;
    if (kind === 'sidestepHop') {
      f.evade = 'sidestep';
      f.crouching = false;
      f.y = Math.max(1, f.y);
      f.vy = capAirLaunchVy(f.y, 240, MAX_AIR_APEX_Y);
      f.invulnerable = 0.15;
    } else if (kind === 'sidestepSlip') {
      f.evade = 'sidestep';
      f.crouching = true;
    } else if (kind === 'backflip') {
      f.evade = 'backflip';
      f.crouching = false;
      f.y = Math.max(1, f.y);
      f.vy = capAirLaunchVy(f.y, 415, MAX_AIR_APEX_Y);
      f.invulnerable = 0.16;
    } else if (kind === 'rollForward') {
      f.evade = 'rollForward';
      f.crouching = true;
    } else if (kind === 'rollBack') {
      f.evade = 'rollBack';
      f.crouching = true;
    }
  }

  private beginV1Move(
    f: Fighter,
    vm: V1Move,
    nextRouteContext = '',
    terminal = false,
    limbVariant: '' | 'lead' | 'rear' = '',
    freeCost = false
  ): boolean {
    const fid = fighterIdFromStyle(f.style);
    if (vm.fighter !== fid) return false;

    const inAir = f.y > 12;
    if (inAir && vm.state === 'ground') return false;
    if (inAir && f.v1UsedAirAction) return false;

    if (!freeCost) {
      if (vm.ultimate) {
        if (f.y > 6) {
          if (f === this.fighters[0]) this.announce('Must be grounded for Ultimate', 0.9);
          return false;
        }
        if (f.meter < 99.9) {
          if (f === this.fighters[0]) {
            this.announce(`Ultimate charging (${Math.floor(f.meter)}%)`, 1.0);
          }
          return false;
        }
        f.meter = 0;
      } else if (vm.category === 'special') {
        const cd = f.specialCooldowns[vm.id] ?? 0;
        if (cd > 0) {
          if (f === this.fighters[0]) this.announce(`${vm.name} recharging (${cd.toFixed(1)}s)`, 0.9);
          return false;
        }
        if (f.meter < vm.energyCost) {
          if (f === this.fighters[0]) {
            this.announce(`Need ${vm.energyCost}% Spirit Meter for ${vm.name}`, 0.9);
          }
          return false;
        }
        f.meter = Math.max(0, f.meter - vm.energyCost);
        if (vm.cooldownSec && vm.cooldownSec > 0) {
          f.specialCooldowns[vm.id] = vm.cooldownSec;
        }
      } else if (vm.category === 'dash') {
        if (f.dashCd > 0) return false;
        if (f.energy < 6) {
          if (f === this.fighters[0]) this.announce('Low stamina', 0.8);
          return false;
        }
        f.energy -= 6;
        f.dashCd = 0.4;
      }
    }

    const poseId = inAir && vm.airPoseMoveId !== undefined ? vm.airPoseMoveId : vm.poseMoveId;
    if (poseId >= 0 && !MOVES[poseId]) return false;

    // Preserve C15 / M10 / T16 / SH17 back-attack facing rule: hit behind if rival is behind, else turn to kick front rival
    if (poseId >= 0 && MOVES[poseId]?.isBackAttack) {
      const behindRival = this.fighters.some(
        (e) => e !== f && e.hp > 0 && (e.x - f.x) * f.face < -10 && Math.abs(e.x - f.x) < 160
      );
      if (!behindRival) {
        captureTransitionFrom(f, resolvePose(f, this.phase), 0.05);
        f.face = -f.face;
        if (f.motion) {
          f.motion.face = f.face;
          clampMotionFeet(f);
        }
      }
    } else if (vm.id === 'C07' || vm.id === 'M07' || vm.id === 'T10' || vm.id === 'SH10') {
      const behindRival = this.fighters.find(
        (e) => e !== f && e.hp > 0 && (e.x - f.x) * f.face < -10 && Math.abs(e.x - f.x) < 145
      );
      if (behindRival) {
        const nextFace = Math.sign(behindRival.x - f.x);
        if (nextFace !== 0 && nextFace !== f.face) {
          captureTransitionFrom(f, resolvePose(f, this.phase), 0.05);
          f.face = nextFace;
          if (f.motion) {
            f.motion.face = f.face;
            clampMotionFeet(f);
          }
        }
      }
    }

    // Clear previous transient V1 move state
    f.v1MoveId = vm.id;
    f.v1RouteContext = nextRouteContext;
    f.v1TerminalChain = terminal;
    f.v1LimbVariant = limbVariant;
    f.v1AirStarted = inAir;
    if (inAir && vm.category !== 'dash') {
      f.v1UsedAirAction = true;
    }
    f.v1GroupHitMask = 0;
    f.v1GroupFailed = false;
    f.v1GroupFailedAtF = 0;
    f.v1RecoveryElapsedF = 0;
    f.v1LandingPending = false;
    f.v1LandingConfirm = false;
    f.v1LandingTimer = 0;
    f.v1TravelRemainingPx = 0;
    f.v1TravelSpeedPx = 0;
    f.braceActive = 0;
    f.braceConsumed = false;
    f.counterActive = 0;
    f.counterTriggered = false;
    f.grapplePhase = '';
    f.throwVictimUid = -1;
    f.specialCrossed = false;
    f.crossTime = 0;
    f.crouching = Boolean(vm.lowProfileWindowF && !inAir);

    if (vm.tokenRequired === 'sweepFall') {
      f.sweepTokenTimer = 0;
      f.sweepTokenTargetUid = -1;
      f.sweepTokenFromId = '';
    }

    // Abilities
    const startupF = getMoveStartupFrames(vm, inAir);
    const activeF = getMoveActiveFrames(vm, inAir);
    if (vm.abilityKey === 'brace') {
      f.braceActive = (startupF + activeF) / 60;
      f.braceConsumed = false;
    } else if (vm.abilityKey === 'deflect') {
      f.counterActive = (startupF + activeF) / 60;
      f.counterTriggered = false;
    } else if (vm.abilityKey === 'grapple') {
      f.grapplePhase = 'reach';
    }

    // Ultimate visual flair
    if (vm.ultimate) {
      f.focus = 3.0;
      this.superFlash = Math.max(this.superFlash, 0.28);
      if (fid === 'shadow') this.eclipseAlpha = 0.5;
      this.waves.push({
        x: f.x,
        y: FLOOR_Y - 65,
        life: 0.65,
        maxLife: 0.65,
        color: f.rimColor,
      });
      this.spawnBurst(f.x, FLOOR_Y - 70, f.rimColor, 24);
      this.announce(vm.name, 2.0);
      this.audio.playSfx('power', this.settings.soundEnabled);
    } else if (vm.category === 'special') {
      this.audio.playSfx('power', this.settings.soundEnabled, 0.55);
    }

    // Root travel / dash / evade setup
    if (vm.category === 'dash') {
      captureTransitionFrom(f, resolvePose(f, this.phase), 0.05);
      f.dashTravelUsedH = 0;
      if (vm.evadeKind) {
        this.applyV1EvadeMotion(f, vm);
      }
      if (vm.routeTravelH) {
        const spanSec = Math.max(0.1, (startupF + activeF) / 60);
        f.dash = spanSec;
        f.dashTotal = spanSec;
        f.dashDir = vm.routeTravelH >= 0 ? f.face : -f.face;
        f.vx = (vm.routeTravelH * STAGE_H * f.face) / spanSec;
        f.v1TravelRemainingPx = vm.routeTravelH * STAGE_H;
        f.v1TravelSpeedPx = (vm.routeTravelH * STAGE_H) / spanSec;
      }
      if (poseId >= 0) {
        this.beginAttack(f, poseId);
      } else {
        f.attack = -1;
        f.attackT = 0;
        f.hit = false;
        f.contactClampDist = null;
        if (f === this.fighters[0]) this.setMpMoveLabel(vm.name, 1.4);
        this.audio.playSfx('dash', this.settings.soundEnabled);
      }
      return true;
    }

    if (vm.routeTravelH && !vm.retreatThenReturn) {
      const spanSec = Math.max(0.08, Math.max(startupF, 4) / 60);
      f.v1TravelRemainingPx = vm.routeTravelH * STAGE_H;
      f.v1TravelSpeedPx = (vm.routeTravelH * STAGE_H) / spanSec;
    }

    if (vm.launchSpec) {
      f.y = Math.max(1, f.y);
      f.vy = capAirLaunchVy(
        f.y,
        Math.sqrt(2 * GRAVITY * Math.max(22, vm.launchSpec.peakH * STAGE_H)),
        MAX_AIR_APEX_Y
      );
      const flightSec = Math.max(0.24, (2 * f.vy) / GRAVITY);
      f.vx = f.face * ((vm.launchSpec.driftH * STAGE_H) / flightSec);
      f.airDash = true;
    } else if (vm.airborneSpec) {
      if (inAir || vm.airborneSpec.takeoffF <= 0) {
        const peakPx = Math.max(22, vm.airborneSpec.peakH * STAGE_H * (inAir ? 0.62 : 1));
        f.y = Math.max(1, f.y);
        f.vy = capAirLaunchVy(f.y, Math.sqrt(2 * GRAVITY * peakPx), MAX_AIR_APEX_Y);
        const flightSec = Math.max(0.22, vm.airborneSpec.flightF / 60);
        f.vx = f.face * ((vm.airborneSpec.forwardH * STAGE_H) / flightSec);
        if (poseId === 13) f.aerialDrive = 0.42;
      }
    }

    if (poseId >= 0) {
      this.beginAttack(f, poseId);
      if (f === this.fighters[0]) {
        this.setMpMoveLabel(vm.name, 1.8);
      }
    }
    return true;
  }

  private tryV1Action(
    f: Fighter,
    button: AttackButton,
    iv: Vec2,
    relDir: RelativeDirection,
    isSweepShortcut = false
  ): boolean {
    if (!this.running || this.koTime > 0 || f.hp <= 0 || f.throwCapturedByUid >= 0) return false;

    const fid = fighterIdFromStyle(f.style);
    const effectiveDir: RelativeDirection = isSweepShortcut ? 'down-forward' : relDir;
    const effectiveBtn: AttackButton = isSweepShortcut ? 'kick' : button;

    // Guard counter breakout for human player
    const canGuardCounter =
      f === this.fighters[0] &&
      !this.watch &&
      (f.guard || (f.reaction === 'stagger' && f.stun <= 0.16 && f.guardRecoil > 0));
    if (f.stun > 0 && !canGuardCounter) return false;
    if (canGuardCounter) {
      const brokeOutOfGuard = f.guard;
      const realGuardCounter = f.guardRecoil > 0.08 || f.parry > 0;
      f.stun = 0;
      f.guard = false;
      f.reaction = '';
      f.guardCd = 0.25;
      f.guardRecoil = 0;
      if (realGuardCounter) {
        f.invulnerable = Math.max(f.invulnerable, 0.16);
        if (brokeOutOfGuard) {
          f.meter = Math.min(100, f.meter + 5);
          this.rings.push({
            x: f.x + f.face * 24,
            y: FLOOR_Y - f.y - 88,
            life: 0.24,
            maxLife: 0.24,
            heavy: true,
            color: '#f3cf80',
            angle: 0,
          });
          this.spawnBurst(f.x + f.face * 26, FLOOR_Y - f.y - 88, '#f3cf80', 12);
          this.announce('Guard Counter!', 1.0);
        }
      }
    }

    if (f.guard && f === this.fighters[0]) f.guard = false;
    if (f.evade !== '') return false;

    // 1. Active dash / attack chain routes
    const activeVm = this.getV1Move(f);
    if (activeVm) {
      if (activeVm.category === 'dash') {
        const dashElapsedF = (f.dashTotal - f.dash) * 60;
        if (effectiveBtn === 'punch' || effectiveBtn === 'kick') {
          // Check dashLate route edge within travelRangeF
          const lateEdge = resolveChainEdge(activeVm.id, effectiveBtn, effectiveDir, f.v1RouteContext)
            ?? resolveChainEdge(activeVm.id, effectiveBtn, 'neutral', f.v1RouteContext);
          if (lateEdge && lateEdge.condition === 'dashLate') {
            const [minF, maxF] = lateEdge.travelRangeF ?? [0, 999];
            if (dashElapsedF >= minF && dashElapsedF <= maxF + 3) {
              const nextVm = V1_MOVES[resolveCanonicalMoveId(lateEdge.to)];
              if (nextVm) {
                f.dash = 0;
                return this.beginV1Move(
                  f,
                  nextVm,
                  lateEdge.nextRouteContext ?? '',
                  Boolean(lateEdge.terminal),
                  lateEdge.limbVariant ?? ''
                );
              }
            }
          }
          // Immediate dash attack starter fallback if pressing forward during dash
          if (f.dashDir * f.face > 0) {
            const dashStarter =
              resolveStarterMove(fid, effectiveBtn, effectiveDir, 'dash') ??
              resolveStarterMove(fid, effectiveBtn, 'neutral', 'dash');
            if (dashStarter && dashElapsedF >= 4) {
              f.dash = 0;
              return this.beginV1Move(f, dashStarter);
            }
          }
        }
        return false;
      }

      // Active attack move: check chain edges during recovery!
      if (f.attack >= 0) {
        if (f.v1TerminalChain) return false;
        const startupF = getMoveStartupFrames(activeVm, f.v1AirStarted);
        const activeF = getMoveActiveFrames(activeVm, f.v1AirStarted);
        const recStartF = activeVm.hits.length > 1 && f.v1GroupFailed ? f.v1GroupFailedAtF : startupF + activeF;
        const recElapsedF = f.attackT * 60 - recStartF;
        if (recElapsedF < 0) return false;

        const edge =
          resolveChainEdge(activeVm.id, effectiveBtn, effectiveDir, f.v1RouteContext) ??
          (effectiveDir !== 'neutral'
            ? resolveChainEdge(activeVm.id, effectiveBtn, 'neutral', f.v1RouteContext)
            : null);
        if (!edge) return false;
        if (recElapsedF < edge.minRecoveryF) return false;

        const canEdgeFire =
          edge.condition === 'hit'
            ? f.v1LastHitConnected && !f.v1LastHitBlocked
            : edge.condition === 'sweepFall'
            ? f.sweepTokenTimer > 0 && f.sweepTokenTargetUid >= 0
            : edge.condition === 'landingHit'
            ? f.y <= 4 && f.v1LandingConfirm && f.v1LandingTimer > 0
            : false;
        if (!canEdgeFire) return false;

        const targetVm = V1_MOVES[resolveCanonicalMoveId(edge.to)];
        if (!targetVm) return false;
        captureTransitionFrom(f, resolvePose(f, this.phase), 0.05);
        return this.beginV1Move(
          f,
          targetVm,
          edge.nextRouteContext ?? '',
          Boolean(edge.terminal),
          edge.limbVariant ?? ''
        );
      }
    }

    if (f.attack >= 0 || f.cooldown > 0 || f.dash > 0) return false;

    // 2. Post-sweep token follow-up (e.g., M24, C31, T22, SH22 after sweep finishes recovery)
    if (f.sweepTokenTimer > 0 && f.sweepTokenFromId && f.sweepTokenTargetUid >= 0) {
      const sweepEdge =
        resolveChainEdge(f.sweepTokenFromId, effectiveBtn, effectiveDir, '') ??
        resolveChainEdge(f.sweepTokenFromId, effectiveBtn, 'neutral', '');
      if (sweepEdge && sweepEdge.condition === 'sweepFall') {
        const sweepFollowVm = V1_MOVES[resolveCanonicalMoveId(sweepEdge.to)];
        if (sweepFollowVm) {
          this.faceAttack(f, iv);
          return this.beginV1Move(
            f,
            sweepFollowVm,
            sweepEdge.nextRouteContext ?? '',
            Boolean(sweepEdge.terminal),
            sweepEdge.limbVariant ?? ''
          );
        }
      }
    }

    // 3. Post-landing confirmed follow-up (e.g., C08->C05, C17->C01, C16->C26A, T17->T01, SH19->SH01)
    if (f.y <= 4 && f.v1LandingConfirm && f.v1LandingTimer > 0 && f.v1LandingMoveId) {
      const landEdge =
        resolveChainEdge(f.v1LandingMoveId, effectiveBtn, effectiveDir, '') ??
        resolveChainEdge(f.v1LandingMoveId, effectiveBtn, 'neutral', '');
      if (landEdge && landEdge.condition === 'landingHit') {
        if (f.v1RecoveryElapsedF >= landEdge.minRecoveryF) {
          const landVm = V1_MOVES[resolveCanonicalMoveId(landEdge.to)];
          if (landVm) {
            this.faceAttack(f, iv);
            return this.beginV1Move(
              f,
              landVm,
              landEdge.nextRouteContext ?? '',
              Boolean(landEdge.terminal),
              landEdge.limbVariant ?? ''
            );
          }
        }
        return false;
      }
    }

    // 4. Contextual confirmed chain window right after attack ends (human button timing slack)
    if (
      f.v1ComboWindow > 0 &&
      f.v1LastHitMoveId &&
      f.v1LastHitConnected &&
      !f.v1LastHitBlocked &&
      !f.v1TerminalChain
    ) {
      const postEdge = resolveChainEdge(f.v1LastHitMoveId, effectiveBtn, effectiveDir, f.v1RouteContext);
      if (postEdge && postEdge.condition === 'hit') {
        const postVm = V1_MOVES[resolveCanonicalMoveId(postEdge.to)];
        if (postVm) {
          if (effectiveDir !== 'back') this.faceAttack(f, iv);
          return this.beginV1Move(
            f,
            postVm,
            postEdge.nextRouteContext ?? '',
            Boolean(postEdge.terminal),
            postEdge.limbVariant ?? ''
          );
        }
      }
    }

    // 5. Mid-air attack starters (when airborne & pressing Punch/Kick)
    if (f.y > 12 && (effectiveBtn === 'punch' || effectiveBtn === 'kick')) {
      this.faceAttack(f, iv);
      const airStarter = resolveStarterMove(fid, effectiveBtn, 'up-forward');
      if (airStarter) return this.beginV1Move(f, airStarter);
      return false;
    }

    // 6. Standard Starters (Punch / Kick / Dash / Special)
    if (effectiveBtn === 'special') {
      const spDir = this.resolveSpecialDirection(fid, effectiveDir);
      const spVm = resolveStarterMove(fid, 'special', spDir);
      if (!spVm) return false;
      if (spDir !== 'back') {
        this.faceAttack(f, spDir === 'forward' || spDir === 'up-forward' || spDir === 'down-forward' ? iv : { x: 0, y: 0 });
      }
      return this.beginV1Move(f, spVm);
    }

    if (effectiveBtn === 'dash') {
      const dashVm =
        resolveStarterMove(fid, 'dash', effectiveDir) ??
        resolveStarterMove(
          fid,
          'dash',
          effectiveDir === 'up-back' || effectiveDir === 'down-back' ? 'back' : 'neutral'
        );
      if (!dashVm) return false;
      return this.beginV1Move(f, dashVm);
    }

    const starter = resolveStarterMove(fid, effectiveBtn, effectiveDir);
    if (!starter) return false;
    if (effectiveDir !== 'back') {
      const faceVec =
        effectiveDir === 'forward' || effectiveDir === 'up-forward' || effectiveDir === 'down-forward'
          ? iv
          : { x: 0, y: 0 };
      this.faceAttack(f, faceVec);
    }
    return this.beginV1Move(f, starter);
  }

  private performV1Action(f: Fighter, kind: string, bufferedDir: Vec2 | null = null): void {
    const iv =
      bufferedDir ?? (f === this.fighters[0] && !this.watch ? this.inputVector() : { x: 0, y: 0 });
    const relDir = this.resolveRelativeDirection(iv, f.face);

    if (kind === 'jump') {
      if (f.stun > 0 || f.attack >= 0 || f.evade !== '' || f.hp <= 0) return;
      f.crouching = false;
      if (f.y > 1 && (f.x < LEFT_EDGE + 27 || f.x > RIGHT_EDGE - 27) && f.wallCd <= 0) {
        f.vx = f.x < LEFT_EDGE + 27 ? 460 : -460;
        f.vy = 440;
        f.wallCd = 0.55;
        f.dash = 0.16;
        f.dashDir = Math.sign(f.vx);
        this.spawnBurst(f.x, FLOOR_Y - f.y - 50, '#c3bdab', 8);
        return;
      }
      if (f.y < 1 && !f.guard) {
        f.y = 1;
        f.vy = 520 * (f.style === 1 ? 1.12 : 1.0);
        f.airDash = false;
        f.v1UsedAirAction = false;
        if (f.x < LEFT_EDGE + 15 || f.x > RIGHT_EDGE - 15) {
          f.vx = f.x < LEFT_EDGE + 15 ? 430 : -430;
          f.dash = 0.12;
          f.dashDir = Math.sign(f.vx);
        }
        this.audio.playSfx('jump', this.settings.soundEnabled);
      }
      return;
    }

    const button = this.mapKindToV1Button(kind);
    if (!button) return;
    const isSweepShortcut = kind === 'Sweep';

    if (!this.tryV1Action(f, button, iv, relDir, isSweepShortcut)) {
      // Buffer latest action for 6 frames (does not decay while freeze > 0)
      f.bufferedInput = {
        kind: isSweepShortcut ? 'Sweep' : button,
        dir: { ...iv },
        relDir: isSweepShortcut ? 'down-forward' : relDir,
        ttlF: 6,
      };
    } else {
      f.bufferedInput = null;
    }
  }

  private performAction(f: Fighter, kind: string, bufferedDir: Vec2 | null = null): void {
    if (!this.running || this.koTime > 0 || f.specialStage >= 0 || f.hp <= 0) return;

    if (this.isV1Controlled(f)) {
      this.performV1Action(f, kind, bufferedDir);
      return;
    }

    // Survival enemies are strictly limited to Punch, Kick, Sweep, and Punch/Kick combos
    if (this.isSurvivalEnemy(f) && kind !== 'Punch' && kind !== 'Kick' && kind !== 'Sweep') {
      return;
    }

    if (f.stun > 0) return;

    if (f.attack >= 0 || f.cooldown > 0 || f.airComboStage >= 0 || f.kickChainStage >= 0) {
      const aim = bufferedDir ?? { x: 0, y: 0 };
      if (f.airComboStage >= 0 || f.kickChainStage >= 0) return;
      if (f.queue === '') {
        f.queue = kind;
        f.queuedDirection = aim;
      } else if (f.pendingActions.length < 3) {
        f.pendingActions.push({ kind, dir: aim });
      }
      return;
    }

    let moveId = -1;
    const dir = bufferedDir ?? { x: 0, y: 0 };
    this.faceAttack(f, dir);

    const styleCombos = STYLE_BASIC_COMBOS[f.style] ?? STYLE_BASIC_COMBOS[0];
    const punchComboSeq = styleCombos.punch;
    const kickComboSeq = styleCombos.kick;

    switch (kind) {
      case 'Punch':
        moveId = punchComboSeq[f.indices[0] % punchComboSeq.length];
        f.indices[0] = (f.indices[0] + 1) % punchComboSeq.length;
        f.comboChainTimer = 0.85;
        break;
      case 'Kick':
        moveId = kickComboSeq[f.indices[1] % kickComboSeq.length];
        f.indices[1] = (f.indices[1] + 1) % kickComboSeq.length;
        f.comboChainTimer = 0.85;
        break;
      case 'Sweep':
        moveId = 8;
        break;
    }

    if (moveId < 0) return;
    if (moveId === 8) {
      if (f.sweepCd > 0 || f.meter < 20) return;
      const target = this.nearestEnemy(f, f.face);
      if (
        target.reaction === 'fall' ||
        target.reaction === 'ko' ||
        target.throwCapturedByUid >= 0 ||
        (target.y <= 1 && target.knockdown)
      ) {
        return;
      }
    }
    if (f.energy < MOVES[moveId].cost) return;
    f.energy -= MOVES[moveId].cost;
    if (moveId === 8) {
      f.meter = Math.max(0, f.meter - 20);
      f.sweepCd = 4.5;
    }
    this.beginAttack(f, moveId);
  }

  private beginAttack(f: Fighter, id: number): void {
    const wasAttacking = f.attack >= 0 || (f.poseFrom !== null && f.transitionElapsed === 0);
    const transDur =
      id === 34 || id === 35
        ? 0.025
        : wasAttacking
        ? 0.055
        : f.specialStage >= 0 || f.hit
        ? 0.075
        : 0.07;
    captureTransitionFrom(f, resolvePose(f, this.phase), transDur);
    f.attack = id;
    f.attackT = 0;
    f.hit = false;
    f.contactClampDist = null;
    f.lastTip = null;
    f.visualTip = null;
    f.tipTrail = [];
    f.attackFacing = f.face;
    if (f === this.fighters[0]) {
      const vm = this.getV1Move(f);
      const label = f.specialStage >= 0 ? undefined : vm?.name;
      this.setMpMoveLabel(label ?? MOVES[id].name, 1.8);
    }
    this.audio.playSfx('whoosh', this.settings.soundEnabled, 0.25);
  }

  private setGuard(f: Fighter, on: boolean): void {
    const next = on && f.attack < 0 && f.y < 1 && f.stun <= 0 && f.guardLock <= 0 && f.energy > 5;
    if (next && !f.guard && f.guardCd <= 0) {
      f.parry = 0.14;
      f.guardCd = 0.45;
    }
    f.guard = next;
  }

  private queueSurvivalCombo(f: Fighter, canSweep: boolean, gap: number, aggressive: boolean): void {
    if (f.stun > 0 || f.attack >= 0 || f.queue !== '') return;
    const roll = Math.random();
    let seq: string[];
    if (canSweep && f.meter >= 20 && gap < 105 && roll < 0.055) {
      seq = ['Sweep'];
    } else if (roll < (aggressive ? 0.34 : 0.46)) {
      seq = Math.random() < 0.78 ? ['Punch'] : ['Kick'];
    } else if (roll < (aggressive ? 0.74 : 0.85)) {
      const twoHit = [
        ['Punch', 'Punch'],
        ['Punch', 'Punch'],
        ['Punch', 'Kick'],
      ];
      seq = twoHit[Math.floor(Math.random() * twoHit.length)];
    } else {
      const threeHit = [
        ['Punch', 'Punch', 'Punch'],
        ['Punch', 'Punch', 'Punch'],
        ['Punch', 'Punch', 'Kick'],
      ];
      seq = threeHit[Math.floor(Math.random() * threeHit.length)];
    }
    this.performAction(f, seq[0], { x: 0, y: 0 });
    for (let i = 1; i < seq.length; i++) {
      this.performAction(f, seq[i], { x: 0, y: 0 });
    }
  }

  private aiMove(f: Fighter, other: Fighter, dt: number): number {
    if (this.practice && f === this.fighters[1]) {
      if (this.practicePartner === 'Stationary') {
        this.setGuard(f, false);
        return 0;
      }
      if (this.practicePartner === 'Defending') {
        this.setGuard(f, other.attack >= 0);
        return 0;
      }
    }
    if (this.koTime > 0 || f.hp <= 0) return 0;

    const gap = Math.abs(other.x - f.x);
    const effDiff = clamp(
      this.settings.difficulty + (this.campaignActive && f !== this.fighters[0] ? this.stage - 1 : 0),
      0,
      4
    );
    const preferredGap =
      f.style === 0 ? 105 : f.style === 1 ? 123 : f.style === 2 ? 88 : 115;

    if (f.retreat > 0) {
      this.setGuard(f, other.attack >= 0 && gap < 165 && f.energy >= 20 && f.guardLock <= 0);
      if (gap > RETREAT_MIN_GAP) return 0;
      return f.stun <= 0 ? -f.face : 0;
    }
    if (f.rest > 0) {
      this.setGuard(f, other.attack >= 0 && gap < 150 && f.energy >= 20 && f.guardLock <= 0);
      return 0;
    }

    const isSurvival = this.mode === 4 || this.mode === 5;
    if (isSurvival && f !== this.fighters[0]) {
      // Surfacing / distant Survival enemies sprint straight toward the MP instead of walking casually
      if (gap > 175) {
        this.setGuard(f, false);
        return f.stun <= 0 ? f.face : 0;
      }

      const primaryUid = this.getPrimarySurvivalRivalUid();
      const isMainFocus = f.uid === primaryUid;
      const isActiveTurn = f.uid === this.survivalAttackerUid;
      const partner = this.fighters.slice(1).find((e) => e !== f && e.hp > 0);
      const isPinchingCenter =
        partner !== undefined &&
        Math.sign(f.x - other.x) !== Math.sign(partner.x - other.x) &&
        Math.abs(partner.x - other.x) < 128 &&
        gap < 142;
      const levelAggro = Math.min(0.42, this.survivalProgressStep() * 0.03);

      if (isActiveTurn) {
        // Active attacker (70% Main, 30% Bystander): proactively closes in and throws multi-hit punch/kick pressure
        f.think -= dt;
        if (f.think <= 0) {
          f.think = clamp((0.25 + Math.random() * 0.22) / (0.85 + levelAggro + this.settings.aggression * 0.5), 0.16, 0.44);
          if (gap < 126 && other.reaction !== 'fall' && f.stun <= 0 && f.attack < 0 && f.queue === '') {
            this.setGuard(f, false);
            this.queueSurvivalCombo(f, f.sweepCd <= 0 && f.meter >= 20, gap, true);
            return 0;
          }
        }
        if (isPinchingCenter && !isMainFocus && gap < 92) {
          return f.stun <= 0 ? -f.face : 0;
        }
        const guardChance = other.attack >= 0 && gap < 140 && f.energy >= 24 && f.guardLock <= 0 && f.attack < 0 && Math.random() < 0.15;
        this.setGuard(f, guardChance);
        if (gap > 98) return f.face;
        return 0;
      }

      // Supporting / holding rival: holds mid-ring ready (~140-190px), avoids center-pinning, and fires proactive pokes without running away
      if (isPinchingCenter) {
        this.setGuard(f, other.attack >= 0 && gap < 160 && f.energy >= 20 && f.guardLock <= 0);
        return f.stun <= 0 ? -f.face : 0;
      }

      f.assistCd = Math.max(0, f.assistCd - dt);
      if (f.assistCd <= 0 && gap < 142 && other.reaction !== 'fall' && f.stun <= 0 && f.attack < 0 && f.queue === '') {
        f.assistCd = 1.4 + Math.random() * 1.1;
        this.setGuard(f, false);
        this.queueSurvivalCombo(f, f.sweepCd <= 0 && f.meter >= 20, gap, false);
        return 0;
      }

      this.setGuard(f, other.attack >= 0 && gap < 160 && f.energy >= 20 && f.guardLock <= 0);
      if (gap < 130 && f.attack < 0) return f.stun <= 0 ? -f.face : 0;
      return 0;
    }

    return this.aiV1Move(f, other, dt, gap, effDiff);
  }

  private aiV1Move(
    f: Fighter,
    other: Fighter,
    dt: number,
    gap: number,
    effDiff: number
  ): number {
    const fid = fighterIdFromStyle(f.style);
    const preferredGap = fid === 'mountain' ? 106 : fid === 'crane' ? 116 : fid === 'tiger' ? 96 : 112;

    // 1. Confirmed sweep token follow-ups (M24, C31, T22, SH22)
    if (f.sweepTokenTimer > 0 && f.sweepTokenTargetUid >= 0 && gap < 175) {
      const followDir: Vec2 =
        fid === 'mountain' || fid === 'crane'
          ? { x: 0, y: -1 }
          : fid === 'tiger'
          ? { x: f.face, y: 0 }
          : { x: -f.face, y: 0 };
      const followBtn = fid === 'mountain' || fid === 'crane' ? 'Kick' : 'Punch';
      if (
        this.tryV1Action(
          f,
          followBtn.toLowerCase() as AttackButton,
          followDir,
          this.resolveRelativeDirection(followDir, f.face)
        )
      ) {
        return 0;
      }
    }

    // 2. Confirmed landing follow-ups (C08->C05, C17->C01, C16->C26A, T17->T01, SH19->SH01)
    if (f.y <= 4 && f.v1LandingConfirm && f.v1LandingTimer > 0 && f.attack < 0 && gap < 165) {
      const landAim: Vec2 =
        f.v1LandingMoveId === 'C08'
          ? { x: 0, y: -1 }
          : f.v1LandingMoveId === 'C16'
          ? { x: f.face, y: 0 }
          : { x: 0, y: 0 };
      const landBtn: AttackButton = f.v1LandingMoveId === 'C16' ? 'kick' : 'punch';
      if (this.tryV1Action(f, landBtn, landAim, this.resolveRelativeDirection(landAim, f.face))) {
        return 0;
      }
    }

    // 3. Fluid hit-confirmed route chaining inside active recovery or post-hit combo window
    const activeVm = this.getV1Move(f);
    if (
      activeVm &&
      !f.v1TerminalChain &&
      f.v1LastHitConnected &&
      !f.v1LastHitBlocked &&
      other.hp > 0 &&
      other.reaction !== 'fall' &&
      gap < 155
    ) {
      const candidates: Array<[AttackButton, RelativeDirection, Vec2]> =
        fid === 'mountain'
          ? [
              ['punch', 'neutral', { x: 0, y: 0 }],
              ['punch', 'up', { x: 0, y: -1 }],
              ['kick', 'forward', { x: f.face, y: 0 }],
              ['kick', 'neutral', { x: 0, y: 0 }],
            ]
          : fid === 'crane'
          ? [
              ['punch', 'neutral', { x: 0, y: 0 }],
              ['punch', 'up', { x: 0, y: -1 }],
              ['kick', 'forward', { x: f.face, y: 0 }],
              ['kick', 'neutral', { x: 0, y: 0 }],
            ]
          : fid === 'tiger'
          ? [
              ['punch', 'neutral', { x: 0, y: 0 }],
              ['punch', 'forward', { x: f.face, y: 0 }],
              ['kick', 'neutral', { x: 0, y: 0 }],
              ['kick', 'up', { x: 0, y: -1 }],
            ]
          : [
              ['punch', 'neutral', { x: 0, y: 0 }],
              ['punch', 'up', { x: 0, y: -1 }],
              ['kick', 'forward', { x: f.face, y: 0 }],
              ['kick', 'back', { x: -f.face, y: 0 }],
            ];
      for (const [btn, rdir, vec] of candidates) {
        const edge = resolveChainEdge(activeVm.id, btn, rdir, f.v1RouteContext);
        if (edge && edge.condition === 'hit' && Math.random() < 0.72) {
          if (this.tryV1Action(f, btn, vec, rdir)) return 0;
        }
      }
    }

    // 4. Dash-late attack cancel when AI rushes forward into range
    if (activeVm && activeVm.category === 'dash' && f.dash > 0 && f.dashDir * f.face > 0 && gap < 135) {
      const btn: AttackButton = Math.random() < 0.55 ? 'punch' : 'kick';
      if (this.tryV1Action(f, btn, { x: f.face, y: 0 }, 'forward')) return 0;
    }

    // 5. Break out of sustained guard recoil with a fast jab poke
    if (
      (f.guard || f.plan === 'guard') &&
      f.guardRecoil > 0.14 &&
      gap < 132 &&
      other.reaction !== 'fall' &&
      f.attack < 0
    ) {
      f.plan = 'approach';
      this.setGuard(f, false);
      this.performV1Action(f, 'Punch', { x: 0, y: 0 });
      return 0;
    }

    f.think -= dt;
    if (f.think <= 0) {
      f.think =
        (0.18 + Math.random() * 0.22) / (0.85 + this.settings.aggression + effDiff * 0.2);
      f.plan = 'approach';

      // Defensive reaction to incoming attack
      if (
        other.attack >= 0 &&
        gap < 155 &&
        f.energy >= 18 &&
        f.guardLock <= 0 &&
        f.guardCd <= 0 &&
        Math.random() < 0.16 + effDiff * 0.08
      ) {
        const defRoll = Math.random();
        if (
          fid === 'mountain' &&
          f.meter >= 25 &&
          (f.specialCooldowns['M34'] ?? 0) <= 0 &&
          gap < 125 &&
          defRoll < 0.34
        ) {
          this.performV1Action(f, 'Special', { x: -f.face, y: 0 }); // M34 Iron Fortress
          return 0;
        }
        if (
          fid === 'crane' &&
          f.meter >= 25 &&
          (f.specialCooldowns['C42'] ?? 0) <= 0 &&
          gap < 125 &&
          defRoll < 0.36
        ) {
          this.performV1Action(f, 'Special', { x: -f.face, y: 0 }); // C42 Wing Guard Counter
          return 0;
        }
        if (fid === 'shadow' && defRoll < 0.35 && f.energy >= 10) {
          this.performV1Action(f, 'Dash', { x: 0, y: 1 }); // SH29 Ground Slip
          return 0;
        }
        f.plan = 'guard';
      } else if (gap < 56 && Math.random() < 0.2) {
        if (fid === 'crane' && f.energy >= 10 && Math.random() < 0.45) {
          this.performV1Action(f, 'Dash', { x: -f.face, y: -1 }); // C37 Backflip
          return 0;
        }
        if ((fid === 'shadow' || fid === 'tiger') && f.energy >= 10 && Math.random() < 0.35) {
          this.performV1Action(f, 'Dash', { x: -f.face, y: 0 }); // Backdash
          return 0;
        }
        f.plan = 'retreat';
      }

      if (
        gap < 195 &&
        other.reaction !== 'fall' &&
        f.plan !== 'guard' &&
        Math.random() < this.settings.aggression + 0.24
      ) {
        this.setGuard(f, false);
        const behindEnemy = this.fighters.some(
          (e) => e !== f && e.hp > 0 && (e.x - f.x) * f.face < -10 && Math.abs(e.x - f.x) < 135
        );

        // Ultimate trigger when grounded & 100% meter
        if (f.meter >= 99.9 && f.y <= 4 && gap <= 165 && Math.random() < 0.34) {
          this.performV1Action(f, 'Special', { x: 0, y: 0 });
          return 0;
        }

        // Back attack check
        if (behindEnemy && Math.random() < 0.52) {
          this.performV1Action(f, Math.random() < 0.5 ? 'Kick' : 'Punch', { x: -f.face, y: 0 });
          return 0;
        }

        // Anti-air response when opponent jumps
        if (other.y > 38 && gap < 145) {
          const aaRoll = Math.random();
          if (f.meter >= 25 && aaRoll < 0.42) {
            this.performV1Action(f, 'Special', { x: 0, y: -1 });
          } else {
            this.performV1Action(f, aaRoll < 0.72 ? 'Punch' : 'Kick', { x: 0, y: -1 });
          }
          return 0;
        }

        // Gap closers & mid-range tools
        const r = Math.random();
        if (gap > 135 && gap < 195) {
          if (r < 0.32 && f.meter >= 25) {
            this.performV1Action(f, 'Special', { x: f.face, y: -1 }); // Up-Forward + Special
          } else if (r < 0.65) {
            this.performV1Action(f, 'Kick', { x: f.face, y: -1 }); // Gap-closing aerial/forward kick
          } else {
            this.performV1Action(f, 'Dash', { x: f.face, y: 0 });
          }
        } else if (fid === 'mountain' && f.meter >= 25 && gap < 95 && r < 0.18 && (f.specialCooldowns['M36'] ?? 0) <= 0) {
          this.performV1Action(f, 'Special', { x: f.face, y: 1 }); // M36 Mountain Back Slam grapple
        } else if (r < 0.24 && f.meter >= 25 && gap < 140) {
          const spOptions: Vec2[] = [
            { x: f.face, y: 0 },
            { x: 0, y: 1 },
            { x: f.face, y: 1 },
          ];
          const pick = spOptions[Math.floor(Math.random() * spOptions.length)];
          this.performV1Action(f, 'Special', pick);
        } else if (r < 0.34 && f.sweepCd <= 0 && gap < 126 && (other.guard || Math.random() < 0.48)) {
          this.performV1Action(f, 'Kick', { x: f.face, y: 1 }); // Down-Forward Sweep
        } else if (r < 0.68) {
          const pOptions: Vec2[] = [
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: f.face, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 },
          ];
          const pick = pOptions[Math.floor(Math.random() * pOptions.length)];
          this.performV1Action(f, 'Punch', pick);
        } else {
          const kOptions: Vec2[] = [
            { x: 0, y: 0 },
            { x: 0, y: 0 },
            { x: f.face, y: 0 },
            { x: 0, y: 1 },
            { x: -f.face, y: -1 },
          ];
          const pick = kOptions[Math.floor(Math.random() * kOptions.length)];
          this.performV1Action(f, 'Kick', pick);
        }
      }

      if (gap > 205 && gap < 430 && other.reaction !== 'fall' && f.chargeCd <= 0 && Math.random() < 0.36) {
        this.performV1Action(f, 'Dash', { x: f.face, y: 0 });
        f.chargeCd = 2.2;
      }
    }

    this.setGuard(f, f.plan === 'guard');
    if (f.plan === 'guard') return 0;
    if (f.plan === 'retreat') return -f.face;
    if (gap > preferredGap + 14) return f.face;
    if (gap < preferredGap - 28) return -f.face * 0.65;
    return 0;
  }

  private update(dt: number): void {
    if (this.running) {
      this.visualTime += dt;
      if (!this.watch) {
        this.inputClock += dt;
        for (const h of this.holds.values()) {
          h.time += dt;
          if (h.time >= HOLD_SECONDS && !h.fired) {
            h.fired = true;
            const p = this.fighters[0];
            if (p && !this.isV1Controlled(p)) {
              const iv = this.inputVector();
              if (h.name === 'Punch') this.performAction(p, 'Palm');
              else if (h.name === 'Kick' && iv.y >= -0.45 && p.airComboStage < 0) {
                this.performAction(p, 'SkyKick');
              } else if (h.name === 'Sweep') this.performAction(p, 'SweepKick');
            }
          }
        }
      }

      for (const f of this.fighters) {
        const rate = (100 * f.stats.special) / SPECIAL_REFILL_SECONDS;
        f.meter = Math.min(100, f.meter + rate * dt);
      }

      let elapsed = dt;
      const active = this.fighters.filter((f) => f.specialStage >= 0 || this.isV1UltimateActive(f));
      const launched = this.fighters.find((f) => f.finalLaunch && f.y > 0);
      if (this.koTime > 0) {
        elapsed *= 0.28;
      } else if (active.length > 0) {
        const finals = active.filter((f) => this.specialFinal(f) || this.isV1UltimateActive(f));
        const isRapid = active.some((f) => f.attack === 34 || f.attack === 35);
        if (finals.length > 0) {
          elapsed *= 0.78;
        } else if (isRapid) {
          elapsed *= 0.88;
        } else {
          elapsed *= 0.76;
        }
      } else if (launched) {
        elapsed *= launched.vy > -60 ? 0.52 : 1.58;
      }

      if (this.freeze > 0) {
        this.freeze -= dt;
        elapsed *= 0.16;
      }

      let rem = elapsed;
      while (rem > 0 && this.running) {
        const step = Math.min(rem, 1 / 60);
        this.tick(step);
        rem -= step;
      }

      const isSurvival = this.mode === 4 || this.mode === 5;
      if (this.running && !this.practice && this.koTime <= 0) {
        if (isSurvival) {
          this.survivalElapsed += dt;
          this.survivalLevelRemaining = Math.max(0, this.survivalLevelRemaining - dt);
          if (this.survivalLevelRemaining <= 0) {
            this.finishRound('timeout');
          }
        } else {
          this.roundRemaining = Math.max(0, this.roundRemaining - dt);
          if (this.roundRemaining <= 0) {
            this.finishRound('timeout');
          }
        }
      }
      if (this.koTime > 0) {
        this.koTime -= dt;
        if (this.koTime <= 0) {
          this.finishRound('ko');
        }
      }
    } else {
      // Gentle idle animation in menu preview
      this.phase += dt * 0.8;
      for (const f of this.fighters) {
        const g = resolvePose(f, this.phase);
        const waistAnchor = lerpV(g.hip, g.waist, 0.42);
        const idleWind = -f.face * 0.25;
        stepSashChain(f.headband, g.head, idleWind, 0.4, 7.5, dt);
        if (f.gender === 'female') {
          stepSashChain(f.ponytail, { x: g.head.x - f.face * 13, y: g.head.y - 3 }, idleWind * 1.1, 0.52, 7.0, dt);
        }
        stepSashChain(f.waistSash, waistAnchor, idleWind * 0.8, 0.55, 7.8, dt);
        stepSashChain(f.waistSashB, { x: waistAnchor.x - f.face * 3, y: waistAnchor.y + 2 }, idleWind - f.face * 0.2, 0.62, 6.8, dt);
        const hemAnchor = lerpV(g.hip, g.waist, 0.24);
        stepSashChain(
          f.hemLeft,
          { x: hemAnchor.x + f.face * 4, y: hemAnchor.y + 3 },
          idleWind * 0.14 + f.face * 0.05,
          6.8,
          8.6,
          dt
        );
        stepSashChain(
          f.hemRight,
          { x: hemAnchor.x - f.face * 4, y: hemAnchor.y + 3 },
          idleWind * 0.18 - f.face * 0.06,
          6.8,
          8.6,
          dt
        );
      }
    }
  }

  private tick(dt: number): void {
    this.frameCounter += 1;
    this.phase += dt;
    this.shake = Math.max(0, this.shake - dt * 42);
    this.announcementTime = Math.max(0, this.announcementTime - dt);
    this.mpMoveTime = Math.max(0, this.mpMoveTime - dt);
    this.levelBannerTime = Math.max(0, this.levelBannerTime - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer === 0) this.combo = 0;

    const player = this.fighters[0];
    if (!player) return;
    const isSurvivalMode = this.mode === 4 || this.mode === 5;
    let enemy = this.nearestEnemy(player);
    if (isSurvivalMode && this.watch) {
      const focused = this.fighters.slice(1).find((e) => e.hp > 0 && e.uid === this.survivalFocusUid);
      if (focused && Math.abs(enemy.x - player.x) > 85) {
        enemy = focused;
      }
    }
    let direction = this.inputVector().x;

    for (const f of this.fighters) {
      if (f.hp > 0 && f.attack < 0 && f.stun <= 0 && f.specialStage < 0 && f.throwCapturedByUid < 0) {
        let rival = f === player ? enemy : this.nearestEnemy(f);
        if (f === player && Math.abs(direction) > 0.35 && this.fighters.length > 2) {
          rival = this.nearestEnemy(f, Math.sign(direction));
        }
        const nextFace = Math.sign(rival.x - f.x);
        if (nextFace !== 0 && nextFace !== f.face) {
          captureTransitionFrom(f, resolvePose(f, this.phase), 0.11);
          f.face = nextFace;
          if (f.motion) {
            f.motion.face = nextFace;
            clampMotionFeet(f);
          }
        }
      }
    }

    const iv = this.inputVector();
    const threat = this.fighters
      .slice(1)
      .some(
        (e) =>
          e.hp > 0 &&
          (e.attack >= 0 || e.dash > 0 || e.specialStage >= 0 || e.airComboStage >= 0 || e.kickChainStage >= 0) &&
          Math.abs(player.x - e.x) < 205 &&
          Math.sign(e.x - player.x) === player.face
      );
    const holdingBack = direction * player.face < -0.25 && Math.abs(iv.y) < 0.65;
    const block =
      this.guardHeld ||
      this.keysDown.has('KeyL') ||
      (holdingBack && threat);
    this.setGuard(player, block);
    if (player.guard) player.crouching = false;

    // Unified V1 directional crouch (Down) & jump (Up / Up-Forward / Up-Back)
    if (!this.watch && this.isV1Controlled(player)) {
      const relDir = this.resolveRelativeDirection(iv, player.face);
      if (
        player.attack < 0 &&
        player.stun <= 0 &&
        player.specialStage < 0 &&
        player.dash <= 0 &&
        player.y <= 0 &&
        !player.guard &&
        player.evade === ''
      ) {
        player.crouching = relDir === 'down';
        if (player.crouching) direction = 0;

        if (relDir !== this.prevZoneDir) {
          if (relDir === 'up' || relDir === 'up-forward' || relDir === 'up-back') {
            this.performV1Action(player, 'jump', iv);
          }
        }
      } else if (player.attack < 0) {
        player.crouching = false;
      }
      this.prevZoneDir = relDir;
    }

    if (isSurvivalMode) {
      // 70:30 Main:Bystander engagement coordinator
      const aliveRivals = this.fighters.slice(1).filter((e) => e.hp > 0);
      const primaryUid = this.getPrimarySurvivalRivalUid();
      const mainRival = aliveRivals.find((e) => e.uid === primaryUid);
      const bystanderRival = aliveRivals.find((e) => e.uid !== primaryUid);
      this.survivalTurnTimer -= dt;
      const attackerAlive = aliveRivals.some((e) => e.uid === this.survivalAttackerUid);
      const mainBusyOrDown =
        mainRival !== undefined &&
        (mainRival.stun > 0.25 || mainRival.reaction === 'fall' || mainRival.retreat > 0);
      if (
        !attackerAlive ||
        this.survivalTurnTimer <= 0 ||
        (this.survivalAttackerUid === primaryUid && mainBusyOrDown && bystanderRival !== undefined)
      ) {
        if (aliveRivals.length === 1) {
          this.survivalAttackerUid = aliveRivals[0].uid;
          this.survivalTurnTimer = 1.25;
        } else if (mainRival && bystanderRival) {
          const pickMain = !mainBusyOrDown && Math.random() < 0.7;
          this.survivalAttackerUid = pickMain ? mainRival.uid : bystanderRival.uid;
          this.survivalTurnTimer = pickMain
            ? 1.35 + Math.random() * 0.65
            : 1.15 + Math.random() * 0.55;
        }
      }
    }

    if (this.watch) direction = this.aiMove(player, enemy, dt);
    this.advanceFighter(player, direction, dt);
    for (const rival of this.fighters.slice(1)) {
      this.advanceFighter(rival, this.aiMove(rival, player, dt), dt);
    }

    // Body separation
    for (let i = 0; i < this.fighters.length; i++) {
      for (let j = i + 1; j < this.fighters.length; j++) {
        const a = this.fighters[i];
        const b = this.fighters[j];
        if (a.hp <= 0 || b.hp <= 0) continue;
        if (a.throwCapturedByUid === b.uid || b.throwCapturedByUid === a.uid) continue;
        if (
          (((a.specialStage === 3 && a.specialKind === 2) ||
            (a.specialStage === 6 && a.style === 1 && a.specialKind === 0) ||
            (a.specialStage === 2 && a.style === 3 && a.specialKind === 0)) &&
            !a.specialCrossed &&
            a.specialTarget === b.uid) ||
          (((b.specialStage === 3 && b.specialKind === 2) ||
            (b.specialStage === 6 && b.style === 1 && b.specialKind === 0) ||
            (b.specialStage === 2 && b.style === 3 && b.specialKind === 0)) &&
            !b.specialCrossed &&
            b.specialTarget === a.uid)
        ) {
          continue;
        }
        const isBarrage = [32, 33, 34, 35].includes(a.attack) || [32, 33, 34, 35].includes(b.attack);
        const minSep =
          Math.round(52 + (a.stats.torsoScale + b.stats.torsoScale) * 11.5) +
          (isBarrage ? 20 : 0);
        if (Math.abs(a.y - b.y) < 65 && Math.abs(a.x - b.x) < minSep) {
          const mid = (a.x + b.x) * 0.5;
          const halfSep = minSep * 0.5;
          const s = a.x < b.x ? 1 : -1;
          a.x = clamp(mid - s * halfSep, LEFT_EDGE, RIGHT_EDGE);
          b.x = clamp(mid + s * halfSep, LEFT_EDGE, RIGHT_EDGE);
          clampMotionFeet(a);
          clampMotionFeet(b);
        }
      }
    }

    // Contact & Attack-vs-Attack Clash resolution
    const contacts: Contact[] = [];
    if (this.koTime <= 0) {
      const ordered = this.fighters
        .slice(1)
        .sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
      const prevTip = player.lastTip;
      for (const rival of ordered) {
        if (rival.hp <= 0) continue;
        player.lastTip = prevTip;
        const c1 = this.findContact(player, rival);
        const c2 = this.findContact(rival, player);
        if (c1 && c2 && c1.a.specialStage < 0 && c2.a.specialStage < 0) {
          this.resolveClash(c1, c2);
        } else {
          if (c1) contacts.push(c1);
          if (c2) contacts.push(c2);
        }
      }
    }

    for (const c of contacts) {
      if (c.a.hp > 0 && (c.a.attack >= 0 || c.a.specialKind === 0)) {
        this.applyContact(c);
      }
    }

    // Dynamic cinematic camera tracking & zoom
    const focusRival = this.nearestEnemy(player);
    const midpointX = (player.x + focusRival.x) * 0.5;
    const gap = Math.abs(player.x - focusRival.x);
    const targetCamX = clamp(
      lerp(player.x, midpointX, 0.35) - VIEWPORT_W * 0.5,
      -260,
      RIGHT_EDGE - VIEWPORT_W * 0.5 + 180
    );
    this.cameraX = lerp(this.cameraX, targetCamX, 1 - Math.exp(-dt * 7.5));

    const inSuper = this.fighters.some((f) => f.specialStage >= 0 || this.isV1UltimateActive(f));
    const targetZoom =
      this.koTime > 0
        ? 1.15
        : inSuper
        ? 1.12
        : gap < 220
        ? 1.07
        : gap > 520
        ? 0.96
        : 1.02;
    this.cameraZoom = lerp(this.cameraZoom, targetZoom, 1 - Math.exp(-dt * 5.2));

    this.eclipseAlpha = Math.max(0, this.eclipseAlpha - dt * 1.45);
    this.superFlash = Math.max(0, this.superFlash - dt * 1.35);

    // Step VFX
    for (const e of this.effects) {
      e.life -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 150 * dt;
    }
    this.effects = this.effects.filter((e) => e.life > 0);

    for (const b of this.blood) {
      b.life -= dt;
      if (!b.splat) {
        b.px = b.x;
        b.py = b.y;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 420 * dt;
        if (b.y >= FLOOR_Y - 1) {
          b.y = FLOOR_Y - 1;
          b.splat = true;
          b.vx = 0;
          b.vy = 0;
          b.life = Math.min(b.life, 0.25);
        }
      }
    }
    this.blood = this.blood.filter((b) => b.life > 0);

    for (const d of this.dust) {
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.exp(-dt * 4.5);
      d.vy *= Math.exp(-dt * 4.0);
      const age = 1 - clamp(d.life / d.maxLife, 0, 1);
      d.radius = lerp(d.radius, d.maxRadius, clamp(dt * 8.5 + age * 0.08, 0, 1));
    }
    this.dust = this.dust.filter((d) => d.life > 0);

    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);

    for (const w of this.waves) w.life -= dt;
    this.waves = this.waves.filter((w) => w.life > 0);

    for (const t of this.trails) t.life -= dt;
    this.trails = this.trails.filter((t) => t.life > 0);

    for (const s of this.smears) s.life -= dt;
    this.smears = this.smears.filter((s) => s.life > 0);

    for (const c of this.cracks) c.life -= dt;
    this.cracks = this.cracks.filter((c) => c.life > 0);

    for (const sl of this.slashLines) sl.life -= dt;
    this.slashLines = this.slashLines.filter((sl) => sl.life > 0);

    for (const hs of this.hitSparks) hs.life -= dt;
    this.hitSparks = this.hitSparks.filter((hs) => hs.life > 0);

    const isSurvival = this.mode === 4 || this.mode === 5;
    if (this.practice) {
      for (const f of this.fighters) f.hp = MAX_HP;
    } else {
      for (const rival of this.fighters.slice(1)) {
        if (rival.hp <= 0 && rival.reaction !== 'ko') {
          rival.reaction = 'ko';
          rival.reactionT = 0;
          rival.stun = 9;
          rival.attack = -1;
          rival.specialStage = -1;
          rival.queue = '';
          rival.pendingActions = [];
          rival.vy = 135;
          rival.y = Math.max(rival.y, 1);
          if (isSurvival) {
            const diedSide = Math.sign(rival.x - player.x) || (rival.face < 0 ? 1 : -1);
            this.survivalPendingSides.push(diedSide);
            this.survivalKills += 1;
            this.waveKills += 1;
            if (player.hp > 0) {
              player.hp = Math.min(player.maxHp, player.hp + 16);
            }
            if (this.waveKills >= this.waveTarget) {
              if (this.stage >= 3 && this.wave >= 5) {
                this.announce('SURVIVAL CLEARED · ALL 3 LEVELS VICTORY!', 4.5);
              } else if (this.wave < 5 && player.hp > 0) {
                this.wave += 1;
                this.waveKills = 0;
                this.waveTarget = this.waveEnemyCount(this.stage, this.wave);
                player.hp = Math.min(player.maxHp, player.hp + 24);
                this.audio.playSfx('power', this.settings.soundEnabled, 0.25);
                this.levelBanner = `LEVEL ${this.stage} / 3 · WAVE ${this.wave} / 5`;
                this.levelBannerTime = 2.0;
                this.announce(`Survival · Level ${this.stage}/3 · Wave ${this.wave}/5`, 2.4);
              } else if (this.stage < 3 && player.hp > 0) {
                this.stage += 1;
                this.wave = 1;
                this.waveKills = 0;
                this.waveTarget = this.waveEnemyCount(this.stage, 1);
                player.hp = Math.min(player.maxHp, player.hp + 85);
                this.survivalLevelRemaining = 90;
                if (this.mode === 4) {
                  this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.stage);
                }
                this.audio.playSfx('power', this.settings.soundEnabled, 0.35);
                this.levelBanner =
                  this.stage === 3
                    ? 'FINAL LEVEL 3 / 3 · WAVE 1 / 5'
                    : `LEVEL ${this.stage} / 3 · WAVE 1 / 5`;
                this.levelBannerTime = 2.2;
                this.announce(`Survival · Level ${this.stage}/3 · Wave 1/5`, 2.6);
              }
            }
          }
        }
      }
    }

    if (isSurvival) {
      // Remove defeated enemies after they lie flat on the floor for 5 seconds
      this.fighters = this.fighters.filter(
        (e) => e === player || e.hp > 0 || e.reactionT <= 5.0
      );

      // Spawn replacement silhouette enemies for the current wave (max 2 active simultaneously)
      const aliveRivals = this.fighters.slice(1).filter((e) => e.hp > 0);
      const aliveCount = aliveRivals.length;
      const waveAccounted = this.waveKills + aliveCount;
      if (aliveCount < 2 && waveAccounted < this.waveTarget && player.hp > 0 && this.koTime <= 0) {
        this.survivalSpawnTimer -= dt;
        if (this.survivalSpawnTimer <= 0) {
          const occupiedSides = new Set(
            aliveRivals.map((e) => Math.sign(e.x - player.x) || (e.face < 0 ? 1 : -1))
          );
          let side = this.survivalPendingSides.shift() ?? this.survivalNextSide;
          if (occupiedSides.has(side)) {
            side = -side;
          }
          if (side < 0 && player.x < LEFT_EDGE + 95) side = 1;
          else if (side > 0 && player.x > RIGHT_EDGE - 95) side = -1;
          this.survivalNextSide = -side;
          const styleId = (this.settings.styleChoice + this.nextSurvivalUid) % 4;
          const fresh = this.spawnSurvivalEnemy(side, styleId);
          this.fighters.push(fresh);
          this.survivalSpawnTimer = 0.75;
        }
      } else {
        this.survivalSpawnTimer = 0.4;
      }
    }

    const survivalCleared =
      isSurvival && this.stage >= 3 && this.wave >= 5 && this.waveKills >= this.waveTarget;
    if (
      !this.practice &&
      (player.hp <= 0 || survivalCleared || (!isSurvival && this.fighters.slice(1).every((e) => e.hp <= 0))) &&
      this.koTime <= 0
    ) {
      this.koTime = 2.8;
      this.audio.playSfx('ko', this.settings.soundEnabled);
      this.announce(survivalCleared ? 'LEVEL 3 CLEARED · VICTORY!' : 'KNOCKOUT · Slow Motion', 4.0);
      for (const f of this.fighters) {
        if (f.hp <= 0) {
          f.reaction = 'ko';
          f.reactionT = 0;
          f.stun = 5;
          f.vy = 165;
          f.y = Math.max(f.y, 1);
        }
      }
    }
  }

  private advanceFighter(f: Fighter, dir: number, dt: number): void {
    const wasStunned = f.stun > 0;
    const wasLanding = f.land > 0;
    const landingPose = wasLanding ? resolvePose(f, this.phase) : null;
    f.transitionElapsed += dt;

    f.juggle = Math.max(0, f.juggle - dt);
    f.focus = Math.max(0, f.focus - dt);
    f.stun = Math.max(0, f.stun - dt);
    f.cooldown = Math.max(0, f.cooldown - dt);
    if (f.attack < 0 && f.queue === '' && f.comboChainTimer > 0) {
      f.comboChainTimer = Math.max(0, f.comboChainTimer - dt);
      if (f.comboChainTimer === 0) {
        f.indices = [0, 0, 0];
      }
    }
    f.parry = Math.max(0, f.parry - dt);
    f.guardCd = Math.max(0, f.guardCd - dt);
    f.guardLock = Math.max(0, f.guardLock - dt);
    f.guardRecoil = Math.max(0, f.guardRecoil - dt * 6.5);
    f.sweepCd = Math.max(0, f.sweepCd - dt);
    f.smackCd = Math.max(0, f.smackCd - dt);
    f.gutBend = Math.max(0, f.gutBend - dt * (f.stun > 0 ? 0.35 : 2.6));
    f.dashCd = Math.max(0, f.dashCd - dt);
    f.evadeCd = Math.max(0, f.evadeCd - dt);
    f.counterActive = Math.max(0, f.counterActive - dt);
    f.braceActive = Math.max(0, f.braceActive - dt);
    f.deflectCueTimer = Math.max(0, f.deflectCueTimer - dt);
    f.sweepTokenTimer = Math.max(0, f.sweepTokenTimer - dt);
    if (f.sweepTokenTimer === 0) {
      f.sweepTokenTargetUid = -1;
      f.sweepTokenFromId = '';
    }
    f.v1LandingTimer = Math.max(0, f.v1LandingTimer - dt);
    if (f.v1LandingTimer === 0 && f.v1LandingConfirm) {
      f.v1LandingConfirm = false;
      f.v1LandingMoveId = '';
    }
    if (f.attack < 0 && f.y <= 4) {
      f.v1RecoveryElapsedF += dt * 60;
    }
    if (this.freeze <= 0 && f.bufferedInput) {
      f.bufferedInput.ttlF -= dt * 60;
      if (f.bufferedInput.ttlF <= 0) {
        f.bufferedInput = null;
      }
    }
    if (f.v1ComboWindow > 0) {
      f.v1ComboWindow = Math.max(0, f.v1ComboWindow - dt);
      if (f.v1ComboWindow === 0 && f.attack < 0) {
        f.v1LastHitMoveId = '';
        f.v1LastHitConnected = false;
        f.v1LastHitBlocked = false;
        f.v1RouteContext = '';
        f.v1TerminalChain = false;
      }
    }
    if (f.craneComboWindow > 0) {
      f.craneComboWindow = Math.max(0, f.craneComboWindow - dt);
      if (f.craneComboWindow === 0 && f.attack < 0) {
        f.craneLastHitMoveId = '';
        f.craneLastHitConnected = false;
      }
    }
    for (const k of Object.keys(f.specialCooldowns)) {
      const next = f.specialCooldowns[k] - dt;
      if (next <= 0) delete f.specialCooldowns[k];
      else f.specialCooldowns[k] = next;
    }
    if (f.stun <= 0 && f.y <= 1 && f.reaction === '' && !f.knockdown) {
      f.comboHitCount = 0;
      f.v1JuggleLaunched = false;
      f.v1JuggleAirHit = false;
    }
    if (f.stun > 0 || f.y > 1 || f.knockdown) {
      if (f.attack < 0) f.crouching = false;
    }
    f.land = Math.max(0, f.land - dt);
    f.wallCd = Math.max(0, f.wallCd - dt);
    f.flash = Math.max(0, f.flash - dt);
    f.chargeCd = Math.max(0, f.chargeCd - dt);
    f.invulnerable = Math.max(0, f.invulnerable - dt);

    if (wasLanding && f.land <= 0 && landingPose) {
      if (f.reaction === 'landing') f.reaction = '';
      captureTransitionFrom(f, landingPose, 0.12);
    }

    f.energy = Math.min(100, f.energy + dt * (f.guard ? 0 : f.attack < 0 ? 12.5 : 3.2));
    if (f.evade !== '') {
      f.evadeT += dt;
      const evadeDur = f.evadeDuration > 0 ? f.evadeDuration : 0.65;
      if (f.evadeT > evadeDur) {
        f.evade = '';
        f.evadeDuration = 0;
        if (f.attack < 0) {
          f.crouching = false;
          if (f.dash <= 0 && this.getV1Move(f)?.category === 'dash') {
            f.v1MoveId = '';
            f.v1RouteContext = '';
          }
        }
      }
    }
    f.hurtLoad = Math.max(0, f.hurtLoad - dt * 6);
    if (f.retreat > 0) {
      f.retreat = Math.max(0, f.retreat - dt);
      if (f.retreat === 0) f.rest = RETREAT_REENGAGE_DELAY;
    } else if (f.rest > 0) {
      f.rest = Math.max(0, f.rest - dt);
    }

    if (f.reaction !== '') {
      const prevReactionPose = resolvePose(f, this.phase);
      f.reactionT += dt;
      if (f.reaction === 'fall' && f.knockdownStage !== '') {
        const total = f.reactionT + f.stun;
        const frac = total > 0 ? f.reactionT / total : 1;
        f.knockdownStage = frac < 0.34 ? 'fall' : frac < 0.72 ? 'down' : 'getup';
        if (f.stun <= 0) {
          captureTransitionFrom(f, prevReactionPose, 0.12);
          f.reaction = '';
          f.knockdownStage = '';
        }
      } else if (f.reactionT > (f.reaction === 'fall' ? 1.58 : 1.25) && f.reaction !== 'ko') {
        captureTransitionFrom(f, prevReactionPose, 0.14);
        f.reaction = '';
      }
    }

    if (f.throwCapturedByUid >= 0) {
      const captor = this.fighters.find((e) => e.uid === f.throwCapturedByUid);
      const captorActive =
        captor &&
        captor.hp > 0 &&
        captor.stun <= 0 &&
        (captor.attack === 59 || captor.grapplePhase === 'captured' || captor.grapplePhase === 'slam');
      if (!captorActive) {
        f.throwCapturedByUid = -1;
        f.knockdown = f.y > 10;
      } else {
        f.vx = 0;
        f.vy = 0;
        const curPose = resolvePose(f, this.phase);
        const waistAnchor = lerpV(curPose.hip, curPose.waist, 0.42);
        stepSashChain(f.headband, curPose.head, -f.throwDir * 1.4, 0.35, 7.5, dt);
        if (f.gender === 'female') {
          stepSashChain(f.ponytail, { x: curPose.head.x - f.face * 13, y: curPose.head.y - 3 }, -f.throwDir * 1.6, 0.48, 7.0, dt);
        }
        stepSashChain(f.waistSash, waistAnchor, -f.throwDir * 1.2, 0.58, 7.8, dt);
        stepSashChain(f.waistSashB, { x: waistAnchor.x - f.face * 3, y: waistAnchor.y + 2 }, -f.throwDir * 1.3, 0.65, 6.8, dt);
        const hemAnchor = lerpV(curPose.hip, curPose.waist, 0.24);
        stepSashChain(f.hemLeft, { x: hemAnchor.x - 5, y: hemAnchor.y + 3 }, -f.throwDir * 0.35, 6.8, 8.6, dt);
        stepSashChain(f.hemRight, { x: hemAnchor.x + 5, y: hemAnchor.y + 3 }, -f.throwDir * 0.35, 6.8, 8.6, dt);
        return;
      }
    }

    if (wasStunned && f.stun <= 0 && f.specialStage >= 0) {
      f.stun = 1e-5;
      captureTransitionFrom(f, resolvePose(f, this.phase), 0.11);
      f.stun = 0;
      f.lastTip = null;
      f.visualTip = null;
    }

    const activeVm = f.specialStage < 0 && this.isV1Controlled(f) ? this.getV1Move(f) : null;

    if (f.stun > 0) {
      f.vx *= Math.exp(-dt * 3.8);
    } else if (f.specialStage >= 0) {
      const other = this.comboTarget(f);
      if (!other) {
        this.cancelSpecial(f);
      } else {
        if (f.specialCharge > 0) {
          f.specialCharge = Math.max(0, f.specialCharge - dt);
          f.vx = 0;
        } else {
          const isShadowMistCross = f.style === 3 && f.specialKind === 0 && f.specialStage === 2;
          const isCraneVaultCross = f.style === 1 && f.specialKind === 0 && f.specialStage === 6;
          const isCrossVault =
            !f.specialCrossed &&
            (isShadowMistCross ||
              isCraneVaultCross ||
              (f.specialStage === 3 && f.specialKind === 2));
          if (isCrossVault) {
            f.crossTime += dt;
            f.vx = f.face * (isShadowMistCross ? 740 : isCraneVaultCross ? 560 : 490);
            const crossMax = isShadowMistCross ? 0.14 : isCraneVaultCross ? 0.38 : 0.68;
            if ((other.x - f.x) * f.face < (isShadowMistCross ? -66 : -78) || f.crossTime > crossMax) {
              captureTransitionFrom(f, resolvePose(f, this.phase), 0.08);
              f.specialCrossed = true;
              f.face = other.x > f.x ? 1 : -1;
              f.attackFacing = f.face;
              if (f.motion) {
                f.motion.face = f.face;
                clampMotionFeet(f);
              }
              f.lastTip = null;
            }
          } else {
            if (f.attackT < 0.08 && !MOVES[f.attack]?.isBackAttack) f.face = other.x > f.x ? 1 : -1;
            const distance = Math.abs(other.x - f.x);
            if (f.style === 1 && f.specialKind === 0 && f.specialStage === 0) {
              // C45 opening strike does not magnetically warp across large gaps
              f.vx = f.face * (distance > 92 ? 210 : 35);
            } else {
              const isMountainRush = f.attack === 32 || f.attack === 33;
              const isCraneRush = f.style === 1 && f.specialKind === 0;
              const isTigerRush = f.style === 2 && f.specialStage >= 0;
              const isShadowRush = f.style === 3 && f.specialStage >= 0;
              const desired =
                f.attack === 17 || f.attack === 46 || f.attack === 58
                  ? 86
                  : [32, 33, 34, 35].includes(f.attack)
                  ? 114
                  : f.attack === 36
                  ? 70
                  : [52, 54, 55, 57].includes(f.attack)
                  ? 82
                  : [6, 14, 15].includes(f.attack)
                  ? 54
                  : f.attack === 10
                  ? 68
                  : f.specialKind === 2
                  ? 78
                  : isCraneRush
                  ? 88
                  : 86;
              const maxRushSpeed = isMountainRush
                ? 780
                : isCraneRush || isShadowRush
                ? 680
                : isTigerRush
                ? 620
                : f.specialKind > 0
                ? 560
                : 440;
              f.vx =
                f.face *
                clamp(
                  (distance - desired) * (isMountainRush ? 16 : isCraneRush || isShadowRush ? 14 : 12),
                  [32, 33, 34, 35].includes(f.attack)
                    ? -240
                    : f.attack === 17 || f.attack === 46 || f.attack === 58
                    ? -160
                    : 0,
                  maxRushSpeed
                );
              if (f.attack === 34 || f.attack === 35) {
                const handOffset = Math.round(f.stats.limbScale * 10 + other.stats.torsoScale * 14);
                f.contactClampDist = Math.min(
                  f.contactClampDist ?? 999,
                  Math.max(46, distance - handOffset)
                );
              }
            }
          }

          if (
            (f.specialKind === 1 ||
              f.attack === 32 ||
              f.attack === 33 ||
              (f.style === 1 && f.specialKind === 0 && f.specialStage >= 1) ||
              (f.style === 2 && (f.attack === 54 || f.attack === 55)) ||
              (f.style === 3 && f.specialStage >= 0)) &&
            f.specialCharge <= 0 &&
            Math.abs(f.vx) > 150 &&
            this.frameCounter % 2 === 0
          ) {
            this.trails.push({
              pose: resolvePose(f, this.phase),
              color: f.auraColor,
              face: f.face,
              gender: f.gender,
              style: f.style,
              headbandColor: f.headbandColor,
              naked: f.naked,
              life: 0.17,
              maxLife: 0.17,
            });
          }

          if (f.attack === 36 && !f.hit && f.attackT < 0.24 && Math.abs(other.x - f.x) < 130) {
            other.y = lerp(other.y, 76, 1 - Math.exp(-dt * 16));
            other.vy = 0;
            other.stun = Math.max(other.stun, 0.35);
          }

          if (f.specialKind === 2 && f.specialStage > 0) {
            const targetY = Math.min(185, Math.max(28, other.y + (f.attack === 17 ? 117 : 46)));
            f.vy = clamp((targetY - f.y) * 18, -420, 550);
          } else if (f.style === 1 && f.specialKind === 0 && f.specialStage >= 4) {
            const targetY = Math.min(
              185,
              f.specialStage === 6 && !f.specialCrossed
                ? Math.max(60, other.y + 74)
                : f.attack === 46
                ? Math.max(46, other.y + 52)
                : Math.max(30, other.y + 18)
            );
            f.vy = clamp((targetY - f.y) * 16, -340, 460);
          }
        }
      }
    } else if (f.airComboStage >= 1 && f.airComboStage <= 3) {
      // Keep attacker suspended at opponent face level during the 3 rapid face kicks (never kicking up from the floor)
      const target = this.nearestEnemy(f, f.face);
      const dist = Math.abs(target.x - f.x);
      f.vx = f.face * clamp((dist - 82) * 8, -110, 240);
      const faceLevelY = clamp(Math.max(82, target.y + 8), 80, 142);
      if (f.y < faceLevelY - 4) {
        f.vy = clamp((faceLevelY - f.y) * 14, 40, 260);
      } else {
        f.vy = clamp((faceLevelY - f.y) * 6, -90, 90);
      }
    } else if (f.aerialDrive > 0 && f.attack === 13) {
      f.aerialDrive = Math.max(0, f.aerialDrive - dt);
      f.vx = f.face * lerp(260, 560, clamp(f.aerialDrive / 0.48, 0, 1)) * f.stats.speed;
      if (f.attackT >= 0.06 && f.attackT < 0.28 && f.y < 135) {
        f.vy = Math.max(f.vy, -85);
      }
    } else if (f.evade === 'rollForward' || f.evade === 'rollBack') {
      f.vx = (f.evade === 'rollForward' ? 1 : -1) * f.face * 475;
    } else if (f.dash > 0) {
      f.dash -= dt;
      if (activeVm && activeVm.category === 'dash' && f.dashTotal > 0 && activeVm.routeTravelH) {
        f.vx = (activeVm.routeTravelH * STAGE_H * f.face) / f.dashTotal;
      } else {
        f.vx = f.dashDir * 640 * f.stats.speed;
      }
      if (f.dash <= 0) {
        f.dash = 0;
        if (f.attack < 0) {
          f.vx = f.dashDir * 140;
          if (activeVm && activeVm.category === 'dash' && f.evade === '') {
            f.v1MoveId = '';
            f.v1RouteContext = '';
            f.v1TravelRemainingPx = 0;
            f.v1TravelSpeedPx = 0;
          }
        }
      }
      if (this.frameCounter % 3 === 0) {
        this.trails.push({
          pose: resolvePose(f, this.phase),
          color: activeVm?.ultimate ? f.auraColor : f.color,
          face: f.face,
          gender: f.gender,
          style: f.style,
          headbandColor: f.headbandColor,
          naked: f.naked,
          life: 0.17,
          maxLife: 0.17,
        });
      }
      if (f.y <= 1 && this.frameCounter % 2 === 0) {
        this.spawnBurst(f.x - f.dashDir * 14, FLOOR_Y - 2, '#c8bfa9', 2);
      }
    } else if (activeVm && f.attack >= 0) {
      const elapsedF = f.attackT * 60;
      const frontEnemy = this.nearestEnemy(f, f.face);
      const frontGap = Math.abs(frontEnemy.x - f.x);

      if (activeVm.airborneSpec) {
        const spec = activeVm.airborneSpec;
        if (!f.airDash && f.y <= 1 && spec.takeoffF > 0 && elapsedF >= spec.takeoffF) {
          f.airDash = true;
          f.y = 1;
          const peakPx = Math.max(22, spec.peakH * STAGE_H);
          f.vy = capAirLaunchVy(f.y, Math.sqrt(2 * GRAVITY * peakPx), MAX_AIR_APEX_Y);
          const flightSec = Math.max(0.22, spec.flightF / 60);
          f.vx = f.face * ((spec.forwardH * STAGE_H) / flightSec);
          if (f.attack === 13) f.aerialDrive = 0.42;
          this.audio.playSfx('jump', this.settings.soundEnabled);
        }
        if (
          spec.vaultCross &&
          !f.specialCrossed &&
          f.y > 10 &&
          elapsedF >= spec.takeoffF &&
          frontEnemy.hp > 0 &&
          (frontEnemy.x - f.x) * f.face < -28
        ) {
          captureTransitionFrom(f, resolvePose(f, this.phase), 0.06);
          f.specialCrossed = true;
          f.face = frontEnemy.x > f.x ? 1 : -1;
          f.attackFacing = f.face;
          if (f.motion) {
            f.motion.face = f.face;
            clampMotionFeet(f);
          }
          f.lastTip = null;
        }
      }

      if (activeVm.retreatThenReturn) {
        const rtr = activeVm.retreatThenReturn;
        const startupF = getMoveStartupFrames(activeVm, f.v1AirStarted);
        if (elapsedF < rtr.retreatEndF) {
          f.vx = -f.face * ((rtr.retreatH * STAGE_H) / Math.max(1 / 60, rtr.retreatEndF / 60));
        } else if (elapsedF < rtr.brakeEndF) {
          f.vx = 0;
        } else if (elapsedF < startupF) {
          const retSec = Math.max(1 / 60, (startupF - rtr.brakeEndF) / 60);
          f.vx = f.face * ((rtr.returnH * STAGE_H) / retSec);
        } else {
          f.vx = lerp(f.vx, 0, 1 - Math.exp(-dt * 18));
        }
      } else if (Math.abs(f.v1TravelRemainingPx) > 1) {
        const movingFwd = f.v1TravelSpeedPx > 0;
        if (movingFwd && frontGap < 50 && !activeVm.airborneSpec?.vaultCross) {
          f.v1TravelRemainingPx = 0;
          f.v1TravelSpeedPx = 0;
          f.vx = 0;
        } else {
          const stepPx = f.v1TravelSpeedPx * dt;
          f.vx = f.face * f.v1TravelSpeedPx;
          if (Math.abs(stepPx) >= Math.abs(f.v1TravelRemainingPx)) {
            f.v1TravelRemainingPx = 0;
            f.v1TravelSpeedPx = 0;
          } else {
            f.v1TravelRemainingPx -= stepPx;
          }
        }
      } else if (f.y <= 1) {
        f.vx = lerp(f.vx, 0, 1 - Math.exp(-dt * 18));
      }

      if (activeVm.ultimate && Math.abs(f.vx) > 140 && this.frameCounter % 2 === 0) {
        this.trails.push({
          pose: resolvePose(f, this.phase),
          color: f.auraColor,
          face: f.face,
          gender: f.gender,
          style: f.style,
          headbandColor: f.headbandColor,
          naked: f.naked,
          life: 0.17,
          maxLife: 0.17,
        });
      }
    } else if (f.kickChainStage >= 0 && f.kickChainStage <= 3) {
      const target = this.nearestEnemy(f, f.face);
      const dist = Math.abs(target.x - f.x);
      f.vx = f.face * clamp((dist - 78) * 8.5, -60, 260);
    } else {
      const mpGap = this.isSurvivalEnemy(f) && this.fighters[0] ? Math.abs(this.fighters[0].x - f.x) : 0;
      const survivalSprint =
        this.isSurvivalEnemy(f) &&
        f.attack < 0 &&
        f.stun <= 0 &&
        f.retreat <= 0 &&
        !f.guard &&
        dir * f.face > 0 &&
        mpGap > 175;
      const walkMult = WALK_SPEED_MULTIPLIER[fighterIdFromStyle(f.style)];
      const isV1Walk = this.isV1Controlled(f);
      const baseSpeed =
        f.retreat > 0 || f.guard
          ? 110
          : f.attack >= 0
          ? 85
          : dir * f.face < 0
          ? isV1Walk
            ? 145 * walkMult.backward
            : 145
          : survivalSprint
          ? 355
          : isV1Walk
          ? 195 * walkMult.forward
          : 195;
      const frontEnemy = this.nearestEnemy(f, f.face);
      const frontGap = Math.abs(frontEnemy.x - f.x);
      let lungePush = 0;
      if (f.attack >= 0 && !f.hit && frontGap >= 62 && !isV1Walk) {
        const atkSpec = MOVES[f.attack];
        const atkDur = this.getAttackDuration(f);
        const prog = f.attackT / Math.max(0.05, atkDur);
        if (atkSpec.isBackAttack) {
          lungePush = 0;
        } else if (
          [1, 7, 14, 15, 24, 25, 28, 29, 30, 32, 33, 40, 41, 47, 52, 54, 55, 57, 63, 66, 74].includes(f.attack)
        ) {
          lungePush = prog >= 0.1 && prog <= 0.44 ? f.face * 92 : f.face * 24;
        } else if (atkSpec.limb === 'foot' && f.y <= 1) {
          lungePush = prog <= 0.34 ? f.face * 16 : 0;
        } else {
          lungePush = f.face * 36;
        }
      }
      const speedFactor = isV1Walk ? 1.0 : f.stats.speed;
      const targetVx = dir * baseSpeed * speedFactor + lungePush;
      f.vx = lerp(f.vx, targetVx, 1 - Math.exp(-dt * 16));
    }

    const oldX = f.x;
    f.x = clamp(f.x + f.vx * dt, LEFT_EDGE, RIGHT_EDGE);
    f.springChestLag = lerp(f.springChestLag, clamp(f.vx * 0.04, -14, 14), 1 - Math.exp(-dt * 14));
    f.gait += Math.abs(f.x - oldX) / 132;
    f.walk = lerp(f.walk, clamp(Math.abs(f.vx) / 175, 0, 1), 1 - Math.exp(-dt * 10));

    const other = this.nearestEnemy(f);
    const prevState = f.motion?.state ?? '';
    const prevPose = resolvePose(f, this.phase);
    advanceMotion(f, other, f.x - oldX, dt, this.running);
    if (f.motion && f.motion.state !== prevState && f.motion.state !== 'action') {
      captureTransitionFrom(f, prevPose, 0.16);
    }

    if ((f.x <= LEFT_EDGE || f.x >= RIGHT_EDGE) && f.stun > 0 && f.wallCd <= 0) {
      f.wallCd = 0.8;
      f.vx = -f.vx * 0.35;
      if (f.reaction !== 'ko') {
        f.reaction = 'stagger';
        f.reactionT = 0;
      }
      this.spawnBurst(f.x, FLOOR_Y - 80, '#becbc1', 10);
    }

    if (f.y > 0 || f.vy !== 0) {
      const landingSpeed = f.vy;
      if (f.airComboStage >= 1 && f.airComboStage <= 3) {
        // Track controlled face-level hang smoothly during the 3 face kicks before gravity drops
        f.y += f.vy * dt;
      } else {
        f.y += f.vy * dt;
        f.vy -= GRAVITY * dt;
      }
      if (f.specialStage < 0 && !activeVm?.airborneSpec) {
        if (f.y > MAX_AIR_APEX_Y && f.vy > 0) {
          f.vy *= Math.exp(-dt * 12);
        }
        if (f.y > HARD_MAX_AIR_Y) {
          f.y = HARD_MAX_AIR_Y;
          f.vy = Math.min(f.vy, -40);
        }
      }
      if (f.reaction === 'ko') f.vx *= Math.exp(-dt * 0.8);
      if (f.y <= 0) {
        const wasFinalLaunch = f.finalLaunch;
        const wasKnockdown = f.knockdown;
        captureTransitionFrom(f, resolvePose(f, this.phase), 0.1);
        f.y = 0;
        f.vy = 0;
        f.land = 0.2;
        f.airDash = false;
        f.juggle = 0;
        f.airComboStage = -1;
        f.finalLaunch = false;
        f.v1UsedAirAction = false;
        if (f.v1LandingPending) {
          f.v1LandingPending = false;
          f.v1LandingConfirm = true;
          f.v1LandingTimer = 14 / 60;
          f.v1RecoveryElapsedF = 0;
        }
        if (
          !f.knockdown &&
          f.stun <= 0 &&
          ['head', 'body', 'twist', 'stagger'].includes(f.reaction)
        ) {
          f.reaction = '';
        }
        if (f.knockdown && f.reaction !== 'ko') {
          f.reaction = 'fall';
          f.reactionT = 0;
          f.knockdown = false;
          if (f.knockdownStage !== '' || this.isV1Controlled(f)) {
            f.knockdownStage = 'fall';
            f.stun = wasFinalLaunch ? 68 / 60 : 58 / 60;
          } else {
            f.stun = 1.58;
          }
          this.cracks.push({ x: f.x, y: FLOOR_Y + 2, life: 1.5, maxLife: 1.5, scale: 1.18 });
        }
        this.rings.push({
          x: f.x,
          y: FLOOR_Y - 3,
          life: 0.24,
          maxLife: 0.24,
          heavy: true,
          color: '#e9b080',
          angle: 0,
        });
        this.spawnBurst(f.x, FLOOR_Y, '#c5c3b4', 10);
        this.audio.playSfx('landing', this.settings.soundEnabled);
        if ((wasFinalLaunch || landingSpeed < -520) && f.reaction !== 'ko') {
          this.cracks.push({
            x: f.x,
            y: FLOOR_Y + 2,
            life: 2.1,
            maxLife: 2.1,
            scale: wasFinalLaunch ? 1.95 : 1.75,
          });
          this.rings.push(
            {
              x: f.x,
              y: FLOOR_Y - 3,
              life: 0.36,
              maxLife: 0.36,
              heavy: true,
              color: '#f4976c',
              angle: 0,
            },
            {
              x: f.x,
              y: FLOOR_Y - 3,
              life: 0.3,
              maxLife: 0.3,
              heavy: true,
              color: '#f8e6b4',
              angle: 0.35,
            }
          );
          this.spawnBurst(f.x, FLOOR_Y - 4, '#d9c6a3', 26);
          this.spawnGroundDust(f.x, wasFinalLaunch ? 1.55 : 1.32);
          this.shake = Math.max(this.shake, wasFinalLaunch ? 17.5 : 14.5);
          this.audio.playSfx('ko', this.settings.soundEnabled, 0.48);
        } else if (wasKnockdown || landingSpeed < -360) {
          this.spawnGroundDust(f.x, wasKnockdown ? 1.0 : 0.72);
          if (wasKnockdown) {
            this.shake = Math.max(this.shake, 8.5);
          }
          if (landingSpeed < -440 && f.reaction !== 'ko' && f.reaction !== 'fall') {
            this.rings.push({
              x: f.x,
              y: FLOOR_Y - 3,
              life: 0.22,
              maxLife: 0.22,
              heavy: true,
              color: '#d6cbb1',
              angle: 0.4,
            });
            f.reaction = 'landing';
            f.reactionT = 0;
          }
        } else if (landingSpeed < -210) {
          this.spawnGroundDust(f.x, 0.48);
        }
      }
    }

    if (
      f.attack >= 0 &&
      f.stun <= 0 &&
      this.koTime <= 0 &&
      f.specialCharge <= 0 &&
      !(
        !f.specialCrossed &&
        ((f.specialStage === 3 && f.specialKind === 2) ||
          (f.specialStage === 6 && f.style === 1 && f.specialKind === 0))
      )
    ) {
      const spec = MOVES[f.attack];
      const clampTarget = f.specialStage >= 0 ? this.comboTarget(f) : this.nearestEnemy(f, f.face);
      if (
        f.attack !== 59 &&
        clampTarget &&
        clampTarget.hp > 0 &&
        !spec.isBackAttack &&
        (clampTarget.x - f.x) * f.face > 0
      ) {
        const targetGap = Math.abs(clampTarget.x - f.x);
        if (targetGap < 142) {
          const isRapidPunch = f.attack === 34 || f.attack === 35 || f.attack === 32 || f.attack === 33;
          const handOffset = Math.round(f.stats.limbScale * 7 + clampTarget.stats.torsoScale * 12);
          const offset = f.attack === 8 ? 6 : isRapidPunch ? handOffset + 5 : spec.limb === 'foot' ? 14 : handOffset;
          const goalDist = Math.max(30, targetGap - offset);
          f.contactClampDist =
            f.contactClampDist === null
              ? goalDist
              : lerp(f.contactClampDist, goalDist, 1 - Math.exp(-dt * 28));
        } else if (f.contactClampDist !== null) {
          f.contactClampDist = lerp(f.contactClampDist, 220, 1 - Math.exp(-dt * 18));
          if (f.contactClampDist >= 180) f.contactClampDist = null;
        }
      }
      const visual = resolvePose(f, this.phase);
      const tip = this.getMoveTip(visual, f.attack, spec);
      if (visual.extension > 0.2) {
        f.tipTrail.push({ ...tip });
        if (f.tipTrail.length > 7) f.tipTrail.shift();
        if (f.tipTrail.length >= 2) {
          this.smears.push({
            points: f.tipTrail.map((pt) => ({ ...pt })),
            life: 0.13,
            maxLife: 0.13,
            wide: spec.limb === 'foot',
            color: f.specialStage >= 0 ? '#f4d58d' : '#f1e5c8',
          });
        }
      }
      f.visualTip = tip;
      f.attackT += dt;

      // V1 multi-hit sub-windows, continueOn truncation, and deterministic grapples (M36 / M37)
      if (activeVm && this.isV1Controlled(f)) {
        const elapsedF = f.attackT * 60;
        const startupF = getMoveStartupFrames(activeVm, f.v1AirStarted);
        const offsetF = Math.floor(elapsedF) - startupF;
        const activeGroupInfo = getActiveHitGroup(activeVm, elapsedF, f.v1AirStarted);
        if (activeGroupInfo && !f.v1GroupFailed) {
          const { index: gIdx, group } = activeGroupInfo;
          if (group.poseId !== undefined && f.attack !== group.poseId) {
            captureTransitionFrom(f, resolvePose(f, this.phase), 0.055);
            f.attack = group.poseId;
            f.lastTip = null;
            f.hit = false;
            if (group.stepH) {
              const stepPx = group.stepH * STAGE_H;
              const spanSec = Math.max(2, group.toF - group.fromF + 1) / 60;
              f.v1TravelRemainingPx = stepPx;
              f.v1TravelSpeedPx = stepPx / spanSec;
            }
          }

          if (group.event === 'grappleCapture' && f.throwVictimUid < 0) {
            const grabRangePx = group.rangeH * STAGE_H + 40;
            const victim = this.fighters
              .slice(f === this.fighters[0] ? 1 : 0)
              .find(
                (e) =>
                  e !== f &&
                  e.hp > 0 &&
                  e.y <= 45 &&
                  e.throwCapturedByUid < 0 &&
                  e.specialStage < 0 &&
                  e.reaction !== 'fall' &&
                  e.reaction !== 'ko' &&
                  Math.abs(e.x - f.x) < grabRangePx &&
                  (e.x - f.x) * f.face >= -22
              );
            if (victim) {
              f.throwVictimUid = victim.uid;
              f.grapplePhase = 'captured';
              f.v1GroupHitMask |= 1 << gIdx;
              victim.throwCapturedByUid = f.uid;
              victim.throwDir = f.face;
              victim.throwProgress = 0.08;
              victim.face = -f.face;
              victim.attack = -1;
              victim.v1MoveId = '';
              victim.specialStage = -1;
              victim.queue = '';
              victim.pendingActions = [];
              victim.guard = false;
              victim.dash = 0;
              victim.braceActive = 0;
              victim.counterActive = 0;
              victim.stun = 0.95;
              victim.vx = 0;
              victim.vy = 0;
              victim.y = 0;
              victim.reaction = '';
              victim.poseFrom = null;
              this.spawnBurst((f.x + victim.x) * 0.5, FLOOR_Y - 84, '#f3cf80', 12);
              this.audio.playSfx('punch', this.settings.soundEnabled, 0.75);
            }
          }
        }

        if (f.throwVictimUid >= 0 && !f.v1GroupFailed) {
          const capIdx = activeVm.hits.findIndex((h) => h.event === 'grappleCapture');
          const slamIdx = activeVm.hits.findIndex((h) => h.event === 'grappleSlam');
          const b = this.fighters.find((e) => e.uid === f.throwVictimUid);
          if (!b || b.hp <= 0 || capIdx < 0 || slamIdx < 0) {
            f.throwVictimUid = -1;
          } else {
            const capGroup = activeVm.hits[capIdx];
            const slamGroup = activeVm.hits[slamIdx];
            const arcT = smoothstep(capGroup.fromF, slamGroup.fromF, offsetF);
            const theta = arcT * Math.PI;
            b.throwProgress = lerp(0.08, 0.74, arcT);
            b.x = clamp(f.x + f.face * Math.cos(theta) * 114, LEFT_EDGE + 16, RIGHT_EDGE - 16);
            b.y = Math.max(0, Math.sin(theta) * 152);
            b.vx = 0;
            b.vy = 0;
            b.stun = Math.max(b.stun, 0.35);

            if (arcT > 0.05 && arcT < 0.95 && this.frameCounter % 2 === 0) {
              this.spawnBurst(b.x, FLOOR_Y - b.y - 54, '#e9dcc0', 2);
            }

            if (offsetF >= slamGroup.fromF && (f.v1GroupHitMask & (1 << slamIdx)) === 0) {
              f.v1GroupHitMask |= 1 << slamIdx;
              f.grapplePhase = 'slam';
              b.comboHitCount = b.stun > 0 ? b.comboHitCount + 1 : 1;
              const comboScale = [1.0, 0.9, 0.8, 0.7, 0.65][Math.min(4, Math.max(0, b.comboHitCount - 1))];
              const dmg = Math.max(1, slamGroup.damage * HP_SCALE * comboScale);
              b.hp = Math.max(0, b.hp - dmg);
              b.flash = 0.08;
              b.throwCapturedByUid = -1;
              f.throwVictimUid = -1;
              b.face = f.face;
              b.y = 0;
              b.vy = 0;
              b.vx = -f.face * slamGroup.knockbackH * STAGE_H * 2.2;
              b.knockdown = false;
              b.reaction = b.hp <= 0 ? 'ko' : 'fall';
              b.reactionT = 0;
              b.knockdownStage = b.hp <= 0 ? '' : 'fall';
              b.stun = b.hp <= 0 ? 5 : 68 / 60;
              b.poseFrom = null;
              f.v1LastHitMoveId = activeVm.id;
              f.v1LastHitConnected = true;
              f.v1LastHitBlocked = false;
              f.v1ComboWindow = 0.65;

              if (f === this.fighters[0]) {
                f.points += 65;
                if (!activeVm.ultimate) f.meter = Math.min(100, f.meter + 6);
                this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
                this.comboTimer = 1.25;
                this.progress.bestCombo = Math.max(this.progress.bestCombo, this.combo);
                this.hits += 1;
                this.survivalFocusUid = b.uid;
              }
              this.spawnGroundDust(b.x, 1.95);
              this.spawnGroundDust(b.x - f.face * 26, 1.25);
              this.spawnBurst(b.x, FLOOR_Y - 8, '#dfd2b8', 28);
              this.cracks.push(
                { x: b.x, y: FLOOR_Y + 2, life: 2.4, maxLife: 2.4, scale: 2.0 },
                { x: b.x - f.face * 22, y: FLOOR_Y + 2, life: 1.9, maxLife: 1.9, scale: 1.35 }
              );
              this.rings.push(
                { x: b.x, y: FLOOR_Y - 4, life: 0.38, maxLife: 0.38, heavy: true, color: '#f4976c', angle: 0 },
                { x: b.x, y: FLOOR_Y - 4, life: 0.3, maxLife: 0.3, heavy: true, color: '#f8e6b4', angle: 0.35 }
              );
              this.freeze = (slamGroup.hitStopF ?? 5) / 60;
              this.shake = 17.5;
              this.audio.playSfx('heavyPunch', this.settings.soundEnabled);
              this.audio.playSfx('ko', this.settings.soundEnabled, 0.55);
              this.announce(activeVm.name, 1.6);
            }
          }
        }

        if (!f.v1GroupFailed && activeVm.hits.length > 1) {
          for (let gi = 0; gi < activeVm.hits.length; gi++) {
            const g = activeVm.hits[gi];
            if (g.continueOn && offsetF > g.toF && (f.v1GroupHitMask & (1 << gi)) === 0) {
              f.v1GroupFailed = true;
              f.v1GroupFailedAtF = Math.floor(elapsedF);
              if (g.event === 'grappleCapture') f.grapplePhase = 'failed';
              break;
            }
          }
        }
      }

      const duration = this.getAttackDuration(f);

      if (f.attack === 59 && !activeVm) {
        const prog = clamp(f.attackT / duration, 0, 1);
        if (prog >= 0.08 && prog <= 0.32 && f.throwVictimUid < 0) {
          const grabCandidate = this.fighters
            .slice(f === this.fighters[0] ? 1 : 0)
            .find(
              (e) =>
                e !== f &&
                e.hp > 0 &&
                e.y <= 45 &&
                e.throwCapturedByUid < 0 &&
                e.specialStage < 0 &&
                e.reaction !== 'fall' &&
                e.reaction !== 'ko' &&
                Math.abs(e.x - f.x) < 138 &&
                (e.x - f.x) * f.face >= -24
            );
          if (grabCandidate) {
            f.throwVictimUid = grabCandidate.uid;
            grabCandidate.throwCapturedByUid = f.uid;
            grabCandidate.throwDir = f.face;
            grabCandidate.throwProgress = prog;
            grabCandidate.face = -f.face;
            grabCandidate.attack = -1;
            grabCandidate.specialStage = -1;
            grabCandidate.queue = '';
            grabCandidate.pendingActions = [];
            grabCandidate.guard = false;
            grabCandidate.dash = 0;
            grabCandidate.stun = 0.95;
            grabCandidate.vx = 0;
            grabCandidate.vy = 0;
            grabCandidate.y = 0;
            grabCandidate.reaction = '';
            grabCandidate.poseFrom = null;
            this.spawnBurst((f.x + grabCandidate.x) * 0.5, FLOOR_Y - 84, '#f3cf80', 12);
            this.audio.playSfx('punch', this.settings.soundEnabled, 0.75);
          }
        } else if (prog > 0.34 && f.throwVictimUid < 0) {
          f.attackT += dt * 0.9;
        }

        if (f.throwVictimUid >= 0) {
          const b = this.fighters.find((e) => e.uid === f.throwVictimUid);
          if (!b || b.hp <= 0) {
            f.throwVictimUid = -1;
          } else {
            b.throwProgress = prog;
            const arcT = smoothstep(0.24, 0.74, prog);
            const theta = arcT * Math.PI;
            b.x = clamp(f.x + f.face * Math.cos(theta) * 114, LEFT_EDGE + 16, RIGHT_EDGE - 16);
            b.y = Math.max(0, Math.sin(theta) * 152);
            b.vx = 0;
            b.vy = 0;
            b.stun = Math.max(b.stun, 0.35);

            if (prog >= 0.24 && prog < 0.74 && this.frameCounter % 2 === 0) {
              this.spawnBurst(b.x, FLOOR_Y - b.y - 54, '#e9dcc0', 2);
            }

            if (prog >= 0.74 && !f.hit) {
              f.hit = true;
              const dmg = Math.max(1, spec.power * f.stats.power * b.stats.defense);
              b.hp = Math.max(0, b.hp - dmg);
              b.flash = 0.08;
              b.throwCapturedByUid = -1;
              f.throwVictimUid = -1;
              b.face = f.face;
              b.y = 0;
              b.vy = 0;
              b.vx = -f.face * 145;
              b.knockdown = false;
              b.reaction = b.hp <= 0 ? 'ko' : 'fall';
              b.reactionT = 0.24;
              b.stun = b.hp <= 0 ? 5 : 1.24;
              b.poseFrom = null;

              if (f === this.fighters[0]) {
                f.points += 55;
                f.meter = Math.min(100, f.meter + 8);
                this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
                this.comboTimer = 1.25;
                this.progress.bestCombo = Math.max(this.progress.bestCombo, this.combo);
                this.hits += 1;
                this.survivalFocusUid = b.uid;
              }

              this.spawnGroundDust(b.x, 1.95);
              this.spawnGroundDust(b.x - f.face * 26, 1.25);
              this.spawnBurst(b.x, FLOOR_Y - 8, '#dfd2b8', 28);
              this.cracks.push(
                { x: b.x, y: FLOOR_Y + 2, life: 2.4, maxLife: 2.4, scale: 2.0 },
                { x: b.x - f.face * 22, y: FLOOR_Y + 2, life: 1.9, maxLife: 1.9, scale: 1.35 }
              );
              this.rings.push(
                { x: b.x, y: FLOOR_Y - 4, life: 0.38, maxLife: 0.38, heavy: true, color: '#f4976c', angle: 0 },
                { x: b.x, y: FLOOR_Y - 4, life: 0.3, maxLife: 0.3, heavy: true, color: '#f8e6b4', angle: 0.35 }
              );
              this.freeze = 0.065;
              this.shake = 17.5;
              this.audio.playSfx('heavyPunch', this.settings.soundEnabled);
              this.audio.playSfx('ko', this.settings.soundEnabled, 0.55);
              this.announce(f === this.fighters[0] ? 'Arm-Whip Smackdown!' : 'Rival · Smackdown!', 1.8);
            }
          }
        }
      }

      if (
        f.attackT >= duration ||
        (!activeVm &&
          f.specialStage < 0 &&
          f.airComboStage < 0 &&
          f.kickChainStage < 0 &&
          f.attack !== 59 &&
          f.hit &&
          f.queue !== '' &&
          f.attackT > duration * 0.65)
      ) {
        const wasSmackdownHit = (f.attack === 59 && !activeVm && f.hit) || (activeVm?.abilityKey === 'grapple' && f.grapplePhase === 'slam');
        if (f.throwVictimUid >= 0) {
          const leftover = this.fighters.find((e) => e.uid === f.throwVictimUid);
          if (leftover) leftover.throwCapturedByUid = -1;
          f.throwVictimUid = -1;
        }

        if (activeVm && this.isV1Controlled(f)) {
          captureTransitionFrom(f, visual, 0.1);
          f.attack = -1;
          f.contactClampDist = null;
          f.tipTrail = [];
          f.crouching = false;
          f.v1TravelRemainingPx = 0;
          f.v1TravelSpeedPx = 0;
          f.v1RecoveryElapsedF = 0;
          f.grapplePhase = '';
          f.braceActive = 0;
          f.counterActive = 0;
          const postRetreatH = activeVm.postHitRetreatH && f.v1LastHitConnected && !f.v1LastHitBlocked ? activeVm.postHitRetreatH : 0;
          f.v1MoveId = '';
          if (wasSmackdownHit) {
            f.face = -f.face;
            if (f.motion) {
              f.motion.face = f.face;
              clampMotionFeet(f);
            }
          }
          if (postRetreatH > 0) {
            const retPx = postRetreatH * STAGE_H;
            f.dash = 0.16;
            f.dashTotal = 0.16;
            f.dashDir = -f.face;
            f.vx = -f.face * (retPx / 0.16);
          }
          if (f.bufferedInput) {
            const buf = f.bufferedInput;
            f.bufferedInput = null;
            const btn: AttackButton = buf.kind === 'Sweep' ? 'kick' : buf.kind;
            this.tryV1Action(f, btn, buf.dir, buf.relDir, buf.kind === 'Sweep');
          }
        } else {
          const canImmediateChain =
            !wasSmackdownHit &&
            f.specialStage < 0 &&
            f.airComboStage < 0 &&
            f.kickChainStage < 0 &&
            f.queue !== '' &&
            f.stun <= 0;
          if (wasSmackdownHit) {
            captureTransitionFrom(f, visual, 0.14);
            f.attack = -1;
            f.contactClampDist = null;
            f.tipTrail = [];
            f.cooldown = 0.04;
            f.face = -f.face;
            if (f.motion) {
              f.motion.face = f.face;
              clampMotionFeet(f);
            }
          } else if (canImmediateChain) {
            const queued = f.queue;
            const aim = f.queuedDirection;
            f.queue = '';
            if (f.pendingActions.length > 0) {
              const next = f.pendingActions.shift()!;
              f.queue = next.kind;
              f.queuedDirection = next.dir;
            }
            captureTransitionFrom(f, visual, 0.06);
            f.attack = -1;
            f.contactClampDist = null;
            f.tipTrail = [];
            f.cooldown = 0;
            this.performAction(f, queued, aim);
            if (f.attack < 0) {
              captureTransitionFrom(f, visual, 0.12);
              f.cooldown = 0.04;
            }
          } else {
            captureTransitionFrom(f, visual, 0.12);
            f.attack = -1;
            f.contactClampDist = null;
            f.tipTrail = [];
            f.cooldown = 0.04;
          }
          if (f.airComboStage >= 0) {
            f.airComboStage += 1;
            if (f.airComboStage === 1) {
              f.vy = f.y < 135 ? Math.max(f.vy, 50) : Math.min(f.vy, 0);
              this.beginAttack(f, 22);
            } else if (f.airComboStage === 2) {
              f.vy = f.y < 135 ? Math.max(f.vy, 50) : Math.min(f.vy, 0);
              this.beginAttack(f, 21);
            } else if (f.airComboStage === 3) {
              f.vy = f.y < 135 ? Math.max(f.vy, 50) : Math.min(f.vy, 0);
              this.beginAttack(f, 23);
            } else {
              f.airComboStage = -1;
              f.cooldown = 0.18;
            }
          } else if (f.kickChainStage >= 0) {
            f.kickChainStage += 1;
            if (f.kickChainStage === 1) {
              this.beginAttack(f, 49);
            } else if (f.kickChainStage === 2) {
              this.beginAttack(f, 50);
            } else if (f.kickChainStage === 3) {
              this.beginAttack(f, 51);
            } else {
              f.kickChainStage = -1;
              f.cooldown = 0.18;
            }
          } else if (f.specialStage >= 0) {
            const target = this.comboTarget(f);
            if (
              (f.specialKind > 0 && !f.specialConfirmed) ||
              (f.style === 1 && f.specialKind === 0 && f.specialStage === 0 && !f.specialConfirmed) ||
              (f.specialKind === 0 &&
                f.style === 0 &&
                f.specialStage === 1 &&
                !f.specialConfirmed &&
                (!target || Math.abs(target.x - f.x) > 135))
            ) {
              this.cancelSpecial(f);
            } else {
              f.specialStage += 1;
              if (f.specialStage < this.specialSequence(f).length) {
                this.startSpecialHit(f);
              } else {
                f.specialStage = -1;
                f.cooldown = 0.25;
              }
            }
          }
        }
      }
    }

    if (
      this.koTime <= 0 &&
      f.attack < 0 &&
      f.dash <= 0 &&
      f.evade === '' &&
      f.stun <= 0 &&
      f.specialStage < 0 &&
      this.isV1Controlled(f)
    ) {
      if (activeVm) {
        f.v1MoveId = '';
        f.v1RouteContext = '';
        f.v1TerminalChain = false;
      }
      if (f.bufferedInput) {
        const buf = f.bufferedInput;
        f.bufferedInput = null;
        const btn: AttackButton = buf.kind === 'Sweep' ? 'kick' : buf.kind;
        this.tryV1Action(f, btn, buf.dir, buf.relDir, buf.kind === 'Sweep');
      }
    }

    if (
      this.koTime <= 0 &&
      f.attack < 0 &&
      f.queue !== '' &&
      f.cooldown <= 0 &&
      f.stun <= 0 &&
      f.specialStage < 0
    ) {
      const queued = f.queue;
      const aim = f.queuedDirection;
      f.queue = '';
      if (f.pendingActions.length > 0) {
        const next = f.pendingActions.shift()!;
        f.queue = next.kind;
        f.queuedDirection = next.dir;
      }
      this.performAction(f, queued, aim);
    }

    // Update Verlet headband, female ponytail, dual waist sashes, & floaty tunic hem physics
    const curPose = resolvePose(f, this.phase);
    const waistAnchor = lerpV(curPose.hip, curPose.waist, 0.42);
    const windX = -f.vx * 0.018 - f.face * 0.45;
    stepSashChain(f.headband, curPose.head, windX, 0.35, 7.5, dt);
    if (f.gender === 'female') {
      stepSashChain(
        f.ponytail,
        { x: curPose.head.x - f.face * 13, y: curPose.head.y - 3 },
        windX * 1.15,
        0.48,
        7.0,
        dt
      );
    }
    stepSashChain(f.waistSash, waistAnchor, windX * 0.85, 0.58, 7.8, dt);
    stepSashChain(
      f.waistSashB,
      { x: waistAnchor.x - f.face * 3, y: waistAnchor.y + 2 },
      windX * 1.05 - f.face * 0.25,
      0.65,
      6.8,
      dt
    );
    const hemAnchor = lerpV(curPose.hip, curPose.waist, 0.24);
    stepSashChain(
      f.hemLeft,
      { x: hemAnchor.x + f.face * 4, y: hemAnchor.y + 3 },
      windX * 0.18 + f.face * 0.05,
      6.8,
      8.6,
      dt
    );
    stepSashChain(
      f.hemRight,
      { x: hemAnchor.x - f.face * 4, y: hemAnchor.y + 3 },
      windX * 0.22 - f.face * 0.06,
      6.8,
      8.6,
      dt
    );
  }

  private getMoveTip(g: Pose, moveId: number, spec: MoveSpec): Vec2 {
    if (moveId === 11) return g.ka;
    if (moveId === 14 || moveId === 24) return g.ea;
    if (spec.isKnee) return spec.rear ? g.kb : g.ka;
    if (spec.isElbow) return spec.rear ? g.eb : g.ea;
    const key = `${spec.limb}${spec.rear ? 'B' : 'A'}` as 'handA' | 'handB' | 'footA' | 'footB';
    return g[key];
  }

  private findContact(attacker: Fighter, defender: Fighter): Contact | null {
    if (
      (((attacker.specialStage === 3 && attacker.specialKind === 2) ||
        (attacker.specialStage === 6 && attacker.style === 1 && attacker.specialKind === 0) ||
        (attacker.specialStage === 2 && attacker.style === 3 && attacker.specialKind === 0)) &&
        !attacker.specialCrossed) ||
      attacker.specialCharge > 0 ||
      (attacker.specialStage >= 0 && attacker.specialTarget !== defender.uid)
    ) {
      return null;
    }
    if (
      attacker.hp <= 0 ||
      defender.hp <= 0 ||
      attacker.attack < 0 ||
      attacker.stun > 0 ||
      defender.invulnerable > 0 ||
      defender.throwCapturedByUid >= 0
    ) {
      return null;
    }

    const move = MOVES[attacker.attack];
    const vm = attacker.specialStage < 0 && this.isV1Controlled(attacker) ? this.getV1Move(attacker) : null;

    if (vm) {
      if (vm.abilityKey === 'deflect' && !attacker.counterTriggered) return null;
      if (vm.abilityKey === 'brace') return null;
      if (attacker.v1GroupFailed) return null;
      const elapsedF = attacker.attackT * 60;
      const groupInfo = getActiveHitGroup(vm, elapsedF, attacker.v1AirStarted);
      if (!groupInfo) return null;
      const { index: groupIndex, group } = groupInfo;
      if (group.event === 'grappleCapture' || group.event === 'grappleSlam') return null;
      if ((attacker.v1GroupHitMask & (1 << groupIndex)) !== 0) return null;

      if (move.isBackAttack) {
        if ((defender.x - attacker.x) * attacker.face > 24) return null;
      } else if (!vm.isSpinOrTurn && (defender.x - attacker.x) * attacker.face < -22) {
        return null;
      }

      const maxReachPx = group.rangeH * STAGE_H + 22;
      if (Math.abs(defender.x - attacker.x) > maxReachPx) return null;

      // Ground shock only hits grounded/low targets
      if (group.limb === 'groundShock' && defender.y > 26) return null;
      if (group.height === 'low' && defender.y > 28) return null;

      // Defensive sidestep / low-profile duck checks
      if (defender.evade === 'sidestep' && defender.evadeT < 0.22 && group.height === 'high' && !vm.isSpinOrTurn) {
        return null;
      }
      const defVm = this.isV1Controlled(defender) ? this.getV1Move(defender) : null;
      let defLowProfile =
        defender.crouching ||
        defender.evade === 'rollForward' ||
        defender.evade === 'rollBack';
      if (defVm?.lowProfileWindowF && defender.attack >= 0) {
        const defF = defender.attackT * 60;
        if (defF >= defVm.lowProfileWindowF[0] && defF <= defVm.lowProfileWindowF[1]) {
          defLowProfile = true;
        }
      }
      if (defLowProfile && group.height === 'high' && defender.y <= 10) {
        return null;
      }

      const geometry = resolvePose(attacker, this.phase);
      const tip =
        group.limb === 'groundShock'
          ? { x: attacker.x + attacker.face * group.rangeH * STAGE_H * 0.55, y: FLOOR_Y - 10 }
          : this.getMoveTip(geometry, attacker.attack, move);
      const old = attacker.lastTip ?? tip;
      attacker.lastTip = tip;

      const receiver = resolvePose(defender, this.phase);
      const targets: Array<[Vec2, Vec2, number]> =
        group.height === 'low'
          ? [
              [receiver.hip, receiver.ka, 13],
              [receiver.ka, receiver.footA, 13],
              [receiver.hip, receiver.kb, 13],
              [receiver.kb, receiver.footB, 13],
            ]
          : [
              [receiver.head, receiver.head, 20],
              [receiver.chest, receiver.hip, 16],
              [receiver.hip, receiver.ka, 12],
            ];

      const pad = vm.ultimate || vm.category === 'special' ? 22 : group.limb.includes('Foot') || group.limb.includes('Knee') ? 13 : 11;
      for (const [tA, tB, rad] of targets) {
        const res = closestDistanceBetweenSegments(old, tip, tA, tB);
        if (res.dist < rad + pad) {
          return {
            a: attacker,
            b: defender,
            move,
            point: res.ptA,
            id: attacker.attack,
            group,
            groupIndex,
          };
        }
      }

      // Fallback proximity check within authored rangeH envelope so valid rangeH hits never whiff from slight rig pose angle deltas
      if (
        Math.abs(defender.x - attacker.x) <= group.rangeH * STAGE_H &&
        Math.abs(defender.y - attacker.y) <= (group.height === 'air' ? 98 : 54)
      ) {
        const ptY =
          group.height === 'low'
            ? FLOOR_Y - defender.y - 24
            : group.height === 'high'
            ? FLOOR_Y - defender.y - 138
            : FLOOR_Y - defender.y - 96;
        return {
          a: attacker,
          b: defender,
          move,
          point: { x: (attacker.x + defender.x) * 0.5, y: ptY },
          id: attacker.attack,
          group,
          groupIndex,
        };
      }
      return null;
    }

    // Legacy / Survival Enemy contact path
    if (attacker.attack === 59 || attacker.attack === 73) return null;
    if (move.isBackAttack) {
      if ((defender.x - attacker.x) * attacker.face > 18) return null;
    } else if ((defender.x - attacker.x) * attacker.face < -18) {
      return null;
    }

    const isLinearPunch = [0, 1, 24, 26, 28, 30, 32, 33, 39, 40, 41, 47, 60, 61, 64, 66, 67].includes(
      attacker.attack
    );
    if (defender.evade === 'sidestep' && defender.evadeT < 0.21 && isLinearPunch) {
      return null;
    }

    const geometry = resolvePose(attacker, this.phase);
    const tip = this.getMoveTip(geometry, attacker.attack, move);
    const old = attacker.lastTip ?? tip;
    attacker.lastTip = tip;

    const atkDur = this.getAttackDuration(attacker);
    const progress = attacker.attackT / Math.max(0.05, atkDur);
    const isRapidOrSlam =
      attacker.attack === 34 ||
      attacker.attack === 35 ||
      attacker.attack === 36 ||
      attacker.attack === 39 ||
      attacker.attack === 40 ||
      attacker.attack === 41 ||
      attacker.attack === 44 ||
      attacker.attack === 45 ||
      attacker.attack === 46 ||
      attacker.attack === 47 ||
      attacker.attack === 48 ||
      attacker.attack === 49 ||
      attacker.attack === 50 ||
      attacker.attack === 51 ||
      attacker.attack === 54 ||
      attacker.attack === 55 ||
      attacker.attack === 57 ||
      attacker.attack === 58;
    const [minProg, maxProg] = this.getActiveWindow(attacker, move);
    if (attacker.hit || progress < minProg || progress > maxProg) return null;

    const receiver = resolvePose(defender, this.phase);
    const isSweepAttack = attacker.attack === 8 || attacker.attack === 72 || attacker.attack === 74;
    const defenderLowDuck =
      defender.crouching ||
      defender.evade === 'rollForward' ||
      defender.evade === 'rollBack' ||
      defender.attack === 64 ||
      defender.attack === 71 ||
      defender.attack === 74;
    const isHighStrike =
      !isSweepAttack &&
      attacker.specialStage < 0 &&
      tip.y < FLOOR_Y - defender.y - 84 &&
      defender.y <= 4;

    const targets: Array<[Vec2, Vec2, number]> = isSweepAttack
      ? [
          [receiver.hip, receiver.ka, 11],
          [receiver.ka, receiver.footA, 11],
          [receiver.hip, receiver.kb, 11],
          [receiver.kb, receiver.footB, 11],
        ]
      : defenderLowDuck && isHighStrike
      ? []
      : [
          [receiver.head, receiver.head, 19],
          [receiver.chest, receiver.hip, 14],
        ];

    for (const [tA, tB, rad] of targets) {
      const res = closestDistanceBetweenSegments(old, tip, tA, tB);
      const pad = isRapidOrSlam ? 24 : move.limb === 'foot' ? 10 : 9;
      if (res.dist < rad + pad) {
        attacker.hit = true;
        return {
          a: attacker,
          b: defender,
          move,
          point: res.ptA,
          id: attacker.attack,
        };
      }
    }
    return null;
  }

  private resolveClash(c1: Contact, c2: Contact): void {
    const mid = {
      x: (c1.point.x + c2.point.x) * 0.5,
      y: (c1.point.y + c2.point.y) * 0.5,
    };
    for (const f of [c1.a, c2.a]) {
      captureTransitionFrom(f, resolvePose(f, this.phase), 0.06);
      this.cancelDashOnContact(f);
      f.attack = -1;
      f.contactClampDist = null;
      f.cooldown = 0.14;
      f.reaction = 'stagger';
      f.reactionT = 0;
      f.vx = -f.face * 240;
    }
    this.freeze = 0.07;
    this.shake = 6.5;
    this.rings.push({
      x: mid.x,
      y: mid.y,
      life: 0.28,
      maxLife: 0.28,
      heavy: true,
      color: '#f8e6b4',
      angle: Math.random() * Math.PI,
    });
    this.hitSparks.push({
      x: mid.x,
      y: mid.y,
      angle: Math.random() * Math.PI,
      life: 0.22,
      maxLife: 0.22,
      kind: 'parry',
      color: '#ffe8a8',
    });
    this.slashLines.push(
      {
        x1: mid.x - 42,
        y1: mid.y - 36,
        x2: mid.x + 42,
        y2: mid.y + 36,
        life: 0.18,
        maxLife: 0.18,
        color: '#f8df9b',
      },
      {
        x1: mid.x + 42,
        y1: mid.y - 36,
        x2: mid.x - 42,
        y2: mid.y + 36,
        life: 0.18,
        maxLife: 0.18,
        color: '#f8df9b',
      }
    );
    this.spawnBurst(mid.x, mid.y, '#f8df9b', 18);
    this.audio.playSfx('clash', this.settings.soundEnabled);
    this.fighters[0].points += 25;
    this.announce('Clash · Equal Force!', 1.3);
  }

  private cancelDashOnContact(f: Fighter): void {
    f.dash = 0;
    f.aerialDrive = 0;
    f.evade = '';
    f.invulnerable = 0;
    f.v1TravelRemainingPx = 0;
    f.v1TravelSpeedPx = 0;
  }

  private applyContact(contact: Contact): void {
    const { a, b, move, point, id, group, groupIndex } = contact;
    const aVm = a.specialStage < 0 && this.isV1Controlled(a) ? this.getV1Move(a) : null;
    const hitDir = move.isBackAttack ? -a.face : a.face;
    const frontal = Math.sign(a.x - b.x) === b.face;
    const isSweep = group ? group.height === 'low' : id === 8 || id === 72 || id === 74;

    // C42 Wing Guard Counter: deflects one frontal high/mid non-ultimate hit into pose 98 counter palm
    if (
      b.counterActive > 0 &&
      !b.counterTriggered &&
      frontal &&
      a.specialStage < 0 &&
      !aVm?.ultimate &&
      !isSweep
    ) {
      b.counterTriggered = true;
      b.counterActive = 0;
      b.deflectCueTimer = 0.35;
      b.invulnerable = Math.max(b.invulnerable, 0.25);
      captureTransitionFrom(a, resolvePose(a, this.phase), 0.05);
      this.cancelDashOnContact(a);
      a.stun = 0.42;
      a.attack = -1;
      a.v1MoveId = '';
      a.v1RouteContext = '';
      a.contactClampDist = null;
      a.queue = '';
      a.pendingActions = [];
      a.reaction = 'stagger';
      a.reactionT = 0;
      a.vx = -hitDir * 210;
      b.points += 55;
      b.meter = Math.min(100, b.meter + 8);
      this.freeze = 0.065;
      this.rings.push({
        x: point.x,
        y: point.y,
        life: 0.28,
        maxLife: 0.28,
        heavy: true,
        color: '#88dec4',
        angle: Math.random() * Math.PI,
      });
      this.hitSparks.push({
        x: point.x,
        y: point.y,
        angle: Math.random() * Math.PI * 0.5,
        life: 0.22,
        maxLife: 0.22,
        kind: 'parry',
        color: '#a8f0dc',
      });
      this.spawnBurst(point.x, point.y, '#88dec4', 18);
      this.audio.playSfx('parry', this.settings.soundEnabled);
      this.announce('Wing Guard Counter!', 1.3);
      const c42 = V1_MOVES.C42;
      b.v1MoveId = 'C42';
      b.v1AirStarted = false;
      b.v1GroupHitMask = 0;
      b.v1GroupFailed = false;
      b.v1TerminalChain = true;
      this.beginAttack(b, 98);
      b.attackT = c42.startupF / 60;
      return;
    }

    const block = b.guard && frontal && (aVm ? aVm.blockable && !isSweep : id !== 8 && id !== 72);

    // M34 Iron Fortress Brace: cuts one frontal high/mid non-ultimate hit by 60% without interrupting stance
    const braced =
      !block &&
      b.braceActive > 0 &&
      !b.braceConsumed &&
      frontal &&
      a.specialStage < 0 &&
      !aVm?.ultimate &&
      !isSweep;
    if (braced) {
      b.braceConsumed = true;
      b.braceActive = 0;
    }

    // Lock attacker reach onto target contact plane so limbs do not extend past opponent
    const handOffset = Math.round(a.stats.limbScale * 9 + b.stats.torsoScale * 13);
    const isAirKick = [9, 13, 20, 21, 22, 23].includes(id);
    const clampOffset =
      id === 34 || id === 35 || id === 32 || id === 33
        ? handOffset + 10
        : isAirKick
        ? 6
        : move.limb === 'foot'
        ? 14
        : handOffset;
    a.contactClampDist = Math.max(isAirKick ? 68 : 30, Math.abs(b.x - a.x) - clampOffset);

    if (block && b.parry > 0) {
      captureTransitionFrom(a, resolvePose(a, this.phase), 0.055);
      this.cancelDashOnContact(a);
      a.stun = 0.32;
      if (a.specialStage >= 0 && a.specialKind > 0) this.cancelSpecial(a);
      if (a.specialStage < 0) {
        a.attack = -1;
        a.v1MoveId = '';
        a.v1RouteContext = '';
        a.contactClampDist = null;
        a.queue = '';
        a.pendingActions = [];
      }
      a.reaction = 'stagger';
      a.reactionT = 0;
      a.vx = -hitDir * 195;
      b.parry = 0;
      b.guardRecoil = 1.0;
      this.parries += 1;
      b.points += 50;
      b.meter = Math.min(100, b.meter + 9);
      b.energy = Math.min(100, b.energy + 12);
      this.freeze = 0.06;
      this.rings.push({
        x: point.x,
        y: point.y,
        life: 0.28,
        maxLife: 0.28,
        heavy: true,
        color: '#88dec4',
        angle: Math.random() * Math.PI,
      });
      this.hitSparks.push({
        x: point.x,
        y: point.y,
        angle: Math.random() * Math.PI * 0.5,
        life: 0.22,
        maxLife: 0.22,
        kind: 'parry',
        color: '#a8f0dc',
      });
      this.spawnBurst(point.x, point.y, '#6d9d8d', 16);
      this.audio.playSfx('parry', this.settings.soundEnabled);
      this.announce('Parry · Counter Opening!', 1.5);
      return;
    }

    if (!braced) {
      captureTransitionFrom(b, resolvePose(b, this.phase), 0.045);
      this.cancelDashOnContact(b);
    }

    const effPower = group ? group.damage * HP_SCALE : move.power;
    const effPush = group ? group.knockbackH * STAGE_H * 4.5 : move.push;

    const guardDrain =
      (7 + effPower * 0.95 * (aVm ? 1.0 : a.stats.power)) *
      (a.style === 0 ? 1.25 : id === 37 ? 1.3 : 1.0);
    const guardBroken = block && b.energy <= guardDrain;
    const blockMult = guardBroken ? 0.48 : block ? (id === 37 ? 0.34 : 0.24) : 1.0;
    const braceMult = braced ? 0.4 : 1.0;

    let damage: number;
    if (aVm && group) {
      const hitIncrement = !block || guardBroken ? 1 : 0;
      if (hitIncrement) {
        b.comboHitCount = b.stun > 0 || b.y > 4 ? b.comboHitCount + 1 : 1;
      }
      const comboScale = [1.0, 0.9, 0.8, 0.7, 0.65][Math.min(4, Math.max(0, b.comboHitCount - 1))];
      damage = group.damage * HP_SCALE * comboScale * blockMult * braceMult;
    } else {
      damage = effPower * a.stats.power * b.stats.defense * blockMult * braceMult;
      if (this.isSurvivalEnemy(a) && b === this.fighters[0]) {
        damage *= clamp(0.62 + this.survivalProgressStep() * 0.03, 0.62, 1.04);
      }
      if (a.specialStage >= 0) {
        const baseSp = STYLE_SPECIAL_DAMAGE[a.style]?.[a.specialKind]?.[a.specialStage] ?? effPower;
        damage = baseSp * (0.85 + 0.15 * a.stats.special) * blockMult * braceMult;
        if (!block || guardBroken) a.specialConfirmed = true;
      } else if (a.focus > 0) {
        damage *= 1.08;
      }
    }

    const isHeavyImpact = guardBroken || effPower >= 15 || a.specialStage >= 0 || Boolean(aVm?.ultimate || aVm?.category === 'special');
    this.rings.push({
      x: point.x,
      y: point.y,
      life: guardBroken ? 0.32 : 0.22,
      maxLife: guardBroken ? 0.32 : 0.22,
      heavy: guardBroken || braced || effPower >= 13,
      color: guardBroken ? '#f4976c' : braced ? '#f3cf80' : block ? '#b4d4c7' : '#f6d29c',
      angle: Math.random() * Math.PI,
    });
    this.hitSparks.push({
      x: point.x,
      y: point.y,
      angle: (hitDir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.5,
      life: isHeavyImpact ? 0.22 : 0.16,
      maxLife: isHeavyImpact ? 0.22 : 0.16,
      kind: guardBroken ? 'guardBreak' : block || braced ? 'block' : isHeavyImpact ? 'heavy' : 'light',
      color: guardBroken ? '#ff9d6e' : braced ? '#f3cf80' : block ? '#9ad4be' : isHeavyImpact ? '#ffe39a' : '#f4cf8e',
    });
    if (guardBroken) {
      this.superFlash = Math.max(this.superFlash, 0.24);
    }

    b.hp = Math.max(0, b.hp - damage);

    if (aVm && group) {
      if (!block || guardBroken || group.continueOn === 'hitOrBlock') {
        a.v1GroupHitMask |= 1 << (groupIndex ?? 0);
      }
      a.v1LastHitMoveId = aVm.id;
      a.v1LastHitConnected = true;
      a.v1LastHitBlocked = block && !guardBroken;
      a.v1ComboWindow = 0.65;
      if (aVm.landingRecovery && a.y > 4 && (!block || guardBroken)) {
        a.v1LandingPending = true;
        a.v1LandingMoveId = aVm.id;
      }
      if (aVm.tokenGranted === 'sweepFall' && (!block || guardBroken)) {
        a.sweepTokenTargetUid = b.uid;
        a.sweepTokenTimer = 28 / 60;
        a.sweepTokenFromId = aVm.id;
      }
    }

    if (guardBroken) {
      b.energy = 0;
      b.guard = false;
      b.guardLock = 1.35;
      b.guardCd = 1.35;
      b.guardRecoil = 1.0;
      a.points += 45;
      if (b.hp <= 0) a.points += 100;
      this.slashLines.push(
        { x1: point.x - 38, y1: point.y - 34, x2: point.x + 38, y2: point.y + 34, life: 0.24, maxLife: 0.24, color: '#f4976c' },
        { x1: point.x + 38, y1: point.y - 34, x2: point.x - 38, y2: point.y + 34, life: 0.24, maxLife: 0.24, color: '#8ec5b4' }
      );
      this.spawnBurst(point.x, point.y, '#8ec5b4', 10);
    } else if (block) {
      b.energy = Math.max(0, b.energy - guardDrain);
      b.meter = Math.min(100, b.meter + 3.5);
      if (a.specialStage < 0 && !aVm?.ultimate) {
        a.meter = Math.min(100, a.meter + 2.5);
      }
      b.points += 10;
      b.guardRecoil = 1.0;
    } else {
      b.points += 5;
      b.meter = Math.min(100, b.meter + 2.5);
      if (a.specialStage < 0 && !aVm?.ultimate) {
        const meterGain = effPower >= 15 ? 6.0 : 4.5;
        a.meter = Math.min(100, a.meter + meterGain);
        a.points += isSweep ? 35 : move.limb === 'foot' ? 30 : effPower < 10 ? 15 : 25;
      }
      if (b.hp <= 0) a.points += 100;
    }

    if (
      block &&
      !guardBroken &&
      a.specialStage >= 0 &&
      (a.specialKind > 0 || (a.style === 1 && a.specialKind === 0)) &&
      a.specialStage === 0
    ) {
      this.cancelSpecial(a);
    }
    if (!braced && b.specialStage >= 0 && b.specialKind > 0) {
      this.cancelSpecial(b);
    }

    if (!braced) {
      b.airComboStage = -1;
      b.kickChainStage = -1;
      if (b.specialStage < 0) {
        b.attack = -1;
        b.v1MoveId = '';
        b.v1RouteContext = '';
        b.v1TravelRemainingPx = 0;
        b.v1TravelSpeedPx = 0;
        b.crouching = false;
        b.braceActive = 0;
        b.counterActive = 0;
        b.contactClampDist = null;
        b.queue = '';
        b.pendingActions = [];
        b.indices = [0, 0, 0];
        b.comboChainTimer = 0;
      }
    }

    if (aVm && group) {
      if (braced) {
        b.vx = hitDir * effPush * 0.35;
        b.stun = Math.max(0.08, (group.stunF / 60) * 0.45);
        this.spawnBurst(point.x, point.y, '#f3cf80', 14);
        this.audio.playSfx('block', this.settings.soundEnabled);
        this.announce('Iron Fortress · Braced!', 1.1);
      } else if (guardBroken) {
        b.reaction = 'stagger';
        b.reactionT = 0;
        b.stun = 1.15;
        b.vx = hitDir * Math.max(220, effPush * 0.85);
      } else if (block) {
        b.reaction = 'stagger';
        b.reactionT = 0;
        b.stun = move.blockStun ?? 0.1;
        b.vx = hitDir * effPush * 0.24;
      } else {
        b.reactionT = 0;
        b.vx = hitDir * effPush;
        const eff = group.effect;
        if (b.y > 6) {
          // Enforce 1-juggle limit once airborne
          if (!b.v1JuggleLaunched) b.v1JuggleLaunched = true;
          if (!b.v1JuggleAirHit && eff !== 'knockdown' && eff !== 'fallContinue' && eff !== 'sweep') {
            b.v1JuggleAirHit = true;
            b.reaction = 'twist';
            b.vy = capAirLaunchVy(b.y, 210, 155);
            b.stun = Math.max(0.32, group.stunF / 60);
          } else {
            b.knockdown = true;
            b.finalLaunch = Boolean(aVm.ultimate);
            b.vy = Math.min(b.vy, -80);
            b.reaction = 'fall';
            b.knockdownStage = 'fall';
            b.stun = aVm.ultimate ? 68 / 60 : 58 / 60;
          }
        } else if (eff === 'flinch') {
          b.reaction = 'head';
          b.stun = group.stunF / 60;
        } else if (eff === 'stagger') {
          b.reaction = group.height === 'mid' ? 'body' : 'stagger';
          if (group.height === 'mid') b.gutBend = Math.min(1.4, b.gutBend + 0.35);
          b.stun = group.stunF / 60;
        } else if (eff === 'heavyStagger') {
          b.reaction = 'twist';
          b.stun = group.stunF / 60;
        } else if (eff === 'launch') {
          b.v1JuggleLaunched = true;
          b.v1JuggleAirHit = false;
          b.gutBend = 0;
          b.knockdown = true;
          b.y = Math.max(1, b.y);
          b.vy = capAirLaunchVy(b.y, 355, MAX_AIR_APEX_Y);
          b.reaction = 'launch';
          b.stun = Math.max(0.55, group.stunF / 60);
        } else if (eff === 'sweep' || eff === 'fallContinue') {
          b.gutBend = 0;
          b.knockdown = false;
          b.reaction = 'fall';
          b.knockdownStage = 'fall';
          b.stun = 63 / 60;
        } else if (eff === 'knockdown') {
          b.gutBend = 0;
          b.finalLaunch = Boolean(aVm.ultimate);
          if (group.height === 'air' || a.y > 20) {
            b.knockdown = true;
            b.y = Math.max(1, b.y);
            b.vy = capAirLaunchVy(b.y, 240, 145);
            b.reaction = 'launch';
            b.stun = Math.max(0.5, aVm.ultimate ? 68 / 60 : 58 / 60);
          } else {
            b.knockdown = false;
            b.reaction = 'fall';
            b.knockdownStage = 'fall';
            b.stun = aVm.ultimate ? 68 / 60 : 58 / 60;
          }
        }
      }
    } else {
      b.stun = guardBroken
        ? Math.max(1.15, move.reaction === 'fall' ? 1.58 : 1.15)
        : block
        ? move.blockStun ?? 0.095
        : move.reaction === 'fall'
        ? 1.58
        : 0.18;
      if (b.specialStage >= 0) {
        b.stun = Math.max(b.stun, effPower < 13 ? 0.28 : 0.4);
      }
      b.reaction = guardBroken ? 'stagger' : block ? 'stagger' : move.reaction;
      b.reactionT = 0;
      b.vx = guardBroken
        ? hitDir * Math.max(220, effPush * 0.85)
        : hitDir * effPush * (block ? 0.22 : 1);
    }

    if (a.specialStage >= 0 && !this.specialFinal(a) && !block) {
      const isGutBend = [10, 32, 33, 34, 35].includes(id);
      if (isGutBend) {
        b.reaction = 'body';
        b.gutBend = Math.min(1.85, b.gutBend + (id === 32 ? 0.58 : id === 33 ? 0.48 : 0.14));
        if (b.gutBend > 0.35) b.reactionT = 0.04;
      } else if (a.specialKind !== 2 || a.specialStage > 0) {
        b.reaction = a.specialStage % 2 === 1 ? 'head' : 'body';
      }
      b.vx = hitDir * (isGutBend ? 18 : 35);
      b.stun = Math.max(b.stun, a.specialKind === 2 ? 1.15 : 0.75);
      b.guard = false;
      b.retreat = 0;
      b.rest = 0;
      if (a.specialKind === 2 || (a.style === 1 && a.specialKind === 0) || id === 54 || id === 57) {
        b.y = Math.max(1, b.y);
        b.vy = capAirLaunchVy(
          b.y,
          Math.max(
            b.vy,
            a.style === 1 && id === 11 ? 450 : a.style === 1 ? 210 : id === 54 || id === 57 ? 195 : 285
          ),
          175
        );
        b.knockdown = false;
      }
    }

    if (!block && !braced) {
      this.spawnBlood(point.x, point.y, hitDir, effPower);
      if (id === 33 || aVm?.ultimate) {
        this.rings.push({
          x: point.x,
          y: point.y,
          life: 0.3,
          maxLife: 0.3,
          heavy: true,
          color: aVm?.ultimate ? a.auraColor : '#f7c143',
          angle: 0.25,
        });
        this.spawnBurst(point.x, point.y, aVm?.ultimate ? a.auraColor : '#f7c143', 14);
      }
      if (a.style === 3 && (a.specialStage >= 0 || aVm?.category === 'special' || aVm?.ultimate)) {
        this.slashLines.push({
          x1: point.x - hitDir * 38,
          y1: point.y - 32,
          x2: point.x + hitDir * 44,
          y2: point.y + 32,
          life: 0.2,
          maxLife: 0.2,
          color: a.auraColor,
        });
      }
      b.hurtLoad += damage;
      if (
        (a.specialStage < 0 || this.specialFinal(a)) &&
        b.hurtLoad >= 24 &&
        b.retreat <= 0 &&
        b.rest <= 0 &&
        b.specialStage < 0 &&
        this.isSurvivalEnemy(b)
      ) {
        b.retreat = 0.38;
        b.hurtLoad = 0;
      }
    }

    b.flash = 0.07;

    if (aVm && group) {
      if (!braced) {
        this.hits += 1;
        this.freeze = guardBroken ? 0.095 : (group.hitStopF ?? (group.damage >= 60 ? 3 : 2)) / 60;
        this.shake = guardBroken ? 10.5 : aVm.ultimate ? 10 : group.damage >= 70 ? 7.5 : 4.0;
        this.spawnBurst(
          point.x,
          point.y,
          guardBroken ? '#f4976c' : block ? '#88a595' : '#d6a45b',
          guardBroken ? 18 : 12
        );
        const sfxKey = guardBroken
          ? 'guardBreak'
          : block
          ? 'block'
          : group.height === 'low'
          ? 'sweep'
          : group.limb.includes('Hand') || group.limb.includes('Elbow')
          ? group.damage >= 60
            ? 'heavyPunch'
            : 'punch'
          : group.damage >= 60
          ? 'heavyKick'
          : 'kick';
        this.audio.playSfx(sfxKey, this.settings.soundEnabled);
        if (!block && (group.damage >= 75 || b.hp <= 0)) {
          const painKey = b.gender === 'female' ? 'painFemale' : b.style === 0 ? 'painMountain' : 'painMale';
          this.audio.playPain(painKey, this.settings.soundEnabled);
        }
      }
      if (!block && a === this.fighters[0]) {
        this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
        this.comboTimer = 1.25;
        this.progress.bestCombo = Math.max(this.progress.bestCombo, this.combo);
      }
      if (a === this.fighters[0] && b !== this.fighters[0] && b.hp > 0) {
        this.survivalFocusUid = b.uid;
      }
      if (this.settings.vibrationEnabled && a === this.fighters[0] && navigator.vibrate) {
        navigator.vibrate(guardBroken ? 45 : 20);
      }
      if (!braced) {
        if (guardBroken) {
          this.announce(a === this.fighters[0] ? 'Guard Broken · Wide Open!' : 'Guard Broken!', 1.6);
          if (a === this.fighters[0]) this.setMpMoveLabel('Guard Break!', 1.6);
        } else {
          const label = `${group.label ?? aVm.name} ${block ? 'blocked' : 'landed'}`;
          if (a === this.fighters[0]) {
            this.setMpMoveLabel(label, 1.6);
          } else {
            this.announce(`Rival · ${label}`);
          }
        }
      }
      if (this.practice && a === this.fighters[0] && this.combo >= this.challengeGoal && !block) {
        this.announce(`${this.challengeGoal}-Hit Challenge Cleared!`, 2.0);
        this.challengeGoal += 2;
      }
      return;
    }

    if (!block && (id === 40 || id === 41) && a.specialStage < 0) {
      b.reaction = 'body';
      b.gutBend = Math.min(1.4, b.gutBend + 0.42);
      if (b.gutBend > 0.35) b.reactionT = 0.04;
      b.stun = Math.max(b.stun, 0.34);
    }

    if (!block && (id === 36 || id === 46 || id === 58)) {
      b.gutBend = 0;
      b.knockdown = true;
      b.finalLaunch = true;
      b.y = Math.max(46, b.y);
      b.vy = id === 36 ? -720 : id === 46 ? -640 : -620;
      b.vx = hitDir * (id === 36 ? 135 : id === 46 ? 290 : 240);
      b.reaction = 'fall';
      b.reactionT = 0;
      b.stun = 1.65;
      this.rings.push({
        x: point.x,
        y: point.y,
        life: 0.34,
        maxLife: 0.34,
        heavy: true,
        color: id === 46 ? '#ea7f94' : id === 58 ? '#b084ff' : '#f4976c',
        angle: 0,
      });
      this.spawnBurst(
        point.x,
        point.y,
        id === 46 ? '#f2d07d' : id === 58 ? '#4ad6c0' : '#f4976c',
        18
      );
    } else if (!block && id === 55) {
      b.gutBend = 0;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, 320, MAX_AIR_APEX_Y);
      b.vx = hitDir * 440;
      b.stun = Math.max(b.stun, 0.85);
      this.rings.push(
        { x: point.x, y: point.y, life: 0.36, maxLife: 0.36, heavy: true, color: '#ff7048', angle: 0.1 },
        { x: point.x, y: point.y, life: 0.28, maxLife: 0.28, heavy: true, color: '#f7c143', angle: -0.3 }
      );
      this.spawnBurst(point.x, point.y, '#ff7048', 22);
    } else if (!block && id === 20) {
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, Math.max(b.vy, 345), 125);
      b.vx = hitDir * 70;
      b.stun = Math.max(b.stun, 0.42);
      b.knockdown = false;
    } else if (!block && (id === 21 || id === 22)) {
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, Math.max(b.vy, 145), 135);
      b.vx = hitDir * 55;
      b.stun = Math.max(b.stun, 0.28);
    } else if (!block && id === 23) {
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, 240, 155);
      b.vx = hitDir * 390;
    } else if (!block && id === 47) {
      a.dash = 0;
      a.vx = hitDir * 45;
      b.gutBend = 0;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, 295, 155);
      b.vx = hitDir * 470;
      b.stun = Math.max(b.stun, 0.78);
      this.rings.push({ x: point.x, y: point.y, life: 0.3, maxLife: 0.3, heavy: true, color: '#f7c143', angle: 0.15 });
      this.spawnBurst(point.x, point.y, '#f7c143', 14);
    } else if (!block && id === 51) {
      b.gutBend = 0;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, 315, MAX_AIR_APEX_Y);
      b.vx = hitDir * 485;
      b.stun = Math.max(b.stun, 0.82);
      this.rings.push({ x: point.x, y: point.y, life: 0.32, maxLife: 0.32, heavy: true, color: '#e59ac7', angle: -0.2 });
      this.spawnBurst(point.x, point.y, '#f2d07d', 16);
    } else if (!block && (id === 6 || id === 42) && a.specialStage < 0) {
      b.gutBend = 0;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(b.y, id === 42 ? 385 : 360, MAX_AIR_APEX_Y);
      b.vx = hitDir * (id === 42 ? 215 : 185);
      b.stun = Math.max(b.stun, 0.75);
    } else if (
      !block &&
      move.reaction === 'launch' &&
      (a.specialStage < 0 || this.specialFinal(a) || (a.specialKind === 2 && a.specialStage === 0))
    ) {
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = capAirLaunchVy(
        b.y,
        [11, 13, 15, 16].includes(id) || a.specialKind === 2 ? 395 : 310,
        MAX_AIR_APEX_Y
      );
      if (a.specialStage >= 0 && this.specialFinal(a)) {
        b.finalLaunch = true;
        b.stun = Math.max(b.stun, 0.95);
      }
    } else if (!block && b.y > 0 && a.specialStage < 0) {
      b.vy = capAirLaunchVy(b.y, Math.max(b.vy, move.limb === 'foot' ? 175 : 145), 150);
    }

    if (!block && a.specialStage >= 0 && a.specialKind === 2 && id === 17) {
      b.juggle = 0;
      b.vy = -520;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      this.cracks.push({ x: b.x, y: FLOOR_Y + 2, life: 1.8, maxLife: 1.8, scale: 1.4 });
      this.rings.push({ x: b.x, y: FLOOR_Y - 3, life: 0.25, maxLife: 0.25, heavy: true, color: '#ef927c', angle: 0 });
    }

    if (!block && a === this.fighters[0]) {
      this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
      this.comboTimer = 1.25;
      this.progress.bestCombo = Math.max(this.progress.bestCombo, this.combo);
      if (a.specialStage < 0) {
        if (this.combo === 3) a.points += 40;
        if (this.combo === 5) a.points += 75;
      }
    }

    if (a === this.fighters[0] && b !== this.fighters[0] && b.hp > 0) {
      this.survivalFocusUid = b.uid;
    } else if (
      b === this.fighters[0] &&
      a !== this.fighters[0] &&
      a.hp > 0 &&
      !block &&
      (this.mode === 4 || this.mode === 5) &&
      this.watch &&
      Math.random() < 0.7
    ) {
      this.survivalFocusUid = a.uid;
      if (b.attack < 0) {
        const nextFace = Math.sign(a.x - b.x);
        if (nextFace !== 0) b.face = nextFace;
      }
    }

    this.hits += 1;
    const isRapidFlurry = id === 34 || id === 35;
    this.freeze = guardBroken ? 0.095 : isRapidFlurry ? 0.008 : id === 36 ? 0.055 : move.power < 13 ? 0.025 : 0.045;
    this.shake = guardBroken ? 10.5 : id === 36 ? 14 : id === 33 ? 9.5 : isRapidFlurry ? 4.2 : move.power < 13 ? 3.5 : 7.5;
    this.spawnBurst(
      point.x,
      point.y,
      guardBroken ? '#f4976c' : block ? '#88a595' : '#d6a45b',
      guardBroken ? 18 : 12
    );

    const sfxKey = guardBroken
      ? 'guardBreak'
      : block
      ? 'block'
      : id === 8
      ? 'sweep'
      : move.limb === 'hand'
      ? move.power >= 15
        ? 'heavyPunch'
        : 'punch'
      : move.power >= 15
      ? 'heavyKick'
      : 'kick';
    this.audio.playSfx(sfxKey, this.settings.soundEnabled);
    if (!block && (move.power >= 20 || b.hp <= 0)) {
      const painKey =
        b.gender === 'female' ? 'painFemale' : b.style === 0 ? 'painMountain' : 'painMale';
      this.audio.playPain(painKey, this.settings.soundEnabled);
    }

    if (this.settings.vibrationEnabled && a === this.fighters[0] && navigator.vibrate) {
      navigator.vibrate(guardBroken ? 45 : 22);
    }

    if (guardBroken) {
      this.announce(a === this.fighters[0] ? 'Guard Broken · Wide Open!' : 'Guard Broken!', 1.8);
      if (a === this.fighters[0]) this.setMpMoveLabel('Guard Break!', 1.8);
    } else {
      const label = `${move.name} ${block ? 'blocked' : 'landed'}`;
      if (a === this.fighters[0]) {
        this.setMpMoveLabel(label, 1.8);
      } else {
        this.announce(`Rival · ${label}`);
      }
    }

    if (this.practice && a === this.fighters[0] && this.combo >= this.challengeGoal && !block) {
      this.announce(`${this.challengeGoal}-Hit Challenge Cleared!`, 2.0);
      this.challengeGoal += 2;
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 155;
      const life = 0.18 + Math.random() * 0.2;
      this.effects.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 2.2 + Math.random() * 2,
        color,
      });
    }
    if (this.effects.length > 120) this.effects.splice(0, this.effects.length - 120);
  }

  private spawnBlood(x: number, y: number, dir: number, power: number): void {
    const count = power >= 15 ? 10 : power >= 10 ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const life = 0.26 + Math.random() * 0.22;
      const spread = (Math.random() - 0.3) * 0.6;
      const speed = (95 + Math.random() * 195) * (power >= 15 ? 1.25 : 1.0);
      this.blood.push({
        x,
        y,
        px: x,
        py: y,
        vx: dir * speed * Math.cos(spread),
        vy: -130 + Math.random() * 145,
        life,
        maxLife: life,
        radius: 1.6 + Math.random() * 1.6,
        splat: false,
      });
    }
    if (this.blood.length > 72) this.blood.splice(0, this.blood.length - 72);
  }

  private spawnGroundDust(x: number, intensity = 1): void {
    const count = Math.round(9 + 6 * intensity);
    const palette = ['#cbbba0', '#b8a68a', '#dfd2b8'];
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const spread = 0.25 + Math.random() * 0.85;
      const life = 0.42 + Math.random() * 0.34;
      const startR = 9 + Math.random() * 8;
      this.dust.push({
        x: x + (Math.random() - 0.5) * 28 * intensity,
        y: FLOOR_Y - 1 - Math.random() * 6,
        vx: side * (55 + Math.random() * 145) * spread * intensity,
        vy: -(12 + Math.random() * 34) * intensity,
        radius: startR,
        maxRadius: (26 + Math.random() * 20) * intensity,
        life,
        maxLife: life,
        color: palette[i % palette.length],
      });
    }
    if (this.dust.length > 75) this.dust.splice(0, this.dust.length - 75);
  }

  private finishRound(reason: 'ko' | 'timeout'): void {
    this.running = false;
    this.over = true;
    this.clearInputs();

    const p = this.fighters[0];
    const enemyHp = this.fighters.slice(1).reduce((sum, e) => sum + e.hp, 0);

    const isSurvival = this.mode === 4 || this.mode === 5;
    if (isSurvival) {
      const cleared = this.stage >= 3 && this.wave >= 5 && this.waveKills >= this.waveTarget && p.hp > 0;
      this.roundResult = cleared
        ? 'Victory · All 3 Levels Cleared'
        : reason === 'timeout'
        ? `Time Up · Lv.${this.stage}/3 W${this.wave}/5 (${this.survivalKills} KOs)`
        : `Defeated · Lv.${this.stage}/3 W${this.wave}/5 (${this.survivalKills} KOs)`;
      if (this.mode === 4) {
        if (cleared) this.progress.wins += 1;
        this.progress.xp += this.survivalKills * 8 + (cleared ? 80 : 0);
        this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.stage);
      }
      this.saveState();
      this.screen = 'RESULTS';
      this.announce(
        cleared
          ? 'Survival Cleared · All 3 Levels!'
          : `Survival · Level ${this.stage}/3 · Wave ${this.wave}/5 · ${this.survivalKills} KOs`,
        5
      );
      this.emitHud();
      return;
    }

    if (this.campaignActive) {
      const draw = Math.abs(p.hp - enemyHp) < 0.01;
      this.roundResult = draw ? 'Draw' : p.hp > enemyHp ? 'Victory' : 'Opponent wins';
    } else {
      const draw = Math.abs(p.hp - enemyHp) < 0.01;
      this.roundResult = draw ? 'Draw' : p.hp > enemyHp ? 'Victory' : 'Opponent wins';
    }

    if (!this.watch && !this.practice && this.roundResult === 'Victory') {
      this.progress.wins += 1;
      this.progress.xp += 30 + (this.campaignActive ? 10 : 0);
      if (this.campaignActive && this.stage < 3) {
        this.campaignNext = true;
        this.survivalHp = p.hp;
        this.carriedPoints = p.points;
        this.carriedMilestone = p.milestoneUsed;
      } else if (this.campaignActive && this.mode === 3 && this.stage === 3) {
        this.isTournamentWin = true;
      }
    }

    this.saveState();
    this.screen = 'RESULTS';
    this.announce(
      `${reason === 'timeout' ? 'Time up · ' : 'Round complete · '}${this.roundResult}`,
      5
    );
    this.emitHud();
  }

  private controlRadius(name: string): number {
    const base =
      name === 'Punch'
        ? 56
        : name === 'Kick'
        ? 50
        : ['Super1', 'Super2', 'Special', 'SpinKick'].includes(name)
        ? 32
        : 35;
    return base * this.settings.controlScale;
  }

  private formatClock(seconds: number): string {
    const sec = Math.max(0, seconds);
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  private countdownText(): string {
    if (this.practice) return '∞';
    if (this.mode === 4 || this.mode === 5) {
      return this.formatClock(Math.ceil(Math.max(0, this.survivalLevelRemaining)));
    }
    return this.formatClock(Math.ceil(Math.max(0, this.roundRemaining)));
  }

  public emitHud(): void {
    const p = this.fighters[0];
    const rivals = this.fighters.slice(1);
    const aliveRivals = rivals.filter((r) => r.hp > 0);
    const activeRivals = aliveRivals.length;
    const totalRivalHp = aliveRivals.reduce((acc, r) => acc + r.hp, 0);
    const totalRivalMaxHp = aliveRivals.reduce((acc, r) => acc + r.maxHp, 0) || 60;
    const isSurvival = this.mode === 4 || this.mode === 5;

    this.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      practicePartner: this.practicePartner,
      stage: this.stage,
      wave: this.wave,
      timerText: this.countdownText(),
      timerUrgent:
        !this.practice &&
        (isSurvival ? this.survivalLevelRemaining <= 10 : this.roundRemaining <= 10),
      playerHp: p ? p.hp : MAX_HP,
      playerMaxHp: p ? p.maxHp : MAX_HP,
      playerEnergy: p ? p.energy : 100,
      playerName: FIGHTER_STYLES[this.settings.styleChoice]?.name ?? 'The Mountain',
      playerPoints: p ? p.points : 0,
      playerMeter: p ? p.meter : 100,
      canSuper1: p ? this.canSuper(p, 1) : false,
      canSuper2: p ? this.canSuper(p, 2) : false,
      nextMilestone: p ? this.nextMilestone(p) : 600,
      rivalHp: totalRivalHp,
      rivalMaxHp: totalRivalMaxHp,
      rivalEnergy: aliveRivals[0] ? aliveRivals[0].energy : 100,
      rivalName: isSurvival
        ? `Lv.${this.stage}/3 · Wave ${this.wave}/5 · ${this.survivalKills} KOs`
        : rivals.length > 1
        ? `${activeRivals} Rivals`
        : FIGHTER_STYLES[this.settings.enemyChoice]?.name ?? 'The Tiger',
      activeRivals,
      combo: this.combo,
      bestCombo: this.progress.bestCombo,
      challengeGoal: this.challengeGoal,
      announcement: this.announcementTime > 0 ? this.announcement : '',
      mpMoveLabel: this.mpMoveTime > 0 ? this.mpMoveLabel : '',
      resultTitle: this.isTournamentWin ? 'Tournament Champion' : this.roundResult,
      resultWinner: this.roundResult,
      campaignNext: this.campaignNext,
      isTournamentWin: this.isTournamentWin,
      hits: this.hits,
      parries: this.parries,
      survivalKills: this.survivalKills,
      survivalTime: this.formatClock(Math.floor(this.survivalElapsed)),
      bestSurvival: this.progress.bestSurvival,
      editingControls: this.editingControls,
    });
  }

  private render(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, VIEWPORT_W, VIEWPORT_H);

    // 1. Arena backdrop + pearl grade + drifting petals
    drawArenaBackdrop(ctx, this.assets, this.settings.arenaChoice, this.cameraX);
    drawDriftingLeaves(ctx, this.settings.arenaChoice, this.visualTime, this.running);

    if (this.eclipseAlpha > 0.01 || this.superFlash > 0.01) {
      const veil = Math.min(0.45, Math.max(this.eclipseAlpha * 0.45, this.superFlash * 0.72));
      ctx.save();
      ctx.fillStyle = `rgba(14, 12, 22, ${veil})`;
      ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);
      ctx.restore();
    }

    // 2. Camera transform with smooth dynamic zoom & impact shake
    ctx.save();
    const shakeX =
      this.settings.shakeEnabled && this.running
        ? Math.sin(this.phase * 173) * this.shake
        : 0;
    const shakeY =
      this.settings.shakeEnabled && this.running
        ? Math.cos(this.phase * 137) * this.shake * 0.45
        : 0;

    ctx.translate(VIEWPORT_W * 0.5 + shakeX, VIEWPORT_H * 0.62 + shakeY);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-VIEWPORT_W * 0.5 - this.cameraX, -VIEWPORT_H * 0.62);

    drawGroundCracks(ctx, this.cracks);
    drawSmearArcs(ctx, this.smears);
    drawVfx(ctx, this.effects, this.rings, this.waves, this.blood, this.trails, this.slashLines, this.hitSparks);

    // 3. Draw fighters (defeated survival rivals remain flat on the floor for 5s, fading out over the final 0.7s)
    for (const f of this.fighters) {
      const isSurvivalDead =
        (this.mode === 4 || this.mode === 5) && f !== this.fighters[0] && f.hp <= 0;
      if (isSurvivalDead && f.reactionT > 5.0) {
        continue;
      }
      const fadeAlpha =
        isSurvivalDead && f.reactionT > 4.3 ? clamp(1 - (f.reactionT - 4.3) / 0.7, 0, 1) : 1.0;
      if (fadeAlpha <= 0.01) continue;

      const g = resolvePose(f, this.phase);
      ctx.save();
      ctx.globalAlpha = fadeAlpha;
      drawContactShadow(ctx, this.assets.shadow, f, g);

      const auraIntensity =
        f.specialStage >= 0 || this.isV1UltimateActive(f)
          ? 0.95
          : f.focus > 0
          ? 0.65
          : f.dash > 0
          ? 0.45
          : f.meter >= 100 && f.hp > 0 && this.running
          ? 0.24
          : 0;
      if (auraIntensity > 0) {
        drawFightingAura(ctx, f, g, this.phase, auraIntensity);
      }

      drawFluidFighter(ctx, f, g, f.color, f.rimColor, f.sashColor, f.face, f.gender, 1.0, undefined, undefined, undefined, this.phase);
      drawFighterOverlays(ctx, f, g, this.phase, this.specialFinal(f) || this.isV1UltimateActive(f));
      ctx.restore();

      // Floating mini HP bar for multi-enemy Survival waves
      if (this.fighters.length > 2 && f !== this.fighters[0] && f.hp > 0) {
        ctx.fillStyle = 'rgba(20, 26, 30, 0.85)';
        ctx.fillRect(f.x - 26, FLOOR_Y - f.y - 226, 52, 6);
        ctx.fillStyle = '#eb8d66';
        ctx.fillRect(f.x - 25, FLOOR_Y - f.y - 225, (50 * f.hp) / f.maxHp, 4);
      }
    }

    drawDustClouds(ctx, this.dust);

    ctx.restore();

    // 4. Off-screen rival directional indicators in Survival
    if (this.fighters.length > 2) {
      ctx.save();
      ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#d96b45';
      for (const e of this.fighters.slice(1)) {
        if (e.hp <= 0) continue;
        const sx = e.x - this.cameraX;
        if (sx < 30 || sx > VIEWPORT_W - 30) {
          const edge = clamp(sx, 26, VIEWPORT_W - 26);
          ctx.fillText(sx < 30 ? '◀' : '▶', edge - 8, 260);
        }
      }
      ctx.restore();
    }

    // 5. Cinematic letterbox bars during KO or Final Super + Survival level banner
    const inFinalSuper = this.fighters.some((f) => this.specialFinal(f) || this.isV1UltimateActive(f));
    if (this.koTime > 0 || inFinalSuper) {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 16, 20, 0.92)';
      ctx.fillRect(0, 0, VIEWPORT_W, 24);
      ctx.fillRect(0, VIEWPORT_H - 24, VIEWPORT_W, 24);
      if (this.koTime > 0) {
        ctx.font = '700 36px "Cinzel", Georgia, serif';
        ctx.fillStyle = '#f3e1bd';
        ctx.textAlign = 'center';
        ctx.fillText('K N O C K O U T', VIEWPORT_W * 0.5, 195);
      }
      ctx.restore();
    } else if (this.levelBannerTime > 0 && this.levelBanner) {
      const progress = clamp(this.levelBannerTime / 2.2, 0, 1);
      const alpha = progress > 0.85 ? (1 - progress) / 0.15 : progress < 0.2 ? progress / 0.2 : 1;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.textAlign = 'center';
      ctx.font = '700 34px "Cinzel", Georgia, serif';
      ctx.fillStyle = 'rgba(12, 14, 18, 0.72)';
      ctx.fillText(this.levelBanner, VIEWPORT_W * 0.5 + 2, 192);
      ctx.fillStyle = '#f3cf80';
      ctx.fillText(this.levelBanner, VIEWPORT_W * 0.5, 190);
      ctx.restore();
    }

    // 6. Touch controls overlay (auto on touchscreens, or when enabled/editing)
    const showTouch =
      this.editingControls ||
      (this.screen === 'PLAYING' &&
        !this.watch &&
        (this.settings.showTouchControls === 'always' ||
          (this.settings.showTouchControls === 'auto' && this.isTouchDevice)));

    if (showTouch) {
      this.drawTouchControls(ctx);
    }
  }

  private drawTouchControls(ctx: CanvasRenderingContext2D): void {
    const scale = this.settings.controlScale;
    const jc = this.settings.joystickCenter;

    ctx.save();
    // Virtual joystick
    ctx.fillStyle = 'rgba(28, 24, 20, 0.52)';
    ctx.beginPath();
    ctx.arc(jc.x, jc.y, 76 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(211, 180, 123, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(188, 161, 109, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(jc.x, jc.y, 48 * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(183, 162, 124, 0.72)';
    ctx.beginPath();
    ctx.arc(
      jc.x + this.stick.x * 46 * scale,
      jc.y + this.stick.y * 46 * scale,
      28 * scale,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Cardinal movement directional markers on the joystick ring
    ctx.fillStyle = 'rgba(232, 210, 166, 0.78)';
    ctx.font = `700 ${Math.round(11 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◀', jc.x - 60 * scale, jc.y);
    ctx.fillText('▶', jc.x + 60 * scale, jc.y);
    ctx.fillText('▲', jc.x, jc.y - 60 * scale);
    ctx.fillText('▼', jc.x, jc.y + 60 * scale);

    const p = this.fighters[0];
    const activeVals = Array.from(this.touches.values());

    for (const [name, pos] of Object.entries(this.settings.controls)) {
      const r = this.controlRadius(name);
      const pressed = activeVals.includes(name);
      const sk = name === 'Super1' ? 1 : name === 'Super2' ? 2 : 0;
      const isSpecialBtn = name === 'Special';
      const metered = isSpecialBtn || sk > 0;
      const charging =
        p &&
        ((isSpecialBtn && p.meter < 99.9) || (sk > 0 && !this.canSuper(p, sk)));
      const edge = isSpecialBtn
        ? p && p.meter >= 99.9
          ? '#ffe59c'
          : '#dbc68d'
        : name === 'Dash'
        ? '#9cd3c0'
        : '#dac08b';

      ctx.fillStyle = pressed ? 'rgba(197, 208, 195, 0.62)' : 'rgba(30, 25, 20, 0.82)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isSpecialBtn && p && p.meter >= 99.9 ? '#ffe59c' : '#bb955d';
      ctx.lineWidth = isSpecialBtn && p && p.meter >= 99.9 ? 3 : 2.5;
      ctx.stroke();

      const art = this.assets.buttons[name];
      if (art && art.complete && art.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = charging ? 0.55 : pressed ? 0.95 : 0.88;
        ctx.drawImage(art, pos.x - r * 0.85, pos.y - r * 0.85, r * 1.7, r * 1.7);
        ctx.restore();
      } else {
        ctx.fillStyle = charging ? '#95846b' : edge;
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = isSpecialBtn ? (p && p.meter >= 99.9 ? 'ULT' : 'SPECIAL') : name.toUpperCase();
        ctx.fillText(label, pos.x, pos.y - (metered ? 6 : 0));
      }

      if (metered && p) {
        const fraction = isSpecialBtn
          ? clamp(p.meter / 100, 0, 1)
          : this.canSuper(p, sk)
          ? 1
          : clamp(
              (p.points - p.milestoneUsed * 600) /
                Math.max(600, sk * 600 - p.milestoneUsed * 600),
              0,
              0.99
            );
        const rr = r + 7;
        ctx.strokeStyle = 'rgba(128, 118, 91, 0.45)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, rr, 0, Math.PI * 2);
        ctx.stroke();

        if (fraction > 0) {
          ctx.strokeStyle = edge;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, rr, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * fraction);
          ctx.stroke();
        }

        const sub = isSpecialBtn
          ? p.meter >= 99.9
            ? 'ULT'
            : `${Math.floor(p.meter)}%`
          : charging
          ? `${Math.max(this.nextMilestone(p), sk * 600)}`
          : 'READY';
        ctx.fillStyle = edge;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(sub, pos.x, pos.y + 18);
      }
    }

    ctx.restore();
  }
}

export { ARENAS };
