import React, { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MoveListModal } from './components/MoveListModal';
import { OpeningMenu } from './components/OpeningMenu';
import { PauseResultsOverlay } from './components/PauseResultsOverlay';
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
  wave: 1,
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
  mpMoveLabel: '',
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

  useEffect(() => {
    if (engineRef.current) {
      setProgress({ ...engineRef.current.progress });
    }
  }, [hud.screen]);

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
      engineRef.current.configurePreviewStance();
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

  const rank = 1 + Math.floor(progress.xp / 100);

  return (
    <div className="relative flex h-screen w-screen items-center justify-center bg-[#0b0e12] overflow-hidden">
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

        {/* Opening Menu */}
        {hud.screen === 'MENU' && !settingsOpen && !moveListOpen && settings && (
          <OpeningMenu
            mode={mode}
            partner={partner}
            settings={settings}
            rank={rank}
            wins={progress.wins}
            onModeChange={handleModeChange}
            onPartnerChange={handlePartnerChange}
            onUpdateSettings={updateSettings}
            onStartMatch={startOrResume}
            onOpenMoveList={() => setMoveListOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {/* Pause & Results Overlay */}
        {(hud.screen === 'PAUSED' || hud.screen === 'RESULTS') &&
          !settingsOpen &&
          !moveListOpen &&
          settings && (
            <PauseResultsOverlay
              hud={hud}
              mode={mode}
              partner={partner}
              settings={settings}
              rank={rank}
              wins={progress.wins}
              bestCombo={hud.bestCombo}
              bestSurvival={progress.bestSurvival}
              onPartnerChange={handlePartnerChange}
              onStartOrResume={startOrResume}
              onOpenMoveList={() => setMoveListOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onEndMode={() => {
                setSettingsOpen(false);
                setMoveListOpen(false);
                engineRef.current?.endCurrentMode();
              }}
              onReturnToSelection={returnToSelection}
            />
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
