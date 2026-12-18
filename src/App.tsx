import React, { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MoveListModal } from './components/MoveListModal';
import { SettingsModal } from './components/SettingsModal';
import {
  ARENAS,
  FIGHTER_STYLES,
  MAX_HP,
  MODE_NAMES,
  VIEWPORT_H,
  VIEWPORT_W,
} from './game/constants';
import { WuxiaEngine } from './game/engine';
import {
  GameModeId,
  GameSettings,
  HudSnapshot,
  PracticePartner,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'MENU',
  mode: 0,
  practicePartner: 'Stationary',
  stage: 1,
  timerText: '2:00',
  timerUrgent: false,
  playerHp: MAX_HP,
  playerMaxHp: MAX_HP,
  playerEnergy: 100,
  playerName: FIGHTER_STYLES[0].name,
  playerPoints: 0,
  playerMeter: 100,
  canSuper1: false,
  canSuper2: false,
  nextMilestone: 600,
  rivalHp: MAX_HP,
  rivalMaxHp: MAX_HP,
  rivalEnergy: 100,
  rivalName: FIGHTER_STYLES[2].name,
  activeRivals: 1,
  combo: 0,
  bestCombo: 0,
  challengeGoal: 3,
  announcement: '',
  resultTitle: '',
  resultWinner: '',
  campaignNext: false,
  isTournamentWin: false,
  hits: 0,
  parries: 0,
  survivalKills: 0,
  survivalTime: '0:00',
  bestSurvival: 0,
  editingControls: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WuxiaEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moveListOpen, setMoveListOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [progress, setProgress] = useState({ xp: 0, wins: 0, bestCombo: 0, bestSurvival: 0 });
  const [mode, setMode] = useState<GameModeId>(0);
  const [partner, setPartner] = useState<PracticePartner>('Stationary');

  useEffect(() => {
    const engine = new WuxiaEngine((snap) => setHud(snap));
    engineRef.current = engine;
    setSettings({ ...engine.settings });
    setProgress({ ...engine.progress });
    setMode(engine.mode);
    setPartner(engine.practicePartner);

    if (!canvasRef.current) return;
    const stop = engine.startLoop(canvasRef.current);
    return () => {
      stop();
    };
  }, []);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEWPORT_W,
      y: ((clientY - rect.top) / rect.height) * VIEWPORT_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toCanvasCoords(e.clientX, e.clientY);
    engine.handleCanvasPointer(e.pointerId, pt.x, pt.y, 'down');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    engine.handleCanvasPointer(e.pointerId, pt.x, pt.y, 'move');
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const pt = toCanvasCoords(e.clientX, e.clientY);
    engine.handleCanvasPointer(e.pointerId, pt.x, pt.y, 'up');
  };

  const updateSettings = (patch: Partial<GameSettings>) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.settings = { ...engine.settings, ...patch };
    engine.configurePreviewStance();
    engine.saveState();
    setSettings({ ...engine.settings });
    engine.emitHud();
  };

  const handleModeChange = (nextMode: GameModeId) => {
    setMode(nextMode);
    if (engineRef.current) {
      engineRef.current.mode = nextMode;
      engineRef.current.emitHud();
    }
  };

  const handlePartnerChange = (nextPartner: PracticePartner) => {
    setPartner(nextPartner);
    if (engineRef.current) {
      engineRef.current.practicePartner = nextPartner;
      engineRef.current.emitHud();
    }
  };

  const startOrResume = () => {
    setSettingsOpen(false);
    setMoveListOpen(false);
    engineRef.current?.startMatch();
  };

  const returnToSelection = () => {
    setSettingsOpen(false);
    setMoveListOpen(false);
    if (engineRef.current) {
      engineRef.current.returnToMenu();
      setProgress({ ...engineRef.current.progress });
    }
  };

  const currentStyle = FIGHTER_STYLES[settings?.styleChoice ?? 0];
  const rank = 1 + Math.floor(progress.xp / 100);

  return (
    <div className="relative flex h-screen w-screen items-center justify-center bg-[#0f1113] overflow-hidden">
      {/* 16:9 Combat Stage */}
      <div className="relative aspect-video w-full max-w-[177.78vh] max-h-screen overflow-hidden shadow-2xl">
        <canvas
          ref={canvasRef}
          width={VIEWPORT_W}
          height={VIEWPORT_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="h-full w-full block touch-none"
        />

        {/* Active HUD during gameplay or control layout edit */}
        {(hud.screen === 'PLAYING' || hud.screen === 'PAUSED' || hud.screen === 'RESULTS') && (
          <GameHud
            hud={hud}
            arenaChoice={settings?.arenaChoice ?? 0}
            onPause={() => engineRef.current?.pauseGame()}
            onOpenMoveList={() => {
              engineRef.current?.pauseGame();
              setMoveListOpen(true);
            }}
            onOpenSettings={() => {
              engineRef.current?.pauseGame();
              setSettingsOpen(true);
            }}
            onFinishControlEdit={() => engineRef.current?.finishControlEdit()}
          />
        )}

        {/* Fighter Selection / Pause / Results Overlay */}
        {(hud.screen === 'MENU' || hud.screen === 'PAUSED' || hud.screen === 'RESULTS') &&
          !settingsOpen &&
          !moveListOpen &&
          settings && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 p-4">
              <div className="w-full max-w-[460px] rounded-sm border border-[#b69254]/85 bg-[#151a1d]/92 p-6 text-[#f2e4c2] shadow-2xl">
                <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-[#b69254]/25 pb-3">
                  <h1 className="font-display text-2xl font-bold tracking-wide text-[#ead6a5]">
                    {hud.screen === 'MENU'
                      ? 'Wuxia Combat'
                      : hud.screen === 'PAUSED'
                      ? 'Paused'
                      : hud.resultTitle}
                  </h1>
                  <span className="text-xs text-[#cbb994] font-mono-num">
                    Rank {rank} · Wins {progress.wins}
                  </span>
                </div>

                {hud.screen === 'RESULTS' && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#b69254]/25 bg-[#1c2326] px-4 py-2.5 text-xs text-[#e5d5b0]">
                    {hud.mode === 4 || hud.mode === 5 ? (
                      <>
                        <span className="font-mono-num">Level {hud.stage}/10</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">KOs: {hud.survivalKills}/30</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">Time: {hud.survivalTime}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          Best Lv.{Math.max(progress.bestSurvival, hud.bestSurvival, hud.stage)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-mono-num">Hits Landed: {hud.hits}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">Parries: {hud.parries}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">Best Combo: {progress.bestCombo}</span>
                      </>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#cbb994]">Mode</label>
                      <select
                        value={mode}
                        disabled={hud.screen === 'PAUSED' || hud.campaignNext}
                        onChange={(e) => handleModeChange(Number(e.target.value) as GameModeId)}
                        className="w-full rounded-sm border border-[#b69254]/45 bg-[#202629] px-3 py-2 text-sm text-[#f2e4c2] disabled:opacity-50"
                      >
                        {MODE_NAMES.map((name, idx) => (
                          <option key={name} value={idx}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#cbb994]">Arena</label>
                      <select
                        value={settings.arenaChoice}
                        disabled={hud.screen === 'PAUSED' || hud.campaignNext}
                        onChange={(e) => updateSettings({ arenaChoice: Number(e.target.value) })}
                        className="w-full rounded-sm border border-[#b69254]/45 bg-[#202629] px-3 py-2 text-sm text-[#f2e4c2] disabled:opacity-50"
                      >
                        {ARENAS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#cbb994]">Player Style</label>
                      <select
                        value={settings.styleChoice}
                        disabled={hud.screen === 'PAUSED' || hud.campaignNext}
                        onChange={(e) => updateSettings({ styleChoice: Number(e.target.value) })}
                        className="w-full rounded-sm border border-[#b69254]/45 bg-[#202629] px-3 py-2 text-sm text-[#f2e4c2] disabled:opacity-50"
                      >
                        {FIGHTER_STYLES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#cbb994]">Rival Style</label>
                      <select
                        value={settings.enemyChoice}
                        disabled={hud.screen === 'PAUSED' || hud.campaignNext}
                        onChange={(e) => updateSettings({ enemyChoice: Number(e.target.value) })}
                        className="w-full rounded-sm border border-[#b69254]/45 bg-[#202629] px-3 py-2 text-sm text-[#f2e4c2] disabled:opacity-50"
                      >
                        {FIGHTER_STYLES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {mode === 1 && (
                    <div>
                      <label className="mb-1 block text-xs text-[#cbb994]">
                        Practice Partner Behavior
                      </label>
                      <select
                        value={partner}
                        disabled={hud.screen === 'PAUSED'}
                        onChange={(e) =>
                          handlePartnerChange(e.target.value as PracticePartner)
                        }
                        className="w-full rounded-sm border border-[#b69254]/45 bg-[#202629] px-3 py-2 text-sm text-[#f2e4c2] disabled:opacity-50"
                      >
                        <option value="Stationary">Stationary</option>
                        <option value="Defending">Defending</option>
                        <option value="Fighting">Fighting</option>
                      </select>
                    </div>
                  )}

                  {/* Clean unboxed style summary */}
                  <div className="border-t border-[#b69254]/20 pt-3 text-xs text-[#ded0b0]">
                    <p className="leading-relaxed">{currentStyle.description}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[#cbb994] font-mono-num">
                      <span>Power {Math.round(currentStyle.power * 100)}%</span>
                      <span aria-hidden="true">·</span>
                      <span>Speed {Math.round(currentStyle.speed * 100)}%</span>
                      <span aria-hidden="true">·</span>
                      <span>Special {Math.round(currentStyle.special * 100)}%</span>
                    </div>
                  </div>

                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      onClick={startOrResume}
                      className="w-full rounded-sm border border-[#d4af68] bg-[#7c5827] px-5 py-3 text-sm font-semibold tracking-wide text-white hover:bg-[#91672f] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {hud.screen === 'PAUSED'
                        ? 'Resume'
                        : hud.campaignNext
                        ? `Next Opponent · Stage ${hud.stage + 1}`
                        : hud.screen === 'RESULTS'
                        ? hud.isTournamentWin
                          ? 'New Tournament'
                          : 'Fight Again'
                        : 'Start Match'}
                    </button>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setMoveListOpen(true)}
                        className="flex-1 rounded-sm border border-[#b69254]/45 bg-[#23292c] px-4 py-2 text-xs font-medium text-[#eedcb6] hover:bg-[#2d3539] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Move List
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="flex-1 rounded-sm border border-[#b69254]/45 bg-[#23292c] px-4 py-2 text-xs font-medium text-[#eedcb6] hover:bg-[#2d3539] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Settings
                      </button>
                      {hud.screen !== 'MENU' && (
                        <button
                          type="button"
                          onClick={returnToSelection}
                          className="flex-1 rounded-sm border border-[#b69254]/45 bg-[#23292c] px-4 py-2 text-xs font-medium text-[#eedcb6] hover:bg-[#2d3539] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Return to Selection
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        {/* Move List Modal */}
        {moveListOpen && settings && (
          <MoveListModal
            initialStyle={settings.styleChoice}
            onClose={() => setMoveListOpen(false)}
          />
        )}

        {/* Settings Modal */}
        {settingsOpen && settings && (
          <SettingsModal
            settings={settings}
            onUpdate={updateSettings}
            onEditControls={() => {
              setSettingsOpen(false);
              engineRef.current?.startControlEdit();
            }}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
