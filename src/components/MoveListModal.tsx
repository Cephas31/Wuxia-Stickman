import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  FIGHTER_STYLES,
  MOVES,
  STYLE_BASIC_COMBOS,
  STYLE_SPECIAL_SEQUENCES,
} from '../game/constants';

interface MoveListModalProps {
  initialStyle: number;
  onClose: () => void;
}

function formatMoveChain(ids: number[]): string {
  // Collapse consecutive repeated rapid moves (e.g. multiple Rapid Punch L/R) cleanly
  const parts: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if ((id === 34 || id === 35) && parts[parts.length - 1] === 'Rapid Chest Flurry') {
      continue;
    }
    if (id === 34 || id === 35) {
      parts.push('Rapid Chest Flurry');
    } else {
      parts.push(MOVES[id]?.name ?? `Strike #${id}`);
    }
  }
  return parts.join(' → ');
}

export function MoveListModal({ initialStyle, onClose }: MoveListModalProps) {
  const [selectedStyle, setSelectedStyle] = useState(
    FIGHTER_STYLES[initialStyle] ? initialStyle : 0
  );

  const fighter = FIGHTER_STYLES[selectedStyle] ?? FIGHTER_STYLES[0];
  const basics = STYLE_BASIC_COMBOS[selectedStyle] ?? STYLE_BASIC_COMBOS[0];
  const specials = STYLE_SPECIAL_SEQUENCES[selectedStyle] ?? STYLE_SPECIAL_SEQUENCES[0];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/72 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-[600px] rounded-sm border border-[#c69d55]/85 bg-gradient-to-b from-[#171d23]/97 via-[#12171c]/97 to-[#0d1115]/97 text-[#f2e4c2] shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between border-b border-[#c69d55]/30 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f6d98e]">
              Combat Scrolls · Move List
            </h2>
            <p className="text-xs text-[#bba983]">
              Signature chains, specials, and universal martial arts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Move List"
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#b69254]/40 text-[#cbb994] hover:bg-[#232a2d] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[76vh] space-y-4 overflow-y-auto px-6 py-5 text-sm">
          {/* Style Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
              <div className="flex items-center gap-2 text-xs text-[#d8c7a3] font-mono-num">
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

          {/* Signature Chains & Specials */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#cbb994]">
              Signature Techniques
            </h3>

            <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#f3cf80]">Punch Combo</span>
                <span className="font-mono-num text-[#cbb994]">Tap J / Z / PUNCH</span>
              </div>
              <p className="mt-1 text-xs text-[#e8dcc2]">{formatMoveChain(basics.punch)}</p>
            </div>

            <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#f3cf80]">Kick Combo</span>
                <span className="font-mono-num text-[#cbb994]">Tap K / X / KICK</span>
              </div>
              <p className="mt-1 text-xs text-[#e8dcc2]">{formatMoveChain(basics.kick)}</p>
            </div>

            <div className="rounded-sm border border-[#b69254]/30 bg-[#202422] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#dbc68d]">
                  Special · {fighter.specialNames[0]}
                </span>
                <span className="font-mono-num text-[#dbc68d]">H / Q · 100% Meter</span>
              </div>
              <p className="mt-1 text-xs text-[#e8dcc2]">{formatMoveChain(specials[0])}</p>
            </div>

            <div className="rounded-sm border border-[#75d5ff]/30 bg-[#182127] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#75d5ff]">
                  Thunder Super · {fighter.specialNames[1]}
                </span>
                <span className="font-mono-num text-[#75d5ff]">1 / SUPER1 · 600 Pts</span>
              </div>
              <p className="mt-1 text-xs text-[#e8dcc2]">{formatMoveChain(specials[1])}</p>
            </div>

            <div className="rounded-sm border border-[#ef9681]/30 bg-[#251b1a] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#ef9681]">
                  Dragon Super · {fighter.specialNames[2]}
                </span>
                <span className="font-mono-num text-[#ef9681]">2 / SUPER2 · 1200 Pts</span>
              </div>
              <p className="mt-1 text-xs text-[#e8dcc2]">{formatMoveChain(specials[2])}</p>
            </div>
          </div>

          {/* Universal Wuxia Moves */}
          <div className="space-y-2 border-t border-[#b69254]/20 pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#cbb994]">
              Universal Techniques
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2">
                <div className="font-semibold text-[#f3cf80]">Dash Torso Launch</div>
                <div className="text-[#cbb994]">Shift / DASH (Double-tap: Burst)</div>
              </div>
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2">
                <div className="font-semibold text-[#e59ac7]">4-Kick Spin Combo</div>
                <div className="text-[#cbb994]">Down + Kick / U / V / COMBO K</div>
              </div>
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2">
                <div className="font-semibold text-[#f3cf80]">Airborne Leg Combo</div>
                <div className="text-[#cbb994]">Up + Kick (4 rapid mid-air kicks)</div>
              </div>
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2">
                <div className="font-semibold text-[#f3cf80]">Guard Counter Break-Out</div>
                <div className="text-[#cbb994]">Attack while blocking (+5% Meter)</div>
              </div>
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2">
                <div className="font-semibold text-[#d4a66a]">Metered Leg Sweep</div>
                <div className="text-[#cbb994]">I / C / SWEEP (Costs 20% Meter)</div>
              </div>
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2">
                <div className="font-semibold text-[#f3cf80]">Palm &amp; Sky-Rider</div>
                <div className="text-[#cbb994]">Hold Punch (Palm) · Hold Kick (Sky-Rider)</div>
              </div>
              <div className="rounded-sm border border-[#b69254]/20 bg-[#1a1f22] px-3 py-2 sm:col-span-2">
                <div className="font-semibold text-[#f0b36e]">Arm-Whip Smackdown (Heavy · 25% Meter)</div>
                <div className="text-[#cbb994]">E / G / SMACK (Close range · Grab arm, fling 180° overhead &amp; slam flat)</div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-[#c69d55]/30 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="wuxia-blade-btn w-full bg-gradient-to-r from-[#8b1815] via-[#cc2b1e] to-[#e5641b] px-4 py-2.5 text-sm font-semibold text-[#fff6dc] ring-1 ring-[#ffcf6e]/75 hover:brightness-110 transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
