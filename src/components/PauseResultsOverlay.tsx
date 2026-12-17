import React from 'react';
import { List, Settings, RotateCcw, Flag, Play } from 'lucide-react';
import { ARENAS, FIGHTER_STYLES, MODE_NAMES } from '../game/constants';
import { GameModeId, GameSettings, HudSnapshot, PracticePartner } from '../game/types';
import { FIGHTER_PORTRAITS } from './OpeningMenu';

interface PauseResultsOverlayProps {
  hud: HudSnapshot;
  mode: GameModeId;
  partner: PracticePartner;
  settings: GameSettings;
  rank: number;
  wins: number;
  bestCombo: number;
  bestSurvival: number;
  onPartnerChange: (next: PracticePartner) => void;
  onStartOrResume: () => void;
  onOpenMoveList: () => void;
  onOpenSettings: () => void;
  onEndMode: () => void;
  onReturnToSelection: () => void;
}

export function PauseResultsOverlay({
  hud,
  mode,
  partner,
  settings,
  rank,
  wins,
  bestCombo,
  bestSurvival,
  onPartnerChange,
  onStartOrResume,
  onOpenMoveList,
  onOpenSettings,
  onEndMode,
  onReturnToSelection,
}: PauseResultsOverlayProps) {
  const isPaused = hud.screen === 'PAUSED';
  const isSurvival = hud.mode === 4 || hud.mode === 5;
  const arenaName = ARENAS[settings.arenaChoice]?.name ?? 'Cloud Temple';
  const playerStyle = FIGHTER_STYLES[settings.styleChoice] ?? FIGHTER_STYLES[0];
  const rivalStyle = FIGHTER_STYLES[settings.enemyChoice] ?? FIGHTER_STYLES[2];

  const primaryLabel = isPaused
    ? 'Resume'
    : hud.campaignNext
    ? `Next Opponent · Stage ${hud.stage + 1}`
    : hud.isTournamentWin
    ? 'New Tournament'
    : 'Fight Again';

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/58 p-4 backdrop-blur-[2px]">
      <div className="relative w-full max-w-[540px] rounded-sm border border-[#c69d55]/85 bg-gradient-to-b from-[#171d23]/96 via-[#12171c]/96 to-[#0d1115]/96 p-5 md:p-6 text-[#f2e4c2] shadow-[0_20px_50px_rgba(0,0,0,0.8)]">
        {/* Corner Filigree Accents */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 h-3 w-3 border-t-2 border-l-2 border-[#e0b25d]/75" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 h-3 w-3 border-t-2 border-r-2 border-[#e0b25d]/75" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 border-b-2 border-l-2 border-[#e0b25d]/75" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 border-b-2 border-r-2 border-[#e0b25d]/75" />

        {/* Header with Crimson Ink Slash & Rank */}
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#c69d55]/30 pb-3">
          <div className="relative">
            <svg
              viewBox="0 0 240 14"
              className="pointer-events-none absolute -bottom-1 left-0 w-[108%] h-3 opacity-85"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M2 10 Q75 2 160 6 T238 4 L228 11 Q120 13 2 13 Z" fill="#a61e22" />
            </svg>
            <h2 className="relative font-display text-2xl md:text-3xl font-bold tracking-wide text-[#f6d98e] drop-shadow">
              {isPaused ? 'Paused' : hud.resultTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 rounded-sm border border-[#c69d55]/60 bg-[#0e1217]/90 px-3 py-1 text-xs font-semibold text-[#eedcb4] font-mono-num whitespace-nowrap">
            <span>Rank {rank}</span>
            <span aria-hidden="true" className="text-[#c69d55]">·</span>
            <span>Wins {wins}</span>
          </div>
        </div>

        {/* Parchment Match Scroll Strip */}
        <div className="mb-4 rounded-sm border border-[#9d7c46] bg-gradient-to-b from-[#eadcc0] to-[#d4be94] p-3 text-[#23190f] shadow-inner">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={FIGHTER_PORTRAITS[playerStyle.id]}
                alt={playerStyle.name}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-sm border border-[#7c5d30]/70 object-cover"
              />
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-[#1f160d] truncate">
                  {isSurvival
                    ? `${playerStyle.name} vs Shadow Horde`
                    : `${playerStyle.name} vs ${rivalStyle.name}`}
                </div>
                <div className="text-[11px] font-semibold text-[#5a4324] truncate">
                  {MODE_NAMES[hud.mode]} · {arenaName}
                  {isSurvival
                    ? ` · Level ${hud.stage}/3 · Wave ${hud.wave}/5`
                    : hud.mode === 3
                    ? ` · Stage ${hud.stage}`
                    : ''}
                </div>
              </div>
            </div>

            {!isSurvival && (
              <img
                src={FIGHTER_PORTRAITS[rivalStyle.id]}
                alt={rivalStyle.name}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-sm border border-[#7c5d30]/70 object-cover"
              />
            )}
          </div>

          {/* Results Summary Metrics */}
          {!isPaused && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#7c5d30]/30 pt-2 text-xs font-bold text-[#21170c] font-mono-num">
              {isSurvival ? (
                <>
                  <span>
                    Level {hud.stage}/3 · Wave {hud.wave}/5
                  </span>
                  <span>KOs: {hud.survivalKills}</span>
                  <span>Time: {hud.survivalTime}</span>
                  <span>
                    Best Lv.{Math.min(3, Math.max(bestSurvival, hud.bestSurvival, hud.stage))}/3
                  </span>
                </>
              ) : (
                <>
                  <span>Hits Landed: {hud.hits}</span>
                  <span>Parries: {hud.parries}</span>
                  <span>Best Combo: {bestCombo}</span>
                </>
              )}
            </div>
          )}

          {/* Practice Partner Selector inside Pause Menu */}
          {isPaused && mode === 1 && (
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#7c5d30]/30 pt-2">
              <span className="text-[11px] font-bold text-[#4a3519]">Practice Partner</span>
              <div className="flex gap-1">
                {(['Stationary', 'Defending', 'Fighting'] as PracticePartner[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPartnerChange(p)}
                    className={`rounded-sm border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      partner === p
                        ? 'border-[#7c3018] bg-[#8f291c] text-[#fff4e1]'
                        : 'border-[#7c5d30]/40 bg-[#d5bf95]/70 text-[#312415] hover:bg-[#cbb282]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onStartOrResume}
            className="wuxia-blade-btn flex h-12 w-full items-center justify-center gap-2 bg-gradient-to-r from-[#8b1815] via-[#cc2b1e] to-[#e5641b] px-6 font-display text-base md:text-lg font-bold tracking-wider text-[#fff6dc] shadow-[0_0_20px_rgba(229,100,27,0.45)] ring-1 ring-[#ffcf6e]/75 hover:brightness-110 active:scale-[0.99] transition-all whitespace-nowrap cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{primaryLabel}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenMoveList}
              className="wuxia-hex-btn flex h-10 items-center justify-center gap-2 border border-[#c69d55]/65 bg-gradient-to-b from-[#232b34] to-[#13181e] px-4 text-xs font-semibold text-[#f3e3bd] hover:from-[#2d3844] hover:to-[#192028] transition-all whitespace-nowrap cursor-pointer"
            >
              <List className="h-4 w-4 text-[#e0b25d]" />
              <span>Move List</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="wuxia-hex-btn flex h-10 items-center justify-center gap-2 border border-[#c69d55]/65 bg-gradient-to-b from-[#232b34] to-[#13181e] px-4 text-xs font-semibold text-[#f3e3bd] hover:from-[#2d3844] hover:to-[#192028] transition-all whitespace-nowrap cursor-pointer"
            >
              <Settings className="h-4 w-4 text-[#e0b25d]" />
              <span>Settings</span>
            </button>
          </div>

          <div className={`grid gap-2.5 ${isPaused ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {isPaused && (
              <button
                type="button"
                onClick={onEndMode}
                className="wuxia-hex-btn flex h-10 items-center justify-center gap-2 border border-[#c45b4e]/75 bg-gradient-to-b from-[#452020] to-[#291313] px-4 text-xs font-semibold text-[#fadcd6] hover:from-[#5a2929] hover:to-[#351818] transition-all whitespace-nowrap cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5 text-[#f08b7d]" />
                <span>End Mode</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnToSelection}
              className="wuxia-hex-btn flex h-10 items-center justify-center gap-2 border border-[#c69d55]/55 bg-gradient-to-b from-[#1e252c] to-[#12171c] px-4 text-xs font-semibold text-[#e6d3aa] hover:from-[#28313a] hover:to-[#171d24] transition-all whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#e0b25d]" />
              <span>Return to Selection</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
