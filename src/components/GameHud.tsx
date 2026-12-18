import { useEffect, useState } from 'react';
import { Pause, Settings, Check, BookOpen } from 'lucide-react';
import { ARENAS, MODE_NAMES } from '../game/constants';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  arenaChoice: number;
  onPause: () => void;
  onOpenMoveList: () => void;
  onOpenSettings: () => void;
  onFinishControlEdit: () => void;
}

export function GameHud({
  hud,
  arenaChoice,
  onPause,
  onOpenMoveList,
  onOpenSettings,
  onFinishControlEdit,
}: GameHudProps) {
  const playerHpPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const rivalHpPct = Math.max(0, Math.min(100, (hud.rivalHp / hud.rivalMaxHp) * 100));
  const arenaName = ARENAS[arenaChoice]?.name ?? 'Cloud Temple';

  const [playerTrailPct, setPlayerTrailPct] = useState(playerHpPct);
  const [rivalTrailPct, setRivalTrailPct] = useState(rivalHpPct);

  useEffect(() => {
    if (playerHpPct === playerTrailPct) return;
    if (playerHpPct > playerTrailPct) {
      setPlayerTrailPct(playerHpPct);
      return;
    }
    const timer = window.setTimeout(() => setPlayerTrailPct(playerHpPct), 240);
    return () => window.clearTimeout(timer);
  }, [playerHpPct, playerTrailPct]);

  useEffect(() => {
    if (rivalHpPct === rivalTrailPct) return;
    if (rivalHpPct > rivalTrailPct) {
      setRivalTrailPct(rivalHpPct);
      return;
    }
    const timer = window.setTimeout(() => setRivalTrailPct(rivalHpPct), 240);
    return () => window.clearTimeout(timer);
  }, [rivalHpPct, rivalTrailPct]);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 md:p-6">
      {/* Top Combat Bar */}
      <div className="mx-auto flex w-full max-w-[1220px] items-start justify-between gap-4">
        {/* Player Gauge */}
        <div className="flex-1 max-w-[440px]">
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs md:text-sm">
            <span className="font-semibold tracking-wide text-[#f5ecd7] truncate">
              {hud.playerName}
            </span>
            <span className="font-mono-num text-[#d8c7a3]">
              {Math.ceil(hud.playerHp)} / {hud.playerMaxHp}
            </span>
          </div>
          <div className="relative h-4 w-full overflow-hidden rounded-sm border border-[#b69254]/70 bg-[#171310]/90">
            <div
              className="absolute inset-y-0 left-0 bg-[#f7e7ba]/85 transition-all duration-500 ease-out"
              style={{ width: `${playerTrailPct}%` }}
            />
            <div
              className="relative h-full bg-gradient-to-b from-[#34c785] to-[#178a57] transition-all duration-100"
              style={{ width: `${playerHpPct}%` }}
            />
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#1f1a15]/85">
            <div
              className="h-full bg-[#d4b064] transition-all duration-75"
              style={{ width: `${Math.max(0, Math.min(100, hud.playerEnergy))}%` }}
            />
          </div>
          <div className="mt-1.5 inline-flex flex-col items-start gap-0.5 rounded-sm border border-[#0b0b0d]/25 bg-[#f4efe4]/88 px-2.5 py-1 text-xs text-black shadow-sm">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-num font-semibold">Points: {hud.playerPoints}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-semibold">
                {hud.playerMeter >= 99.9
                  ? 'Ultimate Ready (Special)'
                  : `Ultimate: ${Math.floor(hud.playerMeter)}%`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-semibold">
                {hud.canSuper2
                  ? 'Dragon Supers Ready'
                  : hud.canSuper1
                  ? 'Thunder Super Ready'
                  : `Super at ${hud.nextMilestone}`}
              </span>
            </div>
            {hud.mpMoveLabel && (
              <div className="text-[11px] font-bold tracking-wide text-black">
                Move: {hud.mpMoveLabel}
              </div>
            )}
          </div>
        </div>

        {/* Center Clock & Utility Controls */}
        <div className="flex flex-col items-center shrink-0">
          <div className="flex h-14 min-w-[92px] items-center justify-center rounded-sm border border-[#b69254]/80 bg-[#171410]/90 px-4">
            <span
              className={`font-mono-num text-2xl md:text-3xl font-bold ${
                hud.timerUrgent ? 'text-[#f2967f]' : 'text-[#f5ecd7]'
              }`}
            >
              {hud.timerText}
            </span>
          </div>
          <div className="mt-1.5 rounded-sm border border-[#b69254]/50 bg-[#12161a]/88 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#f2e2be] shadow-sm whitespace-nowrap">
            {arenaName} · {MODE_NAMES[hud.mode]}
            {hud.mode >= 4
              ? ` · Level ${hud.stage}/3 · Wave ${hud.wave}/5`
              : hud.mode === 3
              ? ` · Stage ${hud.stage}`
              : ''}
          </div>
          <div className="pointer-events-auto mt-2 flex items-center gap-2">
            {hud.editingControls ? (
              <button
                type="button"
                onClick={onFinishControlEdit}
                className="flex items-center gap-1.5 rounded-sm border border-[#b69254] bg-[#2a3b34] px-3 py-1.5 text-xs font-semibold text-[#f5ecd7] hover:bg-[#354c43] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Save Layout
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onPause}
                  aria-label="Pause"
                  className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#b69254]/70 bg-[#1c2022]/90 text-[#eedcb6] hover:bg-[#2a3033] transition-colors cursor-pointer"
                >
                  <Pause className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenMoveList}
                  aria-label="Move List"
                  className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#b69254]/70 bg-[#1c2022]/90 text-[#eedcb6] hover:bg-[#2a3033] transition-colors cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Settings"
                  className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#b69254]/70 bg-[#1c2022]/90 text-[#eedcb6] hover:bg-[#2a3033] transition-colors cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Rival Gauge */}
        <div className="flex-1 max-w-[440px] text-right">
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs md:text-sm">
            <span className="font-mono-num text-[#d8c7a3]">
              {Math.ceil(hud.rivalHp)} / {Math.ceil(hud.rivalMaxHp)}
            </span>
            <span className="font-semibold tracking-wide text-[#f5ecd7] truncate">
              {hud.rivalName}
            </span>
          </div>
          <div className="relative h-4 w-full overflow-hidden rounded-sm border border-[#b69254]/70 bg-[#171310]/90">
            <div
              className="absolute inset-y-0 right-0 bg-[#f7e7ba]/85 transition-all duration-500 ease-out"
              style={{ width: `${rivalTrailPct}%` }}
            />
            <div
              className="relative ml-auto h-full bg-gradient-to-b from-[#df4242] to-[#9c1d1f] transition-all duration-100"
              style={{ width: `${rivalHpPct}%` }}
            />
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#1f1a15]/85">
            <div
              className="ml-auto h-full bg-[#d4b064] transition-all duration-75"
              style={{ width: `${Math.max(0, Math.min(100, hud.rivalEnergy))}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-col items-end gap-1">
            {hud.combo > 1 && (
              <div className="inline-block rounded-sm border border-[#b69254]/55 bg-[#12161a]/88 px-2.5 py-0.5 font-display text-sm font-bold tracking-wider text-[#f5d284] font-mono-num shadow-sm">
                {hud.combo} Hit Combo · Best {hud.bestCombo}
              </div>
            )}
            {hud.mode === 1 && hud.combo <= 1 && (
              <div className="inline-block rounded-sm border border-[#b69254]/50 bg-[#12161a]/88 px-2.5 py-0.5 text-xs font-medium text-[#f2e2be] font-mono-num shadow-sm">
                Practice Goal: {hud.challengeGoal} Hits
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Match Notification */}
      <div className="mx-auto flex flex-col items-center gap-2">
        {hud.announcement && (
          <div className="rounded-sm border border-[#b69254]/50 bg-[#141719]/88 px-4 py-1.5 text-xs md:text-sm font-medium tracking-wide text-[#f5e7c4]">
            {hud.announcement}
          </div>
        )}
      </div>
    </div>
  );
}
