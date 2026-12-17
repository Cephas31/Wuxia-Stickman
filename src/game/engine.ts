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
  VIEWPORT_H,
  VIEWPORT_W,
} from './constants';
import { advanceMotion, captureTransitionFrom, createMotion, resolvePose } from './poses';
import {
  clamp,
  createSashChain,
  drawFightingAura,
  drawFluidFighter,
  lerp,
  lerpV,
  stepSashChain,
} from './rig';
import {
  BloodParticle,
  DustCloud,
  Fighter,
  GameModeId,
  GameSettings,
  GhostTrail,
  GroundCrack,
  HudSnapshot,
  ImpactRing,
  MoveSpec,
  Particle,
  PlayerProgress,
  Pose,
  PowerWave,
  PracticePartner,
  SlashLine,
  SmearArc,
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

interface Contact {
  a: Fighter;
  b: Fighter;
  move: MoveSpec;
  point: Vec2;
  id: number;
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
  public campaignActive = false;
  public campaignNext = false;
  public isTournamentWin = false;
  public survivalHp = MAX_HP;
  public carriedPoints = 0;
  public carriedMilestone = 0;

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

  public effects: Particle[] = [];
  public blood: BloodParticle[] = [];
  public dust: DustCloud[] = [];
  public rings: ImpactRing[] = [];
  public waves: PowerWave[] = [];
  public trails: GhostTrail[] = [];
  public smears: SmearArc[] = [];
  public cracks: GroundCrack[] = [];
  public slashLines: SlashLine[] = [];
  public eclipseAlpha = 0;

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
      showTouchControls: 'auto',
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
      }
      if (data.progress) {
        this.progress = { ...this.progress, ...data.progress };
      }
    } catch {
      // Ignore corrupt storage
    }
  }

  public saveState(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ settings: this.settings, progress: this.progress })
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
    const isMirror = !isPlayer && st.id === this.settings.styleChoice;
    const altPalettes = [
      { color: '#3b4a54', rim: '#8bb4c9', sash: '#e6b85c', headband: '#e06443' },
      { color: '#2b5963', rim: '#8ce0e8', sash: '#f7d888', headband: '#ff8ca1' },
      { color: '#5c231c', rim: '#f09475', sash: '#ffd25a', headband: '#6de3cf' },
      { color: '#3d304f', rim: '#bfa3eb', sash: '#79e6d4', headband: '#f28f79' },
    ];
    const alt = altPalettes[(st.id + uid) % altPalettes.length];

    const color = isPlayer || (!isMirror && uid === 1) ? st.color : alt.color;
    const rim = isPlayer || (!isMirror && uid === 1) ? st.rimColor : alt.rim;
    const sash = isPlayer || (!isMirror && uid === 1) ? st.sashColor : alt.sash;
    const headbandColor = isPlayer || (!isMirror && uid === 1) ? st.headbandColor : alt.headband;
    const aura = isPlayer || (!isMirror && uid === 1) ? st.auraColor : '#ff7b59';

    const hbCount = st.id === 3 ? 9 : st.id === 0 ? 5 : 6;
    const ptCount = st.id === 1 ? 9 : 7;
    const hemCount = st.id === 1 ? 9 : 5;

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
      hp: MAX_HP,
      maxHp: MAX_HP,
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
      attackFacing: face,
      evade: '',
      evadeT: 0,
      invulnerable: 0,
      poseFrom: null,
      transitionElapsed: 1,
      transitionDuration: 0.1,
      headband: createSashChain(x - face * 10, FLOOR_Y - 165 * st.heightScale, hbCount),
      ponytail: createSashChain(x - face * 14, FLOOR_Y - 160 * st.heightScale, ptCount),
      waistSash: createSashChain(x - face * 8, FLOOR_Y - 82 * st.heightScale, 7),
      waistSashB: createSashChain(x - face * 12, FLOOR_Y - 80 * st.heightScale, 5),
      hemLeft: createSashChain(
        x + (st.id === 1 ? face * 5 : -10),
        FLOOR_Y - 76 * st.heightScale,
        hemCount
      ),
      hemRight: createSashChain(
        x + (st.id === 1 ? -face * 6 : 10),
        FLOOR_Y - 76 * st.heightScale,
        hemCount
      ),
      springChestLag: 0,
      springHeadWhip: 0,
      squashBias: 1,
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
    this.eclipseAlpha = 0;
    this.clearInputs();
  }

  public startMatch(): void {
    this.audio.unlock();
    if (this.screen === 'PAUSED' && !this.over) {
      this.screen = 'PLAYING';
      this.running = true;
      this.emitHud();
      return;
    }

    if (this.campaignNext) {
      this.stage += 1;
      this.settings.enemyChoice = (this.settings.styleChoice + this.stage) % 4;
      this.campaignNext = false;
      this.resetMatch();
      this.fighters[0].points = this.carriedPoints;
      this.fighters[0].milestoneUsed = this.carriedMilestone;
      if (this.mode === 4) {
        this.fighters[0].hp = clamp(this.survivalHp + 65, 1, MAX_HP);
      }
    } else {
      this.campaignNext = false;
      this.isTournamentWin = false;
      this.stage = 1;
      this.resetMatch();
    }

    this.campaignActive = this.mode >= 3;
    this.practice = this.mode === 1;
    this.watch = this.mode === 2;

    if (this.mode === 4) {
      // Survival multi-rival waves
      this.fighters[0].x = 1100;
      this.fighters[1].x = 1480;
      const waveHp = 125 + Math.min(this.stage * 18, 130);
      this.fighters[1].hp = waveHp;
      this.fighters[1].maxHp = waveHp;

      const left = this.makeFighter(720, 1, 2, (this.settings.enemyChoice + 1) % 4);
      left.hp = waveHp;
      left.maxHp = waveHp;
      left.think = 0.35;
      this.fighters.push(left);

      if (this.stage >= 3) {
        const third = this.makeFighter(1760, -1, 3, (this.settings.enemyChoice + 2) % 4);
        third.hp = waveHp;
        third.maxHp = waveHp;
        third.think = 0.65;
        this.fighters.push(third);
      }
      this.cameraX = this.fighters[0].x - VIEWPORT_W * 0.5;
    }

    this.screen = 'PLAYING';
    this.running = true;
    this.over = false;
    this.announce('Up+Punch: Uppercut · Up+Kick: Air Leg Combo · Hold Punch: Palm · Hold Kick: Sky-Rider', 5.5);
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

  public returnToMenu(): void {
    this.running = false;
    this.over = false;
    this.campaignActive = false;
    this.campaignNext = false;
    this.isTournamentWin = false;
    this.stage = 1;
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

  private clearInputs(): void {
    this.stickId = null;
    this.stick = { x: 0, y: 0 };
    this.touches.clear();
    this.holds.clear();
    this.lastTap.clear();
    this.tapCount.clear();
    this.guardHeld = false;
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

    // Hold-capable keys (Punch, Kick, Sweep)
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
    else if (code === 'KeyH' || code === 'KeyQ') this.performAction(p, 'Special');
    else if (code === 'Digit1') this.performAction(p, 'Super1');
    else if (code === 'Digit2') this.performAction(p, 'Super2');
    else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      const recent = this.inputClock - (this.lastTap.get('Shift') ?? -10) < 0.28;
      const count = recent ? (this.tapCount.get('Shift') ?? 0) + 1 : 1;
      this.tapCount.set('Shift', count);
      this.lastTap.set('Shift', this.inputClock);
      this.performAction(p, count >= 2 ? 'BurstDash' : 'Dash');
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

    if (name === 'Dash' && count === 2) {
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
    let facing = Math.sign(rival.x - f.x);
    if (Math.abs(dir.x) > 0.35 && f === this.fighters[0] && !this.watch) {
      facing = Math.sign(dir.x);
    }
    if (facing !== 0 && facing !== f.face) {
      f.face = facing;
      f.poseFrom = null;
      f.motion = null;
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
    f.contactClampDist = null;
    f.queue = '';
    f.pendingActions = [];
    f.cooldown = 0.35;
    f.focus = 0;
  }

  private startSpecialHit(f: Fighter): void {
    const seq = this.specialSequence(f);
    const moveId = seq[f.specialStage];
    this.beginAttack(f, moveId);
    if (f.style === 0 && (moveId === 32 || moveId === 33)) {
      this.spawnBurst(f.x - f.face * 16, FLOOR_Y - 10, f.auraColor, 12);
      this.audio.playSfx('dash', this.settings.soundEnabled, 0.45);
    }
    if (f.style === 1 && f.specialKind === 0 && moveId === 11) {
      f.y = Math.max(f.y, 1);
      f.vy = 480;
    } else if (f.style === 1 && f.specialKind === 0 && moveId === 44) {
      f.y = Math.max(f.y, 24);
      f.vy = 45;
    } else if (f.style === 1 && f.specialKind === 0 && moveId === 45) {
      f.specialCrossed = false;
      f.crossTime = 0;
      f.y = Math.max(f.y, 48);
      f.vy = 260;
    } else if (f.style === 1 && f.specialKind === 0 && moveId === 46) {
      f.y = Math.max(f.y, 48);
      f.vy = -120;
    }
    if (f.specialKind === 2 && f.specialStage > 0) {
      f.y = Math.max(f.y, 1);
      f.vy = f.specialStage === 1 ? 365 : 145;
    }
    if (f.specialKind === 2 && this.specialFinal(f) && moveId === 17) {
      f.vy = -380;
    }
    if (f.specialStage === 0) {
      this.announce(f.stats.specialNames[f.specialKind] ?? 'Wuxia Art', 2.0);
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

  private performAction(f: Fighter, kind: string, bufferedDir: Vec2 | null = null): void {
    if (!this.running || this.koTime > 0 || f.specialStage >= 0 || f.hp <= 0) return;
    if (f.stun > 0) return;

    if (kind === 'Dash' || kind === 'BurstDash') {
      if ((f.dashCd <= 0 || (kind === 'BurstDash' && f.dashCd > 0.32)) && f.energy >= 10) {
        const burstDash = kind === 'BurstDash';
        captureTransitionFrom(f, resolvePose(f, this.phase), 0.06);
        let dir = f.face;
        const iv = this.inputVector();
        if (f === this.fighters[0] && Math.abs(iv.x) > 0.25) {
          dir = Math.sign(iv.x);
        }
        f.dashDir = dir;
        f.dash = burstDash ? 0.3 : 0.18;
        f.dashCd = burstDash ? 0.85 : 0.65;
        f.energy -= f.style === 3 ? 8 : 10;
        f.vx = dir * 670;
        if (f.y > 1) {
          const aim = f === this.fighters[0] ? iv : { x: dir, y: 0 };
          f.vy = Math.abs(aim.y) > 0.3 ? -aim.y * 330 : Math.max(f.vy, 30);
          f.airDash = true;
        } else if (dir * f.face < 0) {
          const aim = f === this.fighters[0] ? iv : { x: 0, y: 0 };
          f.evade = aim.y < -0.4 ? 'backflip' : '';
          f.evadeT = 0;
          f.invulnerable = 0.16;
          f.dash = 0.28;
          if (f.evade === 'backflip') {
            f.y = 1;
            f.vy = 440;
          }
        }
        f.dashTotal = f.dash;
        this.audio.playSfx('dash', this.settings.soundEnabled);
      }
      return;
    }

    if (kind === 'jump') {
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
        f.vy = 520 * (f.style === 1 ? 1.15 : 1.0);
        f.airDash = false;
        if (f.x < LEFT_EDGE + 15 || f.x > RIGHT_EDGE - 15) {
          f.vx = f.x < LEFT_EDGE + 15 ? 430 : -430;
          f.dash = 0.12;
          f.dashDir = Math.sign(f.vx);
        }
        this.audio.playSfx('jump', this.settings.soundEnabled);
      }
      return;
    }

    if (kind === 'Special' || kind === 'Super1' || kind === 'Super2') {
      const sk = kind === 'Special' ? 0 : kind === 'Super1' ? 1 : 2;
      if (
        f.attack >= 0 ||
        f.cooldown > 0 ||
        (sk === 0 && f.meter < 99.9) ||
        (sk > 0 && !this.canSuper(f, sk))
      ) {
        if (f === this.fighters[0]) {
          this.announce(
            sk === 0 ? 'Special charging' : `Next super at ${this.nextMilestone(f)} points`
          );
        }
        return;
      }
      this.faceAttack(
        f,
        f === this.fighters[0] && !this.watch ? this.inputVector() : { x: 0, y: 0 }
      );
      if (sk === 0) f.meter = 0;
      else f.milestoneUsed = Math.floor(f.points / 600);

      f.specialKind = sk;
      f.specialTarget = this.nearestEnemy(f, f.face).uid;
      f.specialConfirmed = false;
      f.specialCrossed = false;
      f.crossTime = 0;
      f.specialCharge = sk === 1 ? 0.24 : sk === 2 ? 0.12 : 0;
      f.focus = 5.0;
      this.waves.push({
        x: f.x,
        y: FLOOR_Y - 65,
        life: 0.65,
        maxLife: 0.65,
        color: f.rimColor,
      });
      this.spawnBurst(f.x, FLOOR_Y - 70, f.rimColor, 24);
      f.specialStage = 0;
      f.guard = false;
      f.queue = '';
      f.pendingActions = [];
      f.attackFacing = f.face;
      this.startSpecialHit(f);
      this.audio.playSfx('power', this.settings.soundEnabled);
      return;
    }

    if (f.guard && f === this.fighters[0]) {
      f.guard = false;
    }

    if (f.attack >= 0 || f.cooldown > 0 || f.airComboStage >= 0) {
      const aim =
        bufferedDir ?? (f === this.fighters[0] && !this.watch ? this.inputVector() : { x: 0, y: 0 });
      if (f.airComboStage >= 0) return;
      if (f.queue === '') {
        f.queue = kind;
        f.queuedDirection = aim;
      } else if (f === this.fighters[0] && !this.watch && f.pendingActions.length < 3) {
        f.pendingActions.push({ kind, dir: aim });
      }
      return;
    }

    let moveId = -1;
    const dir =
      bufferedDir ?? (f === this.fighters[0] && !this.watch ? this.inputVector() : { x: 0, y: 0 });
    const isBackKickInput = kind === 'BackKick' || (kind === 'Kick' && f.y <= 15 && dir.x * f.face < -0.4);
    if (!isBackKickInput) {
      this.faceAttack(f, dir);
    }

    const styleCombos = STYLE_BASIC_COMBOS[f.style] ?? STYLE_BASIC_COMBOS[0];
    const punchComboSeq = styleCombos.punch;
    const kickComboSeq = styleCombos.kick;

    switch (kind) {
      case 'Palm':
        moveId = 7;
        break;
      case 'SkyKick':
        moveId = 13;
        break;
      case 'SweepKick':
        moveId = 12;
        break;
      case 'BackKick':
        moveId = 18;
        break;
      case 'AirLegCombo':
        moveId = 20;
        break;
      case 'Punch':
        if (dir.y < -0.45) moveId = 6;
        else if (dir.y > 0.45) moveId = 10;
        else {
          moveId = punchComboSeq[f.indices[0] % punchComboSeq.length];
          f.indices[0] = (f.indices[0] + 1) % punchComboSeq.length;
          f.comboChainTimer = 0.85;
        }
        break;
      case 'Kick':
        if (isBackKickInput) {
          moveId = 18;
        } else if (dir.y < -0.45) {
          // Holding Up + Kick triggers airborne alternating leg combo (body hit on ascent + 3 rapid face kicks before gravity)
          moveId = 20;
        } else if (f.y > 15) {
          moveId = Math.abs(dir.x) > 0.4 ? 13 : 9;
        } else if (dir.x * f.face > 0.45) {
          moveId = 5;
        } else {
          moveId = kickComboSeq[f.indices[1] % kickComboSeq.length];
          f.indices[1] = (f.indices[1] + 1) % kickComboSeq.length;
          f.comboChainTimer = 0.85;
        }
        break;
      case 'Sweep':
        moveId = f.y > 15 ? 9 : 8;
        break;
    }

    if (moveId < 0) return;
    if (moveId === 8) {
      if (f.sweepCd > 0) {
        if (f === this.fighters[0]) this.announce('Sweep recovering');
        return;
      }
      const target = this.nearestEnemy(f, f.face);
      if (target.reaction === 'fall' || (target.y <= 1 && target.knockdown)) {
        if (f === this.fighters[0]) this.announce('Opponent already downed');
        return;
      }
    }
    if (f.energy < MOVES[moveId].cost) {
      if (f === this.fighters[0]) {
        this.announce('Recover stamina before a heavy attack');
      }
      return;
    }
    f.energy -= MOVES[moveId].cost;
    if (moveId === 8) f.sweepCd = 1.9;
    this.beginAttack(f, moveId);
    if (moveId === 20) {
      f.airComboStage = 0;
      f.y = Math.max(1, f.y);
      f.vy = 495;
      f.vx = f.face * 155;
      f.queue = '';
      f.pendingActions = [];
      if (f === this.fighters[0]) {
        this.announce('Airborne Alternating Leg Combo!', 1.6);
      }
    } else if (moveId === 13) {
      f.y = Math.max(1, f.y);
      f.vy = 430;
      f.aerialDrive = 0.66;
      f.vx = f.face * 590;
      this.announce('Wuxia · Sky-Rider Kick', 1.5);
    }
  }

  private beginAttack(f: Fighter, id: number): void {
    captureTransitionFrom(f, resolvePose(f, this.phase), f.specialStage >= 0 || f.hit ? 0.095 : 0.075);
    f.attack = id;
    f.attackT = 0;
    f.hit = false;
    f.contactClampDist = null;
    f.lastTip = null;
    f.visualTip = null;
    f.tipTrail = [];
    f.attackFacing = f.face;
    if (f === this.fighters[0]) {
      this.announce(MOVES[id].name);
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
    const preferredGap = f.style === 0 ? 105 : f.style === 1 ? 123 : f.style === 2 ? 88 : 115;

    if (f.retreat > 0) {
      this.setGuard(f, other.attack >= 0 && gap < 165 && f.energy >= 20 && f.guardLock <= 0);
      if (gap > RETREAT_MIN_GAP) return 0;
      return f.stun <= 0 ? -f.face : 0;
    }
    if (f.rest > 0) {
      this.setGuard(f, other.attack >= 0 && gap < 150 && f.energy >= 20 && f.guardLock <= 0);
      return 0;
    }

    f.think -= dt;
    if (f.think <= 0) {
      f.think =
        (0.22 + Math.random() * 0.3) / (0.7 + this.settings.aggression + effDiff * 0.21);
      f.plan = 'approach';
      if (
        other.attack >= 0 &&
        gap < 155 &&
        f.energy >= 20 &&
        f.guardLock <= 0 &&
        Math.random() < 0.12 + effDiff * 0.12
      ) {
        f.plan = 'guard';
      } else if (gap < 65 && Math.random() < 0.18) {
        f.plan = 'retreat';
      }

      if (gap < 150 && f.plan !== 'guard' && Math.random() < this.settings.aggression + 0.15) {
        this.setGuard(f, false);
        if (this.canSuper(f, 2) && Math.random() < 0.14) {
          this.performAction(f, 'Super2');
        } else if (this.canSuper(f, 1) && Math.random() < 0.12) {
          this.performAction(f, 'Super1');
        } else if (f.meter >= 100 && f.hp < MAX_HP * 0.65 && Math.random() < 0.12) {
          this.performAction(f, 'Special');
        } else {
          const behindEnemy = this.fighters.some(
            (e) => e !== f && e.hp > 0 && (e.x - f.x) * f.face < -10 && Math.abs(e.x - f.x) < 125
          );
          const canSweep = f.sweepCd <= 0 && other.reaction !== 'fall';
          let choices = canSweep ? ['Punch', 'Punch', 'Kick', 'Sweep'] : ['Punch', 'Punch', 'Kick'];
          if (behindEnemy && Math.random() < 0.45) choices = ['BackKick', 'Kick'];
          else if (other.guard && effDiff >= 1) choices = canSweep ? ['Sweep', 'Kick', 'Sweep'] : ['Kick', 'Punch'];
          else if (f.style === 1 || gap > 115) choices = ['Kick', 'Kick', 'Punch'];
          else if (f.style === 2) choices = ['Punch', 'Punch', 'Punch', 'Kick'];
          else if (f.style === 3) choices = canSweep ? ['Punch', 'Sweep', 'BackKick', 'Kick'] : ['Punch', 'BackKick', 'Kick'];
          if (other.y > 30 && gap < 140) choices = ['Kick', 'Punch'];
          this.performAction(f, choices[Math.floor(Math.random() * choices.length)]);
        }
      }

      if (gap > 220 && gap < 440 && f.chargeCd <= 0 && Math.random() < 0.28) {
        this.performAction(f, 'Dash');
        f.chargeCd = 4;
      }
      if (gap > 130 && gap < 220 && Math.random() < 0.06) {
        this.performAction(f, 'jump');
      }
    }

    this.setGuard(f, f.plan === 'guard');
    if (f.plan === 'guard') return 0;
    if (f.plan === 'retreat') return -f.face;
    return gap > preferredGap ? f.face : 0;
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
            if (p) {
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
      const active = this.fighters.filter((f) => f.specialStage >= 0);
      const launched = this.fighters.find((f) => f.finalLaunch && f.y > 0);
      if (this.koTime > 0) {
        elapsed *= 0.28;
      } else if (active.length > 0) {
        const finals = active.filter((f) => this.specialFinal(f));
        const isRapid = active.some((f) => f.attack === 34 || f.attack === 35);
        if (finals.length > 0) {
          elapsed *= 0.54;
        } else if (isRapid) {
          elapsed *= 0.88;
        } else {
          elapsed *= 0.72;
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

      if (this.running && !this.practice && this.koTime <= 0) {
        this.roundRemaining = Math.max(0, this.roundRemaining - dt);
        if (this.roundRemaining <= 0) {
          this.finishRound('timeout');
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
        if (f.style === 1) {
          stepSashChain(
            f.hemLeft,
            { x: waistAnchor.x + f.face * 5, y: waistAnchor.y + 3 },
            idleWind * 0.4 + f.face * 0.14,
            0.8,
            7.4,
            dt
          );
          stepSashChain(
            f.hemRight,
            { x: waistAnchor.x - f.face * 6, y: waistAnchor.y + 3 },
            idleWind * 0.5 - f.face * 0.2,
            0.8,
            7.4,
            dt
          );
        } else {
          stepSashChain(f.hemLeft, { x: waistAnchor.x - 8, y: waistAnchor.y + 3 }, idleWind * 0.4 - 0.1, 0.8, 7.2, dt);
          stepSashChain(f.hemRight, { x: waistAnchor.x + 8, y: waistAnchor.y + 3 }, idleWind * 0.4 + 0.1, 0.8, 7.2, dt);
        }
      }
    }
  }

  private tick(dt: number): void {
    this.frameCounter += 1;
    this.phase += dt;
    this.shake = Math.max(0, this.shake - dt * 42);
    this.announcementTime = Math.max(0, this.announcementTime - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer === 0) this.combo = 0;

    const player = this.fighters[0];
    if (!player) return;
    const enemy = this.nearestEnemy(player);
    let direction = this.inputVector().x;

    for (const f of this.fighters) {
      if (f.hp > 0 && f.attack < 0 && f.stun <= 0 && f.specialStage < 0) {
        let rival = this.nearestEnemy(f);
        if (f === player && Math.abs(direction) > 0.35 && this.fighters.length > 2) {
          rival = this.nearestEnemy(f, Math.sign(direction));
        }
        const nextFace = Math.sign(rival.x - f.x);
        if (nextFace !== 0 && nextFace !== f.face) {
          f.face = nextFace;
          f.motion = null;
          f.poseFrom = null;
        }
      }
    }

    const threat = this.fighters
      .slice(1)
      .some(
        (e) =>
          e.hp > 0 &&
          e.attack >= 0 &&
          Math.abs(player.x - e.x) < 175 &&
          Math.sign(e.x - player.x) === player.face
      );
    const block =
      this.guardHeld ||
      this.keysDown.has('KeyL') ||
      (direction * player.face < -0.25 && threat);
    this.setGuard(player, block);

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
        if (
          (a.specialStage === 3 &&
            (a.specialKind === 2 || (a.style === 1 && a.specialKind === 0)) &&
            !a.specialCrossed &&
            a.specialTarget === b.uid) ||
          (b.specialStage === 3 &&
            (b.specialKind === 2 || (b.style === 1 && b.specialKind === 0)) &&
            !b.specialCrossed &&
            b.specialTarget === a.uid)
        ) {
          continue;
        }
        if (Math.abs(a.y - b.y) < 65 && Math.abs(a.x - b.x) < 58) {
          const mid = (a.x + b.x) * 0.5;
          const s = a.x < b.x ? 1 : -1;
          a.x = clamp(mid - s * 29, LEFT_EDGE, RIGHT_EDGE);
          b.x = clamp(mid + s * 29, LEFT_EDGE, RIGHT_EDGE);
          a.motion = null;
          b.motion = null;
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

    const inSuper = this.fighters.some((f) => f.specialStage >= 0);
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

    if (this.practice) {
      for (const f of this.fighters) f.hp = MAX_HP;
    } else {
      for (const rival of this.fighters.slice(1)) {
        if (rival.hp <= 0 && rival.reaction !== 'ko') {
          rival.reaction = 'ko';
          rival.reactionT = 0;
          rival.stun = 5;
          rival.attack = -1;
          rival.specialStage = -1;
          rival.queue = '';
          rival.pendingActions = [];
          rival.vy = 135;
          rival.y = Math.max(rival.y, 1);
        }
      }
    }

    if (
      !this.practice &&
      (player.hp <= 0 || this.fighters.slice(1).every((e) => e.hp <= 0)) &&
      this.koTime <= 0
    ) {
      this.koTime = 2.8;
      this.audio.playSfx('ko', this.settings.soundEnabled);
      this.announce('KNOCKOUT · Slow Motion', 4.0);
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
    f.gutBend = Math.max(0, f.gutBend - dt * (f.stun > 0 ? 0.35 : 2.6));
    f.dashCd = Math.max(0, f.dashCd - dt);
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
      if (f.evadeT > 0.65) f.evade = '';
    }
    f.hurtLoad = Math.max(0, f.hurtLoad - dt * 6);
    if (f.retreat > 0) {
      f.retreat = Math.max(0, f.retreat - dt);
      if (f.retreat === 0) f.rest = RETREAT_REENGAGE_DELAY;
    } else if (f.rest > 0) {
      f.rest = Math.max(0, f.rest - dt);
    }

    if (f.reaction !== '') {
      f.reactionT += dt;
      if (f.reactionT > (f.reaction === 'fall' ? 1.58 : 1.25) && f.reaction !== 'ko') {
        f.reaction = '';
      }
    }

    if (wasStunned && f.stun <= 0 && f.specialStage >= 0) {
      f.stun = 1e-5;
      captureTransitionFrom(f, resolvePose(f, this.phase), 0.11);
      f.stun = 0;
      f.lastTip = null;
      f.visualTip = null;
    }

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
          const isCrossVault =
            f.specialStage === 3 &&
            !f.specialCrossed &&
            (f.specialKind === 2 || (f.style === 1 && f.specialKind === 0));
          if (isCrossVault) {
            f.crossTime += dt;
            f.vx = f.face * (f.style === 1 ? 560 : 490);
            if ((other.x - f.x) * f.face < -78 || f.crossTime > (f.style === 1 ? 0.38 : 0.68)) {
              f.specialCrossed = true;
              f.face = other.x > f.x ? 1 : -1;
              f.attackFacing = f.face;
              f.poseFrom = null;
              f.lastTip = null;
            }
          } else {
            if (f.attackT < 0.08) f.face = other.x > f.x ? 1 : -1;
            const distance = Math.abs(other.x - f.x);
            const isMountainRush = f.attack === 32 || f.attack === 33;
            const isCraneRush = f.style === 1 && f.specialKind === 0;
            const desired =
              f.attack === 17 || f.attack === 46
                ? 88
                : [32, 33, 34, 35].includes(f.attack)
                ? 94
                : f.attack === 36
                ? 70
                : [6, 14, 15].includes(f.attack)
                ? 54
                : f.attack === 10
                ? 68
                : f.specialKind === 2 || isCraneRush
                ? 78
                : 86;
            const maxRushSpeed = isMountainRush ? 780 : isCraneRush ? 680 : f.specialKind > 0 ? 560 : 440;
            f.vx =
              f.face *
              clamp(
                (distance - desired) * (isMountainRush ? 16 : isCraneRush ? 14 : 12),
                f.attack === 17 || f.attack === 46 ? -160 : 0,
                maxRushSpeed
              );
            if (f.attack >= 0 && MOVES[f.attack].limb === 'hand' && !MOVES[f.attack].isBackAttack && distance < 130) {
              f.contactClampDist = Math.max(42, distance - 12);
            }
          }

          if (
            (f.specialKind === 1 ||
              f.attack === 32 ||
              f.attack === 33 ||
              (f.style === 1 && f.specialKind === 0 && f.specialStage >= 1)) &&
            f.specialCharge <= 0 &&
            Math.abs(f.vx) > 160 &&
            this.frameCounter % 2 === 0
          ) {
            this.trails.push({
              pose: resolvePose(f, this.phase),
              color: f.auraColor,
              face: f.face,
              gender: f.gender,
              style: f.style,
              headbandColor: f.headbandColor,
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
            const targetY = Math.max(28, other.y + (f.attack === 17 ? 117 : 46));
            f.vy = clamp((targetY - f.y) * 18, -420, 550);
          } else if (f.style === 1 && f.specialKind === 0 && f.specialStage >= 2) {
            const targetY =
              f.specialStage === 3 && !f.specialCrossed
                ? Math.max(54, other.y + 72)
                : f.attack === 46
                ? Math.max(46, other.y + 52)
                : Math.max(30, other.y + 18);
            f.vy = clamp((targetY - f.y) * 16, -340, 460);
          }
        }
      }
    } else if (f.airComboStage >= 1 && f.airComboStage <= 3) {
      // Gently close horizontal gap while suspending briefly for the 3 rapid face kicks
      const target = this.nearestEnemy(f, f.face);
      const dist = Math.abs(target.x - f.x);
      f.vx = f.face * clamp((dist - 66) * 8, -90, 220);
      f.vy = 0;
    } else if (f.aerialDrive > 0 && f.attack === 13) {
      f.aerialDrive = Math.max(0, f.aerialDrive - dt);
      f.vx = f.face * lerp(260, 640, clamp(f.aerialDrive / 0.66, 0, 1)) * f.stats.speed;
      if (f.attackT < 0.4) f.vy = Math.max(f.vy, -22);
    } else if (f.dash > 0) {
      f.dash -= dt;
      f.vx = f.dashDir * 640 * f.stats.speed;
      if (this.frameCounter % 3 === 0) {
        this.trails.push({
          pose: resolvePose(f, this.phase),
          color: f.color,
          face: f.face,
          gender: f.gender,
          style: f.style,
          headbandColor: f.headbandColor,
          life: 0.17,
          maxLife: 0.17,
        });
      }
      if (f.y <= 1 && this.frameCounter % 2 === 0) {
        this.spawnBurst(f.x - f.dashDir * 14, FLOOR_Y - 2, '#c8bfa9', 2);
      }
    } else {
      const speed =
        f.retreat > 0 || f.guard
          ? 110
          : f.attack >= 0
          ? 85
          : dir * f.face < 0
          ? 145
          : 195;
      const frontEnemy = this.nearestEnemy(f, f.face);
      const frontGap = Math.abs(frontEnemy.x - f.x);
      const lungePush = f.attack >= 0 && !f.hit && frontGap >= 64 ? f.face * 42 : 0;
      const targetVx = dir * speed * f.stats.speed + lungePush;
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
        // Suspended briefly at apex while executing the 3 rapid airborne face kicks before gravity drops
        f.vy = 0;
      } else {
        f.y += f.vy * dt;
        f.vy -= 1330 * dt;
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
          f.stun = 1.58;
          f.knockdown = false;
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
        f.specialStage === 3 &&
        !f.specialCrossed &&
        (f.specialKind === 2 || (f.style === 1 && f.specialKind === 0))
      )
    ) {
      const visual = resolvePose(f, this.phase);
      const spec = MOVES[f.attack];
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
      const duration = spec.duration;
      if (
        f.attackT >= duration ||
        (f.specialStage < 0 && f.airComboStage < 0 && f.hit && f.queue !== '' && f.attackT > duration * 0.68)
      ) {
        captureTransitionFrom(f, visual, 0.12);
        f.attack = -1;
        f.contactClampDist = null;
        f.tipTrail = [];
        f.cooldown = 0.04;
        if (f.airComboStage >= 0) {
          f.airComboStage += 1;
          if (f.airComboStage === 1) {
            f.vy = 0;
            this.beginAttack(f, 22); // Rapid Face Kick 1 (R)
          } else if (f.airComboStage === 2) {
            f.vy = 0;
            this.beginAttack(f, 21); // Rapid Face Kick 2 (L)
          } else if (f.airComboStage === 3) {
            f.vy = 0;
            this.beginAttack(f, 23); // Rapid Face Kick 3 Finisher (R)
          } else {
            f.airComboStage = -1;
            f.cooldown = 0.18;
          }
        } else if (f.specialStage >= 0) {
          const target = this.comboTarget(f);
          if (
            (f.specialKind > 0 && !f.specialConfirmed) ||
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
    if (f.style === 1) {
      stepSashChain(
        f.hemLeft,
        { x: waistAnchor.x + f.face * 5, y: waistAnchor.y + 3 },
        windX * 0.45 + f.face * 0.14,
        0.82,
        7.4,
        dt
      );
      stepSashChain(
        f.hemRight,
        { x: waistAnchor.x - f.face * 6, y: waistAnchor.y + 3 },
        windX * 0.55 - f.face * 0.22,
        0.82,
        7.4,
        dt
      );
    } else {
      stepSashChain(f.hemLeft, { x: waistAnchor.x - 8, y: waistAnchor.y + 3 }, windX * 0.5 - 0.15, 0.82, 7.2, dt);
      stepSashChain(f.hemRight, { x: waistAnchor.x + 8, y: waistAnchor.y + 3 }, windX * 0.5 + 0.15, 0.82, 7.2, dt);
    }
  }

  private getMoveTip(g: Pose, moveId: number, spec: MoveSpec): Vec2 {
    if (moveId === 11) return g.ka;
    if (moveId === 14 || moveId === 24) return g.ea;
    const key = `${spec.limb}${spec.rear ? 'B' : 'A'}` as 'handA' | 'handB' | 'footA' | 'footB';
    return g[key];
  }

  private findContact(attacker: Fighter, defender: Fighter): Contact | null {
    if (
      (attacker.specialStage === 3 &&
        !attacker.specialCrossed &&
        (attacker.specialKind === 2 || (attacker.style === 1 && attacker.specialKind === 0))) ||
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
      defender.invulnerable > 0
    ) {
      return null;
    }

    const move = MOVES[attacker.attack];
    if (move.isBackAttack) {
      if ((defender.x - attacker.x) * attacker.face > 18) return null;
    } else if ((defender.x - attacker.x) * attacker.face < -18) {
      return null;
    }

    const geometry = resolvePose(attacker, this.phase);
    const tip = this.getMoveTip(geometry, attacker.attack, move);
    const old = attacker.lastTip ?? tip;
    attacker.lastTip = tip;

    const progress = attacker.attackT / move.duration;
    const isRapidOrSlam =
      attacker.attack === 34 ||
      attacker.attack === 35 ||
      attacker.attack === 36 ||
      attacker.attack === 39 ||
      attacker.attack === 40 ||
      attacker.attack === 41 ||
      attacker.attack === 44 ||
      attacker.attack === 45 ||
      attacker.attack === 46;
    const minProg =
      attacker.attack === 38 || attacker.attack === 43 ? 0.3 : isRapidOrSlam ? 0.16 : 0.25;
    const maxProg = isRapidOrSlam ? 0.9 : 0.85;
    if (attacker.hit || progress < minProg || progress > maxProg) return null;

    const receiver = resolvePose(defender, this.phase);
    const targets: Array<[Vec2, Vec2, number]> =
      attacker.attack === 8
        ? [
            [receiver.hip, receiver.ka, 11],
            [receiver.ka, receiver.footA, 11],
            [receiver.hip, receiver.kb, 11],
            [receiver.kb, receiver.footB, 11],
          ]
        : [
            [receiver.head, receiver.head, 19],
            [receiver.chest, receiver.hip, 14],
          ];

    for (const [tA, tB, rad] of targets) {
      const res = closestDistanceBetweenSegments(old, tip, tA, tB);
      const pad = isRapidOrSlam ? 15 : move.limb === 'foot' ? 10 : 9;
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
  }

  private applyContact(contact: Contact): void {
    const { a, b, move, point, id } = contact;
    const hitDir = move.isBackAttack ? -a.face : a.face;
    const frontal = Math.sign(a.x - b.x) === b.face;
    const block = b.guard && frontal && id !== 8;

    // Lock attacker reach onto target contact plane so limbs do not extend past opponent
    a.contactClampDist = Math.max(40, Math.abs(b.x - a.x) - 12);

    if (block && b.parry > 0) {
      captureTransitionFrom(a, resolvePose(a, this.phase), 0.055);
      this.cancelDashOnContact(a);
      a.stun = 0.32;
      if (a.specialStage >= 0 && a.specialKind > 0) this.cancelSpecial(a);
      if (a.specialStage < 0) {
        a.attack = -1;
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
      this.spawnBurst(point.x, point.y, '#6d9d8d', 16);
      this.audio.playSfx('parry', this.settings.soundEnabled);
      this.announce('Parry · Counter Opening!', 1.5);
      return;
    }

    captureTransitionFrom(b, resolvePose(b, this.phase), 0.045);
    this.cancelDashOnContact(b);

    const guardDrain =
      (7 + move.power * 0.95 * a.stats.power) *
      (a.style === 0 ? 1.25 : id === 37 ? 1.3 : 1.0);
    const guardBroken = block && b.energy <= guardDrain;
    const blockMult = guardBroken ? 0.48 : block ? (id === 37 ? 0.34 : 0.24) : 1.0;

    let damage = move.power * a.stats.power * b.stats.defense * blockMult;
    if (a.specialStage >= 0) {
      const baseSp = STYLE_SPECIAL_DAMAGE[a.style]?.[a.specialKind]?.[a.specialStage] ?? move.power;
      damage = baseSp * (0.85 + 0.15 * a.stats.special) * blockMult;
      if (!block || guardBroken) a.specialConfirmed = true;
    } else if (a.focus > 0) {
      damage *= 1.08;
    }
    if (a.style === 2 && a.indices[0] % 3 === 0 && id === 2) {
      damage *= 1.12;
    }

    this.rings.push({
      x: point.x,
      y: point.y,
      life: guardBroken ? 0.32 : 0.22,
      maxLife: guardBroken ? 0.32 : 0.22,
      heavy: guardBroken || move.power >= 13,
      color: guardBroken ? '#f4976c' : block ? '#b4d4c7' : '#f6d29c',
      angle: Math.random() * Math.PI,
    });

    b.hp = Math.max(0, b.hp - damage);
    if (guardBroken) {
      b.energy = 0;
      b.guard = false;
      b.guardLock = 1.35;
      b.guardCd = 1.35;
      b.guardRecoil = 1.0;
      a.points += 45;
      if (b.hp <= 0) a.points += 100;
      this.slashLines.push(
        {
          x1: point.x - 38,
          y1: point.y - 34,
          x2: point.x + 38,
          y2: point.y + 34,
          life: 0.24,
          maxLife: 0.24,
          color: '#f4976c',
        },
        {
          x1: point.x + 38,
          y1: point.y - 34,
          x2: point.x - 38,
          y2: point.y + 34,
          life: 0.24,
          maxLife: 0.24,
          color: '#8ec5b4',
        }
      );
      this.spawnBurst(point.x, point.y, '#8ec5b4', 10);
    } else if (block) {
      b.energy = Math.max(0, b.energy - guardDrain);
      b.points += 10;
      b.guardRecoil = 1.0;
    } else {
      b.points += 5;
      if (a.specialStage < 0) {
        a.points +=
          id === 9 || id === 13
            ? 45
            : id === 8
            ? 35
            : move.limb === 'foot'
            ? 30
            : move.power < 10
            ? 15
            : 25;
      }
      if (b.hp <= 0) a.points += 100;
    }

    if (block && !guardBroken && a.specialStage >= 0 && a.specialKind > 0 && a.specialStage === 0) {
      this.cancelSpecial(a);
    }
    if (b.specialStage >= 0 && b.specialKind > 0) {
      this.cancelSpecial(b);
    }

    b.airComboStage = -1;
    if (b.specialStage < 0) {
      b.attack = -1;
      b.contactClampDist = null;
      b.queue = '';
      b.pendingActions = [];
      b.indices = [0, 0, 0];
      b.comboChainTimer = 0;
    }
    b.stun = guardBroken
      ? Math.max(1.15, move.reaction === 'fall' ? 1.58 : 1.15)
      : block
      ? 0.075
      : move.reaction === 'fall'
      ? 1.58
      : 0.18;
    if (b.specialStage >= 0) {
      b.stun = Math.max(b.stun, move.power < 13 ? 0.28 : 0.4);
    }
    b.reaction = guardBroken ? 'stagger' : block ? 'stagger' : move.reaction;
    b.reactionT = 0;
    b.vx = guardBroken
      ? hitDir * Math.max(220, move.push * 0.85)
      : hitDir * move.push * (block ? 0.22 : 1);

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
      if (a.specialKind === 2 || (a.style === 1 && a.specialKind === 0)) {
        b.y = Math.max(1, b.y);
        b.vy = Math.max(b.vy, a.style === 1 && id === 11 ? 450 : a.style === 1 ? 210 : 285);
        b.knockdown = false;
      }
    }

    if (!block) {
      this.spawnBlood(point.x, point.y, hitDir, move.power);
      if (id === 33) {
        // Strong second rush punch impact burst
        this.rings.push({
          x: point.x,
          y: point.y,
          life: 0.32,
          maxLife: 0.32,
          heavy: true,
          color: '#f7c143',
          angle: 0.25,
        });
        this.spawnBurst(point.x, point.y, '#f7c143', 18);
      }
      if (a.style === 3 && a.specialStage >= 0) {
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
        b.specialStage < 0
      ) {
        b.retreat = 1.4 + Math.random() * 0.6;
        b.hurtLoad = 0;
      }
    }

    b.flash = 0.07;

    if (!block && (id === 40 || id === 41) && a.specialStage < 0) {
      b.reaction = 'body';
      b.gutBend = Math.min(1.4, b.gutBend + 0.42);
      if (b.gutBend > 0.35) b.reactionT = 0.04;
      b.stun = Math.max(b.stun, 0.34);
    }

    if (!block && (id === 36 || id === 46)) {
      // Brutal finisher slam (Mountain Back Slam / Falling Crane Heel): drive opponent into the floor
      b.gutBend = 0;
      b.knockdown = true;
      b.finalLaunch = true;
      b.y = Math.max(46, b.y);
      b.vy = id === 36 ? -720 : -640;
      b.vx = hitDir * (id === 36 ? 135 : 290);
      b.reaction = 'fall';
      b.reactionT = 0;
      b.stun = 1.65;
      this.rings.push({
        x: point.x,
        y: point.y,
        life: 0.34,
        maxLife: 0.34,
        heavy: true,
        color: id === 46 ? '#ea7f94' : '#f4976c',
        angle: 0,
      });
      this.spawnBurst(point.x, point.y, id === 46 ? '#f2d07d' : '#f4976c', 18);
    } else if (!block && id === 20) {
      // Rising Ascent Kick: lifts defender cleanly into the air for the 3 rapid face kicks
      b.y = Math.max(1, b.y);
      b.vy = Math.max(b.vy, 465);
      b.vx = hitDir * 70;
      b.stun = Math.max(b.stun, 0.42);
      b.knockdown = false;
    } else if (!block && (id === 21 || id === 22)) {
      // Rapid airborne face kicks keep defender at kick height via natural upward micro-pops under real gravity
      b.y = Math.max(1, b.y);
      b.vy = Math.max(b.vy, 195);
      b.vx = hitDir * 55;
      b.stun = Math.max(b.stun, 0.28);
    } else if (!block && id === 23) {
      // 3rd rapid face kick finisher launches opponent away as gravity resumes
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = 265;
      b.vx = hitDir * 390;
    } else if (!block && (id === 6 || id === 42) && a.specialStage < 0) {
      // Uppercut sends receiver flying back in a stretched curved-spine trajectory
      b.gutBend = 0;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = id === 42 ? 385 : 360;
      b.vx = hitDir * (id === 42 ? 215 : 185);
      b.stun = Math.max(b.stun, 0.75);
    } else if (
      !block &&
      move.reaction === 'launch' &&
      (a.specialStage < 0 || this.specialFinal(a) || (a.specialKind === 2 && a.specialStage === 0))
    ) {
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      b.vy = [11, 13, 15, 16].includes(id) || a.specialKind === 2 ? 420 : 320;
      if (a.specialStage >= 0 && this.specialFinal(a)) {
        b.finalLaunch = true;
        b.stun = Math.max(b.stun, 0.95);
      }
    } else if (!block && b.y > 0 && a.specialStage < 0) {
      // Natural juggle bounce on mid-air combo hits under accurate gravity (no hovering/glitching)
      b.vy = Math.max(b.vy, move.limb === 'foot' ? 215 : 180);
    }

    if (!block && a.specialStage >= 0 && a.specialKind === 2 && id === 17) {
      b.juggle = 0;
      b.vy = -520;
      b.knockdown = true;
      b.y = Math.max(1, b.y);
      this.cracks.push({ x: b.x, y: FLOOR_Y + 2, life: 1.8, maxLife: 1.8, scale: 1.4 });
      this.rings.push({
        x: b.x,
        y: FLOOR_Y - 3,
        life: 0.25,
        maxLife: 0.25,
        heavy: true,
        color: '#ef927c',
        angle: 0,
      });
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
    this.audio.playSfx(
      guardBroken ? 'guardBreak' : block ? 'block' : move.limb === 'hand' ? 'punch' : 'kick',
      this.settings.soundEnabled
    );

    if (this.settings.vibrationEnabled && a === this.fighters[0] && navigator.vibrate) {
      navigator.vibrate(guardBroken ? 45 : 22);
    }

    if (guardBroken) {
      this.announce(a === this.fighters[0] ? 'Guard Broken · Wide Open!' : 'Guard Broken!', 1.8);
    } else {
      this.announce(
        `${a !== this.fighters[0] ? 'Rival · ' : ''}${move.name} ${block ? 'blocked' : 'landed'}`
      );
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

    if (this.mode === 4 && this.campaignActive) {
      this.roundResult = enemyHp <= 0 && p.hp > 0 ? 'Victory' : 'Opponent wins';
    } else {
      const draw = Math.abs(p.hp - enemyHp) < 0.01;
      this.roundResult = draw ? 'Draw' : p.hp > enemyHp ? 'Victory' : 'Opponent wins';
    }

    if (!this.watch && !this.practice && this.roundResult === 'Victory') {
      this.progress.wins += 1;
      this.progress.xp += 30 + (this.campaignActive ? 10 : 0);
      if (this.mode === 4) {
        this.progress.bestSurvival = Math.max(this.progress.bestSurvival, this.stage);
      }
      if (this.campaignActive && (this.mode === 4 || this.stage < 3)) {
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
      name === 'Punch' ? 48 : ['Super1', 'Super2', 'Special'].includes(name) ? 34 : 37;
    return base * this.settings.controlScale;
  }

  private countdownText(): string {
    if (this.practice) return '∞';
    const sec = Math.ceil(Math.max(0, this.roundRemaining));
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  public emitHud(): void {
    const p = this.fighters[0];
    const rivals = this.fighters.slice(1);
    const activeRivals = rivals.filter((r) => r.hp > 0).length;
    const totalRivalHp = rivals.reduce((acc, r) => acc + r.hp, 0);
    const totalRivalMaxHp = rivals.reduce((acc, r) => acc + r.maxHp, 0) || MAX_HP;

    this.onHudUpdate({
      screen: this.screen,
      mode: this.mode,
      practicePartner: this.practicePartner,
      stage: this.stage,
      timerText: this.countdownText(),
      timerUrgent: !this.practice && this.roundRemaining <= 10,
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
      rivalEnergy: rivals[0] ? rivals[0].energy : 100,
      rivalName:
        rivals.length > 1
          ? `${activeRivals} Rivals`
          : FIGHTER_STYLES[this.settings.enemyChoice]?.name ?? 'The Tiger',
      activeRivals,
      combo: this.combo,
      bestCombo: this.progress.bestCombo,
      challengeGoal: this.challengeGoal,
      announcement: this.announcementTime > 0 ? this.announcement : '',
      resultTitle: this.isTournamentWin ? 'Tournament Champion' : this.roundResult,
      resultWinner: this.roundResult,
      campaignNext: this.campaignNext,
      isTournamentWin: this.isTournamentWin,
      hits: this.hits,
      parries: this.parries,
      editingControls: this.editingControls,
    });
  }

  private render(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, VIEWPORT_W, VIEWPORT_H);

    // 1. Arena backdrop + pearl grade + drifting petals
    drawArenaBackdrop(ctx, this.assets, this.settings.arenaChoice, this.cameraX);
    drawDriftingLeaves(ctx, this.settings.arenaChoice, this.visualTime, this.running);

    if (this.eclipseAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(14, 12, 22, ${this.eclipseAlpha * 0.45})`;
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
    drawVfx(ctx, this.effects, this.rings, this.waves, this.blood, this.trails, this.slashLines);

    // 3. Draw fighters (skip long-defeated survival rivals after 2.2s)
    for (const f of this.fighters) {
      if (this.mode === 4 && f !== this.fighters[0] && f.hp <= 0 && f.reactionT > 2.2) {
        continue;
      }
      const g = resolvePose(f, this.phase);
      drawContactShadow(ctx, this.assets.shadow, f, g);

      const auraIntensity =
        f.specialStage >= 0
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

      const bodyColor = f.flash > 0 ? '#ead4ac' : f.color;
      drawFluidFighter(ctx, f, g, bodyColor, f.rimColor, f.sashColor, f.face, f.gender, 1.0);
      drawFighterOverlays(ctx, f, g, this.phase, this.specialFinal(f));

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

    // 5. Cinematic letterbox bars during KO or Final Super
    const inFinalSuper = this.fighters.some((f) => this.specialFinal(f));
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

    const p = this.fighters[0];
    const activeVals = Array.from(this.touches.values());

    for (const [name, pos] of Object.entries(this.settings.controls)) {
      const r = this.controlRadius(name);
      const pressed = activeVals.includes(name);
      const sk = name === 'Super1' ? 1 : name === 'Super2' ? 2 : 0;
      const metered = name === 'Special' || sk > 0;
      const charging =
        p &&
        ((name === 'Special' && p.meter < 99.9) || (sk > 0 && !this.canSuper(p, sk)));
      const edge =
        name === 'Special'
          ? '#dbc68d'
          : sk === 1
          ? '#75d5ff'
          : sk === 2
          ? '#ef9681'
          : name === 'Guard'
          ? '#8ec5b4'
          : '#dac08b';

      ctx.fillStyle = pressed ? 'rgba(197, 208, 195, 0.62)' : 'rgba(30, 25, 20, 0.82)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#bb955d';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const art = this.assets.buttons[name];
      if (art && art.complete && art.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = charging ? 0.45 : pressed ? 0.95 : 0.88;
        ctx.drawImage(art, pos.x - r * 0.85, pos.y - r * 0.85, r * 1.7, r * 1.7);
        ctx.restore();
      } else {
        ctx.fillStyle = charging ? '#95846b' : edge;
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name === 'Special' ? 'SPECIAL' : 'GUARD', pos.x, pos.y - (metered ? 6 : 0));
      }

      if (metered && p) {
        const fraction =
          sk === 0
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

        const sub =
          sk === 0
            ? `${Math.floor(p.meter)}%`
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
