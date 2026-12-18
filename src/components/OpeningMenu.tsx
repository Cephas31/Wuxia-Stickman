import React, { useState } from 'react';
import {
  ChevronDown,
  List,
  Settings,
  Crown,
  Swords,
  Mountain,
  Users,
} from 'lucide-react';
import { ARENAS, FIGHTER_STYLES, MODE_NAMES } from '../game/constants';
import { GameModeId, GameSettings, PracticePartner } from '../game/types';

import mountainArt from '../assets/images/fighter_mountain_card_1797514878192.jpg';
import craneArt from '../assets/images/fighter_crane_card_1797514877418.jpg';
import tigerArt from '../assets/images/fighter_tiger_card_1797514878735.jpg';
import shadowArt from '../assets/images/fighter_shadow_card_1797514879420.jpg';
import sparringArt from '../assets/images/mode_sparring_banner_1797514878919.jpg';
import survivalArt from '../assets/images/mode_survival_banner_1797514879663.jpg';

export const FIGHTER_PORTRAITS: Record<number, string> = {
  0: mountainArt,
  1: craneArt,
  2: tigerArt,
  3: shadowArt,
};

const MODE_META: Record<GameModeId, { subtitle: string; image: string }> = {
  0: { subtitle: '1v1 Traditional Wuxia Duel', image: sparringArt },
  1: { subtitle: 'Free Combo & Technique Training', image: sparringArt },
  2: { subtitle: 'Spectate High-Skill AI Combat', image: sparringArt },
  3: { subtitle: '3-Stage Gauntlet Championship', image: '/art/arena0.jpg' },
  4: { subtitle: '3 Levels · 5 Incremental Waves', image: survivalArt },
  5: { subtitle: 'AI Endurance Horde Spectate', image: survivalArt },
};

interface OpeningMenuProps {
  mode: GameModeId;
  partner: PracticePartner;
  settings: GameSettings;
  rank: number;
  wins: number;
  onModeChange: (next: GameModeId) => void;
  onPartnerChange: (next: PracticePartner) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStartMatch: () => void;
  onOpenMoveList: () => void;
  onOpenSettings: () => void;
}

