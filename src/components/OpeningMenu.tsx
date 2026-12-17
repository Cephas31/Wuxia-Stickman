import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  List,
  Settings,
  Check,
  Crown,
  Swords,
  Mountain,
  Users,
  Zap,
  Wind,
  Star,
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
        className={`flex items-center justify-center bg-gradient-to-br from-[#23292e] to-[#121619] text-xs font-medium text-[#cbb894] ${className ?? ''}`}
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
  const totalModes = MODE_NAMES.length;
  const totalArenas = ARENAS.length;
  const totalStyles = FIGHTER_STYLES.length;

  const currentArena = ARENAS[settings.arenaChoice] ?? ARENAS[0];
  const playerStyle = FIGHTER_STYLES[settings.styleChoice] ?? FIGHTER_STYLES[0];
  const rivalStyle = FIGHTER_STYLES[settings.enemyChoice] ?? FIGHTER_STYLES[2];
  const isSurvival = mode === 4 || mode === 5;
  const modeInfo = MODE_META[mode] ?? MODE_META[0];

  const cycleMode = (delta: number) => {
    const next = ((mode + delta) % totalModes + totalModes) % totalModes;
    onModeChange(next as GameModeId);
  };

  const cycleArena = (delta: number) => {
    const next = ((settings.arenaChoice + delta) % totalArenas + totalArenas) % totalArenas;
    onUpdateSettings({ arenaChoice: next });
  };

  const cyclePlayerStyle = (delta: number) => {
    const next = ((settings.styleChoice + delta) % totalStyles + totalStyles) % totalStyles;
    onUpdateSettings({ styleChoice: next });
  };

  const cycleRivalStyle = (delta: number) => {
    const next = ((settings.enemyChoice + delta) % totalStyles + totalStyles) % totalStyles;
    onUpdateSettings({ enemyChoice: next });
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between overflow-y-auto md:overflow-hidden px-4 py-3 md:px-7 md:py-4">
      {/* Full-bleed Wuxia Arena Backdrop + Atmospheric Contrast Scrim */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <ImageWithFallback
          src={currentArena.image}
          alt={currentArena.name}
          className="h-full w-full object-cover scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b0f14]/75 via-[#10151b]/45 to-[#090c10]/85" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(14,18,24,0.18),rgba(8,11,15,0.72))]" />
      </div>

      {/* Main Content Container */}
      <div className="mx-auto flex h-full w-full max-w-[1140px] flex-col justify-between gap-2.5 md:gap-3">
        {/* Header: Golden Moon Emblem + Calligraphic Title | Rank Plaque */}
        <header className="flex items-center justify-between gap-4 pt-0.5">
          <div className="relative flex items-center gap-3">
            {/* Golden Moon + Martial Silhouette Crest */}
            <div className="relative flex h-12 w-12 md:h-14 md:w-14 shrink-0 items-center justify-center">
              <svg viewBox="0 0 80 80" className="h-full w-full drop-shadow-[0_0_12px_rgba(244,193,92,0.55)]" aria-hidden="true">
                <defs>
                  <radialGradient id="wuxiaMoon" cx="45%" cy="40%" r="55%">
                    <stop offset="0%" stopColor="#fff7cf" />
                    <stop offset="55%" stopColor="#f2c464" />
                    <stop offset="100%" stopColor="#b87822" />
                  </radialGradient>
                </defs>
                <circle cx="40" cy="40" r="34" fill="url(#wuxiaMoon)" stroke="#fde7a9" strokeWidth="1.5" />
                {/* Straw-hat Wuxia warrior silhouette */}
                <path
                  d="M20 33 L40 24 L60 33 L48 34 L45 45 L58 58 L53 60 L42 50 L36 63 L31 61 L36 47 L28 38 L22 44 L19 41 L27 34 Z"
                  fill="#0b0c0e"
                />
                <path d="M12 46 L68 29" stroke="#0b0c0e" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </div>

            <div className="relative">
              {/* Crimson ink brush slash underneath title */}
              <svg
                viewBox="0 0 360 22"
                className="pointer-events-none absolute -bottom-1.5 left-0 w-[108%] h-4 opacity-90"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M2 15 Q90 3 210 9 T356 6 L344 16 Q200 18 90 15 T4 20 Z"
                  fill="#a61e22"
                />
              </svg>
              <h1 className="relative font-display text-2xl sm:text-3xl md:text-[38px] font-bold leading-none tracking-wide text-[#f6d98e] drop-shadow-[0_3px_6px_rgba(0,0,0,0.9)] whitespace-nowrap">
                Wuxia Combat
              </h1>
            </div>
          </div>

          {/* Right Rank & Wins Plaque */}
          <div className="flex items-center gap-2.5 rounded-sm border border-[#c69d55]/75 bg-[#12171d]/90 px-3.5 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.55)]">
            <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" aria-hidden="true">
              <circle cx="16" cy="16" r="14" fill="#5e1619" stroke="#e2b45e" strokeWidth="1.5" />
              <path
                d="M9 22 L22 9 M19 8 L23 8 L23 12 M23 22 L10 9 M13 8 L9 8 L9 12"
                stroke="#f6d88b"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <div className="flex items-center gap-2 text-xs md:text-sm font-semibold text-[#f3e3bd] font-mono-num whitespace-nowrap">
              <span>Rank {rank}</span>
              <span aria-hidden="true" className="text-[#c69d55]">·</span>
              <span>Wins {wins}</span>
            </div>
          </div>
        </header>

        {/* Row 1: Mode & Arena Selector Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
          {/* Mode Card */}
          <div className="relative rounded-sm border border-[#c69d55]/75 bg-[#11161c]/88 p-2 md:p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
            <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs md:text-sm font-semibold tracking-wide text-[#f2dfb3]">
                <Swords className="h-4 w-4 text-[#e0b25d]" />
                <span>Mode</span>
              </div>
              <div className="flex items-center gap-1">
                {MODE_NAMES.map((name, idx) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onModeChange(idx as GameModeId)}
                    title={name}
                    className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                      mode === idx
                        ? 'w-5 bg-[#f0b958]'
                        : 'w-2 bg-[#c69d55]/35 hover:bg-[#c69d55]/70'
                    }`}
                    aria-label={`Select ${name}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cycleMode(-1)}
                aria-label="Previous Mode"
                className="flex h-16 md:h-20 w-8 shrink-0 items-center justify-center rounded-sm border border-[#c69d55]/55 bg-[#1b222a]/90 text-[#eedcb4] hover:border-[#f0bf68] hover:bg-[#27313c] transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <div className="relative h-16 md:h-20 flex-1 overflow-hidden rounded-sm border border-[#c69d55]/45 bg-[#171c22]">
                <ImageWithFallback
                  src={modeInfo.image}
                  alt={MODE_NAMES[mode]}
                  className="h-full w-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070a0d]/95 via-[#090d12]/65 to-[#090d12]/15" />
                <div className="absolute inset-x-0 bottom-1.5 flex flex-col items-center px-2 text-center">
                  <span className="font-display text-sm md:text-base font-bold tracking-wide text-[#faecc8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                    {MODE_NAMES[mode]}
                  </span>
                  <span className="text-[11px] text-[#e3d2ab] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] truncate max-w-full">
                    {modeInfo.subtitle}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => cycleMode(1)}
                aria-label="Next Mode"
                className="flex h-16 md:h-20 w-8 shrink-0 items-center justify-center rounded-sm border border-[#c69d55]/55 bg-[#1b222a]/90 text-[#eedcb4] hover:border-[#f0bf68] hover:bg-[#27313c] transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Arena Card */}
          <div className="relative rounded-sm border border-[#c69d55]/75 bg-[#11161c]/88 p-2 md:p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
            <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs md:text-sm font-semibold tracking-wide text-[#f2dfb3]">
                <Mountain className="h-4 w-4 text-[#e0b25d]" />
                <span>Arena</span>
              </div>
              <div className="flex items-center gap-1">
                {ARENAS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onUpdateSettings({ arenaChoice: a.id })}
                    title={a.name}
                    className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                      settings.arenaChoice === a.id
                        ? 'w-5 bg-[#f0b958]'
                        : 'w-2 bg-[#c69d55]/35 hover:bg-[#c69d55]/70'
                    }`}
                    aria-label={`Select ${a.name}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => cycleArena(-1)}
                aria-label="Previous Arena"
                className="flex h-16 md:h-20 w-8 shrink-0 items-center justify-center rounded-sm border border-[#c69d55]/55 bg-[#1b222a]/90 text-[#eedcb4] hover:border-[#f0bf68] hover:bg-[#27313c] transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <div className="relative h-16 md:h-20 flex-1 overflow-hidden rounded-sm border border-[#c69d55]/45 bg-[#171c22]">
                <ImageWithFallback
                  src={currentArena.image}
                  alt={currentArena.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070a0d]/95 via-[#090d12]/65 to-[#090d12]/15" />
                <div className="absolute inset-x-0 bottom-1.5 flex flex-col items-center px-2 text-center">
                  <span className="font-display text-sm md:text-base font-bold tracking-wide text-[#faecc8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                    {currentArena.name}
                  </span>
                  <span className="text-[11px] text-[#e3d2ab] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                    Stage {currentArena.id + 1} of {totalArenas}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => cycleArena(1)}
                aria-label="Next Arena"
                className="flex h-16 md:h-20 w-8 shrink-0 items-center justify-center rounded-sm border border-[#c69d55]/55 bg-[#1b222a]/90 text-[#eedcb4] hover:border-[#f0bf68] hover:bg-[#27313c] transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </section>

        {/* Row 2: Player Style vs Rival Style Showcase + Parchment Fighter Scroll */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-4 items-stretch">
          {/* Fighter Matchup Duo Frame (8 cols on lg) */}
          <div className="lg:col-span-8 flex flex-col justify-between rounded-sm border border-[#c69d55]/75 bg-[#11161c]/88 p-2.5 md:p-3 shadow-[0_12px_32px_rgba(0,0,0,0.6)]">
            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 md:gap-3 flex-1">
              {/* Player Style Column */}
              <div className="flex flex-col">
                <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-1.5 text-xs md:text-sm font-semibold text-[#f2dfb3]">
                    <Users className="h-4 w-4 text-[#e0b25d]" />
                    <span>Player Style</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {FIGHTER_STYLES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateSettings({ styleChoice: s.id })}
                        title={s.name}
                        className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                          settings.styleChoice === s.id
                            ? 'w-4 bg-[#f3a63b]'
                            : 'w-2 bg-[#c69d55]/35 hover:bg-[#c69d55]/70'
                        }`}
                        aria-label={`Select ${s.name} for player`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => cyclePlayerStyle(-1)}
                    aria-label="Previous Player Style"
                    className="flex h-full min-h-[120px] w-7 shrink-0 items-center justify-center rounded-sm border border-[#c69d55]/50 bg-[#1a2128]/90 text-[#eedcb4] hover:border-[#f0bf68] hover:bg-[#27313c] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="relative h-36 sm:h-40 md:h-44 flex-1 overflow-hidden rounded-sm border-2 border-[#f2a944] bg-[#ebe0c6] shadow-[0_0_20px_rgba(242,169,68,0.35)]">
                    <ImageWithFallback
                      src={FIGHTER_PORTRAITS[playerStyle.id]}
                      alt={playerStyle.name}
                      className="h-full w-full object-cover object-center"
                    />
                    <span
                      className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-sm border border-[#ffe4a0] bg-[#d67d1e] text-white shadow"
                      aria-hidden="true"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090b0e] via-[#090b0e]/85 to-transparent px-2.5 pt-5 pb-1.5 text-center">
                      <div className="font-display text-sm md:text-base font-bold tracking-wide text-[#faecc8] whitespace-nowrap truncate">
                        {playerStyle.name}
                      </div>
                      <div className="text-[10px] tracking-wide text-[#d4be91] truncate">
                        {playerStyle.title}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Center VS Medallion */}
              <div className="flex flex-col items-center justify-center px-0.5 md:px-1 pt-5">
                <div className="relative flex h-12 w-12 md:h-14 md:w-14 items-center justify-center">
                  <svg viewBox="0 0 80 80" className="absolute inset-0 h-full w-full" aria-hidden="true">
                    <path
                      d="M40 4 L47 22 L67 12 L56 32 L76 40 L56 48 L67 68 L47 58 L40 76 L33 58 L13 68 L24 48 L4 40 L24 32 L13 12 L33 22 Z"
                      fill="#121417"
                      stroke="#d4963b"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span className="relative font-display text-lg md:text-xl font-bold italic tracking-tight text-[#f7c85c] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                    VS
                  </span>
                </div>
              </div>

              {/* Rival Style Column */}
              <div className="flex flex-col">
                <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-1.5 text-xs md:text-sm font-semibold text-[#f2dfb3]">
                    <Crown className="h-4 w-4 text-[#e0b25d]" />
                    <span>{isSurvival ? 'Enemy Horde' : 'Rival Style'}</span>
                  </div>
                  {!isSurvival && (
                    <div className="flex items-center gap-1">
                      {FIGHTER_STYLES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onUpdateSettings({ enemyChoice: s.id })}
                          title={s.name}
                          className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                            settings.enemyChoice === s.id
                              ? 'w-4 bg-[#f3a63b]'
                              : 'w-2 bg-[#c69d55]/35 hover:bg-[#c69d55]/70'
                          }`}
                          aria-label={`Select ${s.name} as rival`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 items-center gap-1.5">
                  <div className="relative h-36 sm:h-40 md:h-44 flex-1 overflow-hidden rounded-sm border border-[#c69d55]/70 bg-[#ebe0c6]">
                    {isSurvival ? (
                      <>
                        <ImageWithFallback
                          src={survivalArt}
                          alt="Shadow Horde"
                          className="h-full w-full object-cover object-center"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090b0e] via-[#090b0e]/85 to-transparent px-2.5 pt-5 pb-1.5 text-center">
                          <div className="font-display text-sm md:text-base font-bold tracking-wide text-[#faecc8]">
                            Shadow Horde
                          </div>
                          <div className="text-[10px] tracking-wide text-[#e0988b]">
                            3 Levels · 5 Waves
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <ImageWithFallback
                          src={FIGHTER_PORTRAITS[rivalStyle.id]}
                          alt={rivalStyle.name}
                          className="h-full w-full object-cover object-center"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090b0e] via-[#090b0e]/85 to-transparent px-2.5 pt-5 pb-1.5 text-center">
                          <div className="font-display text-sm md:text-base font-bold tracking-wide text-[#faecc8] whitespace-nowrap truncate">
                            {rivalStyle.name}
                          </div>
                          <div className="text-[10px] tracking-wide text-[#d4be91] truncate">
                            {rivalStyle.title}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {!isSurvival && (
                    <button
                      type="button"
                      onClick={() => cycleRivalStyle(1)}
                      aria-label="Next Rival Style"
                      className="flex h-full min-h-[120px] w-7 shrink-0 items-center justify-center rounded-sm border border-[#c69d55]/50 bg-[#1a2128]/90 text-[#eedcb4] hover:border-[#f0bf68] hover:bg-[#27313c] transition-colors cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Parchment Scroll Card: Fighter Lore & Stats (4 cols on lg) */}
          <div className="lg:col-span-4 flex flex-col justify-between rounded-sm border border-[#9d7c46] bg-gradient-to-b from-[#eadcc0] via-[#decba5] to-[#cbb286] p-3.5 md:p-4 text-[#23190f] shadow-[0_12px_30px_rgba(0,0,0,0.55)]">
            <div>
              <div className="mb-2 flex items-center justify-between border-b border-[#7c5d30]/30 pb-1.5">
                <span className="font-display text-sm md:text-base font-bold tracking-wide text-[#1f160d]">
                  {playerStyle.name}
                </span>
                <span className="text-[11px] font-semibold text-[#5b4322]">
                  {playerStyle.title}
                </span>
              </div>

              <p className="text-xs md:text-[13px] leading-relaxed font-medium text-[#2b2013]">
                {playerStyle.description}
              </p>

              {/* Practice Partner Behavior toggle when Practice Mode is selected */}
              {mode === 1 && (
                <div className="mt-2.5 border-t border-[#7c5d30]/25 pt-2">
                  <div className="mb-1 text-[11px] font-bold text-[#4a3519]">
                    Practice Partner
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['Stationary', 'Defending', 'Fighting'] as PracticePartner[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => onPartnerChange(p)}
                        className={`rounded-sm border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          partner === p
                            ? 'border-[#7c3018] bg-[#8f291c] text-[#fff4e1]'
                            : 'border-[#7c5d30]/40 bg-[#d5bf95]/65 text-[#312415] hover:bg-[#cbb282]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#7c5d30]/35 pt-2.5 text-[#1c140b]">
              <div className="flex items-center gap-1.5">
                <Zap className="h-4 w-4 shrink-0 text-[#a56614]" />
                <div>
                  <div className="text-[10px] font-semibold text-[#5a4324]">Power</div>
                  <div className="font-mono-num text-xs md:text-sm font-bold">
                    {Math.round(playerStyle.power * 100)}%
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Wind className="h-4 w-4 shrink-0 text-[#a56614]" />
                <div>
                  <div className="text-[10px] font-semibold text-[#5a4324]">Speed</div>
                  <div className="font-mono-num text-xs md:text-sm font-bold">
                    {Math.round(playerStyle.speed * 100)}%
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Star className="h-4 w-4 shrink-0 text-[#a56614]" />
                <div>
                  <div className="text-[10px] font-semibold text-[#5a4324]">Special</div>
                  <div className="font-mono-num text-xs md:text-sm font-bold">
                    {Math.round(playerStyle.special * 100)}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Row 3: Flanking Secondary Buttons & Center Ember-Crimson Start Match Blade */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <button
            type="button"
            onClick={onOpenMoveList}
            className="wuxia-hex-btn flex h-11 min-w-[140px] items-center justify-center gap-2 border border-[#c69d55]/75 bg-gradient-to-b from-[#232b34] to-[#12171d] px-6 text-xs md:text-sm font-semibold text-[#f3e3bd] shadow-[0_6px_16px_rgba(0,0,0,0.55)] hover:from-[#2d3844] hover:to-[#181f27] transition-all whitespace-nowrap cursor-pointer"
          >
            <List className="h-4 w-4 text-[#e0b25d]" />
            <span>Move List</span>
          </button>

          <button
            type="button"
            onClick={onStartMatch}
            className="wuxia-blade-btn relative flex h-12 md:h-14 min-w-[230px] sm:min-w-[280px] items-center justify-center bg-gradient-to-r from-[#8b1815] via-[#cc2b1e] to-[#e5641b] px-10 font-display text-lg md:text-xl font-bold tracking-wider text-[#fff6dc] shadow-[0_0_26px_rgba(229,100,27,0.55)] ring-1 ring-[#ffcf6e]/80 hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
          >
            Start Match
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="wuxia-hex-btn flex h-11 min-w-[140px] items-center justify-center gap-2 border border-[#c69d55]/75 bg-gradient-to-b from-[#232b34] to-[#12171d] px-6 text-xs md:text-sm font-semibold text-[#f3e3bd] shadow-[0_6px_16px_rgba(0,0,0,0.55)] hover:from-[#2d3844] hover:to-[#181f27] transition-all whitespace-nowrap cursor-pointer"
          >
            <Settings className="h-4 w-4 text-[#e0b25d]" />
            <span>Settings</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
