import React, { useState } from 'react';
import { X } from 'lucide-react';
import { FIGHTER_STYLES } from '../game/constants';
import { fighterIdFromStyle, getMovesForFighter } from '../game/fighterMoves';
import { V1Move } from '../game/types';

interface MoveListModalProps {
  initialStyle: number;
  onClose: () => void;
}

function MoveSection({ title, moves }: { title: string; moves: V1Move[] }) {
  if (moves.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#cbb994]">{title}</h3>
      <div className="grid grid-cols-1 gap-2">
        {moves.map((m) => (
          <div
            key={m.id}
            className={`rounded-sm border px-3.5 py-2.5 ${
              m.category === 'ultimate'
                ? 'border-[#ffcf6e]/45 bg-[#241c1a]'
                : m.category === 'special'
                ? 'border-[#75d5ff]/30 bg-[#182127]'
                : 'border-[#b69254]/20 bg-[#1a1f22]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px] font-bold text-[#bfa87d]">
                  {m.id}
                </span>
                <span
                  className={`font-semibold ${
                    m.category === 'ultimate'
                      ? 'text-[#ffcf6e]'
                      : m.category === 'special'
                      ? 'text-[#89dcff]'
                      : 'text-[#f3cf80]'
                  }`}
                >
                  {m.name}
                </span>
              </div>
              <span className="font-mono-num text-[#cbb994]">{m.sequenceLabel}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#dfd3b8]">{m.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MoveListModal({ initialStyle, onClose }: MoveListModalProps) {
  const [selectedStyle, setSelectedStyle] = useState(
    FIGHTER_STYLES[initialStyle] ? initialStyle : 0
  );

  const fighter = FIGHTER_STYLES[selectedStyle] ?? FIGHTER_STYLES[0];
  const fighterId = fighterIdFromStyle(fighter.id);
  const allMoves = getMovesForFighter(fighterId);

  const ultimate = allMoves.filter((m) => m.category === 'ultimate');
  const specials = allMoves.filter((m) => m.category === 'special');
  const basics = allMoves.filter((m) => m.category === 'basic');
  const combos = allMoves.filter((m) => m.category === 'combo');
  const sweeps = allMoves.filter((m) => m.category === 'sweep');
  const dash = allMoves.filter((m) => m.category === 'dash');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-[640px] rounded-sm border border-[#c69d55]/85 bg-gradient-to-b from-[#171d23]/97 via-[#12171c]/97 to-[#0d1115]/97 text-[#f2e4c2] shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between border-b border-[#c69d55]/30 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f6d98e]">
              Combat Scrolls · Move List
            </h2>
            <p className="text-xs text-[#bba983]">
              Signature arts, directional specials, route chains, and Back-to-Block defense
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Move List"
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#b69254]/40 text-[#cbb994] transition-colors hover:bg-[#232a2d] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[76vh] space-y-4 overflow-y-auto px-6 py-5 text-sm">
          {/* Style Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FIGHTER_STYLES.map((s) => {
              const active = s.id === selectedStyle;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedStyle(s.id)}
                  className={`rounded-sm border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#ffcf6e] bg-gradient-to-r from-[#8b1815] to-[#cc2b1e] text-[#fff6dc] shadow'
                      : 'border-[#c69d55]/35 bg-[#1b222a] text-[#cbb994] hover:bg-[#252e38]'
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </div>

          {/* Fighter Bio & Stats */}
          <div className="rounded-sm border border-[#b69254]/25 bg-[#1b2124] px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="font-display text-base font-bold text-[#f3cf80]">
                  {fighter.name}
                </span>
                <span className="ml-2 text-xs text-[#cbb994]">{fighter.title}</span>
              </div>
              <div className="font-mono-num flex items-center gap-2 text-xs text-[#d8c7a3]">
                <span>Power {Math.round(fighter.power * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>Speed {Math.round(fighter.speed * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>Special {Math.round(fighter.special * 100)}%</span>
              </div>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#ded0b0]">
              {fighter.description}
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-sm border border-[#8ec5b4]/35 bg-[#17211f] px-3 py-2">
                <div className="font-semibold text-[#9cd3c0]">Defense · Back to Block</div>
                <div className="text-[#cde4dc]">
                  Hold Back against incoming attacks to guard; Crouch (Down) ducks high strikes.
                </div>
              </div>
              <div className="rounded-sm border border-[#ffcf6e]/35 bg-[#221c15] px-3 py-2">
                <div className="font-semibold text-[#ffcf6e]">4-Button Controls</div>
                <div className="text-[#e3d2b0]">
                  Punch (J/Z), Kick (K/X), Dash (Shift/L), Special (H/Q — Neutral for Ultimate)
                </div>
              </div>
            </div>

            <MoveSection title="Ultimate · Neutral Special (100% Meter)" moves={ultimate} />
            <MoveSection title="Directional Specials (25% Meter · 2s Cooldown)" moves={specials} />
            <MoveSection title="Basic Strikes & Directional Normals" moves={basics} />
            <MoveSection title="Confirmed Combos & Chains" moves={combos} />
            <MoveSection title="Sweeps & Follow-ups" moves={sweeps} />
            <MoveSection title="Dash & Evasion Arts" moves={dash} />
          </div>
        </div>

        <div className="border-t border-[#c69d55]/30 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="wuxia-blade-btn w-full bg-gradient-to-r from-[#8b1815] via-[#cc2b1e] to-[#e5641b] px-4 py-2.5 text-sm font-semibold text-[#fff6dc] ring-1 ring-[#ffcf6e]/75 transition-all hover:brightness-110 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