function ImageWithFallback({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#23292e] to-[#121619] text-[10px] font-medium text-[#cbb894] ${className ?? ''}`}
      >
        {alt}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function OpeningMenu({
  mode,
  partner,
  settings,
  rank,
  wins,
  onModeChange,
  onPartnerChange,
  onUpdateSettings,
  onStartMatch,
  onOpenMoveList,
  onOpenSettings,
}: OpeningMenuProps) {
  const currentArena = ARENAS[settings.arenaChoice] ?? ARENAS[0];
  const playerStyle = FIGHTER_STYLES[settings.styleChoice] ?? FIGHTER_STYLES[0];
  const rivalStyle = FIGHTER_STYLES[settings.enemyChoice] ?? FIGHTER_STYLES[2];
  const isSurvival = mode === 4 || mode === 5;
  const modeInfo = MODE_META[mode] ?? MODE_META[0];

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-2 sm:p-4">
      {/* Subtle atmospheric edge vignette so the live preview stage and fighters stay visible */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_50%,rgba(10,14,18,0.16)_0%,rgba(8,11,15,0.58)_100%)]" />

      {/* Compact Centered Wuxia Command Plaque */}
      <div className="relative w-full max-w-[540px] max-h-[96%] overflow-y-auto rounded-sm border border-[#c69d55]/85 bg-gradient-to-b from-[#161c22]/90 via-[#11161c]/92 to-[#0d1116]/94 p-3 sm:p-4 text-[#f2e4c2] shadow-[0_20px_50px_rgba(0,0,0,0.82)] backdrop-blur-[3px]">
        {/* Corner Filigree Accents */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t-2 border-l-2 border-[#e0b25d]/75" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t-2 border-r-2 border-[#e0b25d]/75" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b-2 border-l-2 border-[#e0b25d]/75" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 border-b-2 border-r-2 border-[#e0b25d]/75" />

        <div className="space-y-2.5">
          {/* Header: Moon Crest + Title | Rank & Wins */}
          <header className="flex items-center justify-between gap-3 border-b border-[#c69d55]/30 pb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center">
                <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_0_8px_rgba(244,193,92,0.45)]" aria-hidden="true">
                  <defs>
                    <radialGradient id="wuxiaMoonCompact" cx="45%" cy="40%" r="55%">
                      <stop offset="0%" stopColor="#fff7cf" />
                      <stop offset="55%" stopColor="#f2c464" />
                      <stop offset="100%" stopColor="#b87822" />
                    </radialGradient>
                  </defs>
                  <circle cx="40" cy="40" r="34" fill="url(#wuxiaMoonCompact)" stroke="#fde7a9" strokeWidth="1.5" />
                  <path
                    d="M20 33 L40 24 L60 33 L48 34 L45 45 L58 58 L53 60 L42 50 L36 63 L31 61 L36 47 L28 38 L22 44 L19 41 L27 34 Z"
                    fill="#0b0c0e"
                  />
                  <path d="M12 46 L68 29" stroke="#0b0c0e" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </div>

              <div className="relative min-w-0">
                <svg
                  viewBox="0 0 300 18"
                  className="pointer-events-none absolute -bottom-1 left-0 w-[106%] h-3 opacity-85"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M2 12 Q85 2 185 7 T296 5 L286 13 Q165 15 75 12 T4 16 Z" fill="#a61e22" />
                </svg>
                <h1 className="relative font-display text-lg sm:text-2xl font-bold leading-none tracking-wide text-[#f6d98e] drop-shadow whitespace-nowrap">
                  Wuxia Combat
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 rounded-sm border border-[#c69d55]/60 bg-[#0d1116]/90 px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[#f3e3bd] font-mono-num whitespace-nowrap">
              <span>Rank {rank}</span>
              <span aria-hidden="true" className="text-[#c69d55]">·</span>
              <span>Wins {wins}</span>
            </div>
          </header>

          {/* Row 1: Compact Mode & Arena Selectors */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Mode Selector */}
            <div className="rounded-sm border border-[#c69d55]/45 bg-[#171d24]/85 p-2">
              <label
                htmlFor="menu-mode-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#e6d3aa]"
              >
                <Swords className="h-3.5 w-3.5 text-[#e0b25d]" />
                <span>Mode</span>
              </label>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-sm border border-[#c69d55]/50 bg-[#0e1217]">
                  <ImageWithFallback
                    src={modeInfo.image}
                    alt={MODE_NAMES[mode]}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="relative flex-1 min-w-0">
                  <select
                    id="menu-mode-select"
                    value={mode}
                    onChange={(e) => onModeChange(Number(e.target.value) as GameModeId)}
                    className="w-full appearance-none rounded-sm border border-[#c69d55]/55 bg-[#11161c] py-1.5 pl-2.5 pr-7 font-display text-xs sm:text-[13px] font-bold text-[#faecc8] focus:border-[#f2a944] focus:outline-none cursor-pointer"
                  >
                    {MODE_NAMES.map((name, idx) => (
                      <option key={name} value={idx} className="bg-[#11161c] text-[#faecc8]">
                        {name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#e0b25d]" />
                </div>
              </div>
              <div className="mt-1 truncate text-[10px] text-[#cbb894]">
                {modeInfo.subtitle}
              </div>
            </div>

            {/* Arena Selector */}
            <div className="rounded-sm border border-[#c69d55]/45 bg-[#171d24]/85 p-2">
              <label
                htmlFor="menu-arena-select"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#e6d3aa]"
              >
                <Mountain className="h-3.5 w-3.5 text-[#e0b25d]" />
                <span>Arena</span>
              </label>
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-sm border border-[#c69d55]/50 bg-[#0e1217]">
                  <ImageWithFallback
                    src={currentArena.image}
                    alt={currentArena.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="relative flex-1 min-w-0">
                  <select
                    id="menu-arena-select"
                    value={settings.arenaChoice}
                    onChange={(e) => onUpdateSettings({ arenaChoice: Number(e.target.value) })}
                    className="w-full appearance-none rounded-sm border border-[#c69d55]/55 bg-[#11161c] py-1.5 pl-2.5 pr-7 font-display text-xs sm:text-[13px] font-bold text-[#faecc8] focus:border-[#f2a944] focus:outline-none cursor-pointer"
                  >
                    {ARENAS.map((a) => (
                      <option key={a.id} value={a.id} className="bg-[#11161c] text-[#faecc8]">
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#e0b25d]" />
                </div>
              </div>
              <div className="mt-1 truncate text-[10px] text-[#cbb894] font-mono-num">
                Stage {currentArena.id + 1} of {ARENAS.length}
              </div>
            </div>
          </section>

          {/* Practice Partner Selector (visible when Practice mode is selected) */}
          {mode === 1 && (
            <div className="flex items-center justify-between gap-2 rounded-sm border border-[#c69d55]/40 bg-[#171d24]/85 px-2.5 py-1.5">
              <span className="text-[11px] font-semibold text-[#e6d3aa] whitespace-nowrap">
                Practice Partner
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['Stationary', 'Defending', 'Fighting'] as PracticePartner[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPartnerChange(p)}
                    className={`rounded-sm border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      partner === p
                        ? 'border-[#ffcf6e]/70 bg-[#8f291c] text-[#fff4e1]'
                        : 'border-[#c69d55]/35 bg-[#11161c] text-[#cbb894] hover:bg-[#1e262f]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Row 2: Player Style vs Rival Style (Smaller Thumbnail + Name in Front + Selection) */}
          <section className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
            {/* Player Style Card */}
            <div className="rounded-sm border border-[#f2a944]/75 bg-[#171d24]/90 p-2 shadow-[0_0_16px_rgba(242,169,68,0.12)]">
              <label
                htmlFor="menu-player-style"
                className="mb-1 flex items-center justify-between gap-1 text-[11px] font-semibold text-[#f3cf80]"
              >
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-[#f2a944]" />
                  <span>Player Style</span>
                </span>
                <span className="text-[10px] font-normal text-[#cbb894] truncate">
                  {playerStyle.title}
                </span>
              </label>

              <div className="flex items-center gap-2">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-sm border border-[#f2a944] bg-[#ebe0c6]">
                  <ImageWithFallback
                    src={FIGHTER_PORTRAITS[playerStyle.id]}
                    alt={playerStyle.name}
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="relative flex-1 min-w-0">
                  <select
                    id="menu-player-style"
                    value={settings.styleChoice}
                    onChange={(e) => onUpdateSettings({ styleChoice: Number(e.target.value) })}
                    className="w-full appearance-none rounded-sm border border-[#f2a944]/60 bg-[#11161c] py-1.5 pl-2.5 pr-7 font-display text-xs sm:text-[13px] font-bold text-[#faecc8] focus:border-[#ffcf6e] focus:outline-none cursor-pointer"
                  >
                    {FIGHTER_STYLES.map((s) => (
                      <option key={s.id} value={s.id} className="bg-[#11161c] text-[#faecc8]">
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#f2a944]" />
                </div>
              </div>

              <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[#cbb894] font-mono-num whitespace-nowrap">
                <span>PWR {Math.round(playerStyle.power * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>SPD {Math.round(playerStyle.speed * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>SPL {Math.round(playerStyle.special * 100)}%</span>
              </div>
            </div>

            {/* Center VS Badge */}
            <div className="flex items-center justify-center">
              <div className="relative flex h-8 w-8 items-center justify-center">
                <svg viewBox="0 0 80 80" className="absolute inset-0 h-full w-full" aria-hidden="true">
                  <path
                    d="M40 4 L47 22 L67 12 L56 32 L76 40 L56 48 L67 68 L47 58 L40 76 L33 58 L13 68 L24 48 L4 40 L24 32 L13 12 L33 22 Z"
                    fill="#121417"
                    stroke="#d4963b"
                    strokeWidth="2"
                  />
                </svg>
                <span className="relative font-display text-xs font-bold italic text-[#f7c85c]">
                  VS
                </span>
              </div>
            </div>

            {/* Rival Style Card */}
            <div className="rounded-sm border border-[#c69d55]/50 bg-[#171d24]/90 p-2">
              <label
                htmlFor="menu-rival-style"
                className="mb-1 flex items-center justify-between gap-1 text-[11px] font-semibold text-[#e6d3aa]"
              >
                <span className="flex items-center gap-1.5">
                  <Crown className="h-3.5 w-3.5 text-[#e0b25d]" />
                  <span>{isSurvival ? 'Enemy Horde' : 'Rival Style'}</span>
                </span>
                {!isSurvival && (
                  <span className="text-[10px] font-normal text-[#cbb894] truncate">
                    {rivalStyle.title}
                  </span>
                )}
              </label>

              {isSurvival ? (
                <>
                  <div className="flex items-center gap-2">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-sm border border-[#c69d55]/60 bg-[#ebe0c6]">
                      <ImageWithFallback
                        src={survivalArt}
                        alt="Shadow Horde"
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="font-display text-xs sm:text-[13px] font-bold text-[#faecc8] truncate">
                        Shadow Horde
                      </div>
                      <div className="text-[10px] text-[#e0988b] truncate">
                        3 Levels · 5 Waves
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[10px] text-[#cbb894] font-mono-num whitespace-nowrap">
                    Endless Gauntlet Waves
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-sm border border-[#c69d55]/75 bg-[#ebe0c6]">
                      <ImageWithFallback
                        src={FIGHTER_PORTRAITS[rivalStyle.id]}
                        alt={rivalStyle.name}
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                    <div className="relative flex-1 min-w-0">
                      <select
                        id="menu-rival-style"
                        value={settings.enemyChoice}
                        onChange={(e) => onUpdateSettings({ enemyChoice: Number(e.target.value) })}
                        className="w-full appearance-none rounded-sm border border-[#c69d55]/55 bg-[#11161c] py-1.5 pl-2.5 pr-7 font-display text-xs sm:text-[13px] font-bold text-[#faecc8] focus:border-[#f2a944] focus:outline-none cursor-pointer"
                      >
                        {FIGHTER_STYLES.map((s) => (
                          <option key={s.id} value={s.id} className="bg-[#11161c] text-[#faecc8]">
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#e0b25d]" />
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-[#cbb894] font-mono-num whitespace-nowrap">
                    <span>PWR {Math.round(rivalStyle.power * 100)}%</span>
                    <span aria-hidden="true">·</span>
                    <span>SPD {Math.round(rivalStyle.speed * 100)}%</span>
                    <span aria-hidden="true">·</span>
                    <span>SPL {Math.round(rivalStyle.special * 100)}%</span>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Compact Parchment Style Summary */}
          <div className="rounded-sm border border-[#9d7c46] bg-gradient-to-b from-[#eadcc0] to-[#d6c096] px-3 py-2 text-[#23190f] shadow-inner">
            <p className="text-[11px] sm:text-xs leading-snug font-medium text-[#2b2013]">
              <span className="font-display font-bold text-[#1f160d]">{playerStyle.name}:</span>{' '}
              {playerStyle.description}
            </p>
          </div>

          {/* Centered Start Button flanked by Move List and Settings */}
          <footer className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={onOpenMoveList}
              className="wuxia-hex-btn flex h-9 sm:h-10 items-center justify-center gap-1.5 border border-[#c69d55]/65 bg-gradient-to-b from-[#232b34] to-[#12171d] px-3 text-xs font-semibold text-[#f3e3bd] shadow hover:from-[#2d3844] hover:to-[#181f27] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <List className="h-3.5 w-3.5 text-[#e0b25d]" />
              <span>Move List</span>
            </button>

            <button
              type="button"
              onClick={onStartMatch}
              className="wuxia-blade-btn flex h-10 sm:h-11 items-center justify-center bg-gradient-to-r from-[#8b1815] via-[#cc2b1e] to-[#e5641b] px-7 sm:px-9 font-display text-sm sm:text-base font-bold tracking-wider text-[#fff6dc] shadow-[0_0_22px_rgba(229,100,27,0.5)] ring-1 ring-[#ffcf6e]/80 hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Match
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="wuxia-hex-btn flex h-9 sm:h-10 items-center justify-center gap-1.5 border border-[#c69d55]/65 bg-gradient-to-b from-[#232b34] to-[#12171d] px-3 text-xs font-semibold text-[#f3e3bd] shadow hover:from-[#2d3844] hover:to-[#181f27] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-[#e0b25d]" />
              <span>Settings</span>
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}
