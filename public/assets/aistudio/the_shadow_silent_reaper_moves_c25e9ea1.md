# THE SHADOW — SILENT REAPER
## Complete Combat Move Specification

**Stack:** TypeScript • React 19 • Tailwind CSS v4 • Vite  
**Status:** Original fighter design; numeric values are initial tuning targets, not measured results.  
**Scope:** Shadow only. Retain the existing fighter rig, game UI and combat engine. The accompanying final audit defines common conventions for all four refined specifications.

## 1. Character identity and combat philosophy

**Role:** Mobile technical fighter — bait, evade, punish, disappear from striking range and re-enter. Shadow places precise individual blows, checks approaches and chooses short directional routes. He is difficult to pin down when played thoughtfully, but loses direct exchanges against heavy attackers.

- **Strengths:** Very quick light starters, short recoveries on checks, controlled retreating attacks, longer retreat distance, low-profile movement, timing-based whiff punishment.
- **Weaknesses:** Lowest normal hit damage and displacement, short reach on fists, limited true combo length, punishable committed spins and lunges, no passive armor, no automatic counter against every attack. Low-profile evasion is vulnerable to lows and wider attacks; retreat loses ground near a wall.
- **Contrast:** Mountain absorbs or overpowers; Shadow avoids and strikes the opening. Crane is agile but specializes in flowing multi-hit/aerial pressure; Shadow stays mostly grounded and uses stop-start footwork. Tiger commits forward to pressure; Shadow prefers an exit after a brief conversion.
- **Visual design:** Preserve existing stickman fighter, silhouette, colours and flowing waist sash. If poses need variation, use a narrow oblique stance with quiet compact arms, staggered feet and a light rear heel. No redesign of proportions/assets without approval. No mask/cloak, upper-body garment, blade or supernatural teleportation. Name and visual effects must not imply a hidden weapon. Sash trails laterally and catches up in sudden stops, but is not a hitbox.
- **Motion principle:** Show precise changes in weight and real foot placement. Feints are visible posture/footwork, not invisibility. A backwards step and return attack occur in one continuous trajectory. Shadow's signature is the timing of space creation, not invulnerable movement.

## 2. Controls and direction resolution

Use identical controls to Tiger and the existing reference fighters. All directions are facing-relative. N neutral, F forward, B back, U up, D down, UF up-forward, DF down-forward, UB up-back, DB down-back. P = Punch, K = Kick, Dash, S = Special.

| Direction alone | Movement |
|---|---|
| F / B | Walk forward / backward |
| U / D | Jump / crouch or low evade |
| UF / DF | Jump forward / forward roll |
| UB / DB | Backflip / backward roll |

- A new button press (or deliberate buffered press) chooses one action; holding a button cannot generate a repeating combo. Direction held with a button overrides movement. Use a grounded, actionable starter by default. Mapped-but-illegal attacks do not fall back into another attack; unassigned normal directions fall back to neutral of same button only if grounded and eligible. Unmapped S directions, including neutral, produce no special.
- Special+direction takes priority over Dash attack and ordinary attack; no Shadow Dash+S or S+P modifier. Dash without direction defaults F; Dash+P/K with N defaults F. Use supported exact directional Dash entries. If no attack is assigned to a dash direction, use only the existing movement behavior when Dash is alone; unsupported attack chord is ignored, not converted into an unintended attack.
- Resolve direction relative to facing when activating an input, or at capture for a buffered input. Lock facing through attack including recovery. Turn/spin poses do not change logical facing. Mirror root motion, strike arcs, hitboxes and actual limbs. Re-evaluate target facing only when idle/actionable.
- 6-frame input buffer (excluding hit stop); newest legal candidate wins, consumed once. For normal routes accept input from first active frame through recovery frame 6; begin hit-confirm cancels after last active frame plus 2 recovery frames. Buffer expires normally. A whiff/block does not grant early attack cancel. Explicit Dash/landing/sweep exceptions below. No global cancel or reset of chain count after changing attack direction.
- UF attacks have own ground-start takeoff, not duplicate movement and attack. Only explicitly marked air-start variants are permitted, once per jump, when airborne and outside other action locks. No automatic jump reset, free directional move while in hit stun, free cross-through or new stance mode.

## 3. Timing, range and notation

Fixed 60-Hz simulation guidance; frame = 16.67 ms. Adapt values once to existing time units and state clock, not React render rates. Shared stage-space H = reference standing rig height; actual fighters may differ in proportions. Assume 1,000 max HP; scale damage to the existing health system.

- Damage per impact. S/A/R = startup, active span, recovery in frames; first active frame = S. Rng = maximum root-to-root impact distance in H plus required physical hitbox/hurtbox overlap. KB = nominal horizontal knockback distance in H across reaction, HS = unblocked hit-stun frames from impact after hit stop. L = low, M = body, Hh = head, Air = aerial-capable hit. Geometry determines contact; no new height-specific guard system.
- A single active span represents one contact unless separate windows explicitly listed. Flinch/stagger are ordinary reactions; launch/KD/fall-continuation use their shared state clocks. Movement-only entries have zero damage. All damaging entries blockable when existing guard allows; Shadow has no full invulnerability, passive armor or unblockable special.
- Relative walking speeds (Mountain 1.00): forward 1.28, backward 1.40; dash forward .66H in 11 travel frames and retreat .83H in 13, quick acceleration/deceleration. Shadow should be easiest to disengage with, not more powerful than Tiger when entering. Crane may have superior air mobility; do not alter her speed.

## 4. Basic punches and kicks

| ID | Move / input | Animation and execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| SH01 | Needle Jab — N+P | Short lead straight at upper chest; minimal shoulder draw and quick return, rear hand guards. M | 23 | 4/2/9 | .62 | .05 | 12 flinch |
| SH02 | Silent Cross — P → P | Rear-hand straight to solar plexus; slight hip turn, no lunge and quick recoil. M | 31 | 6/2/11 | .66 | .08 | 15 stagger |
| SH03 | Dusk Palm — P ×3 | Lead open palm to chest, small pivot and step back .12H after extension. M | 38 | 8/3/16 | .68 | .26 | 19 stagger |
| SH04 | Viper Check — N+K | Quick lead-leg push kick to abdomen; retract immediately, grounded. M | 33 | 7/3/12 | .85 | .17 | 16 stagger |
| SH05 | Crescent Check — K → K | Alternate-leg short round kick to ribs; support heel pivots, return slightly side-on. M | 38 | 8/3/14 | .89 | .14 | 18 stagger |
| SH06 | Fading Heel — K ×3 | Lead heel extends at torso, recoil leg and retreat .16H during recovery, stable landing stance. M | 48 | 11/3/20 | .91 | .29 | 21 stagger |

SH02/03/05/06 are chain-only. The third press is a deliberate spacing finisher, not tracking or an obligatory transition. Alternate lead/rear/lead; do not open with the same arm twice if preceding attack uses that limb. Third-hit retreat occurs after contact or last active frame, never alters the contact point instantaneously. Other basics use no authored root movement beyond small rig-weight transfer. Do not auto-rotate to opponent during a string.

## 5. Directional punches

| ID | Input / move | Execution and purpose | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| SH07 | F+P — Ghost Step | Short step .19H and rear straight to body. Low-risk range check, stops at pushbox. M | 33 | 7/3/13 | .68 | .09 | 16 stagger |
| SH08 | U+P — Lantern Break | Compact crouch and sharply rising palm under chin. Launch rather than heavy fist uppercut, legs stay rooted. Hh/Air | 42 | 9/3/20 | .59 | .11 | Launch |
| SH09 | D+P — Hollow Point | Low slip and compact lead-hand rib punch; brief torso dip narrows high hurtbox exposure, legs vulnerable. M | 26 | 5/3/11 | .56 | .06 | 13 flinch |
| SH10 | B+P — Vanishing Check | Step back .19H in startup then straight lead check toward foe; no automatic counter/deflection. M | 30 | 8/3/13 | .67 | .16 | 16 stagger |
| SH11 | UF+P — Crossing Needle | Small forward jump, quick downward-angled fist at upper chest; light hit, real landing. Hh/Air | 36 | 11/4/16* | .68 | .15 | 17 stagger |
| SH12 | UB+P — Eclipse Backfist | Rear step .22H and compact pivot into backfist across locked-F side; rotate back and settle. Hh | 41 | 12/3/20 | .74 | .31 | 21 stagger |
| SH13 | DB+P — Low Retreat Tap | Lower stance and step .15H back before short palm to abdomen, then rise. M | 27 | 8/3/13 | .59 | .10 | 14 flinch |

DF+P aliases SH09; neither DF nor DB with P starts an independent roll. SH11 ground arc .46H forward, nominal peak .30H, 25-frame flight after takeoff at startup frame 4. Its air-start variant uses 6/3/16* and existing velocity, with no impulse or homing. Other directional punches are grounded. SH08 launch requires actual upper hurtbox contact, not a radius effect.

## 6. Directional kicks

| ID | Input / move | Execution and purpose | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| SH14 | F+K — Phantom Step Kick | Subtle .17H step into front-foot thrust to torso; braking extends spacing. M | 39 | 9/3/15 | .90 | .17 | 18 stagger |
| SH15 | U+K — Rising Moon | Quick rising crescent aimed under an airborne foe's centre; support foot pivots but remains grounded. Hh/Air | 45 | 11/4/21 | .80 | .15 | Launch |
| SH16 | D+K — Ground Tap | Short low heel check at shin; crouched posture but not a sweep. L | 27 | 6/3/12 | .78 | .07 | 13 flinch |
| SH17 | B+K — Reverse Crescent | Controlled turning kick; move .12H backward during preparation, heel sweeps front-facing side; recover without crossing. M | 48 | 12/4/22 | .94 | .35 | 22 stagger |
| SH18 | UF+K — Passing Heel | Compact forward jump plus quick extended heel; not Tiger's heavy pounce, little knockback. M/Air | 43 | 12/4/19* | .91 | .23 | 19 stagger |
| SH19 | UB+K — Moon Retreat | Back hop .32H with front-leg kick outward toward F; lands with guard; vulnerable to pursuit. M/Air | 35 | 10/3/16* | .83 | .22 | 16 stagger |
| SH20 | DB+K — Coiled Heel | Low rear step .17H, turn hip and rise into a torso kick. No full backward roll. M | 40 | 12/4/18 | .81 | .21 | 19 stagger |

DF+K uses SH21 sweep. SH18 ground arc .55H forward, peak .32H, 26-frame flight after takeoff at startup frame 5; optional air-start 7/3/19*, existing velocity only. SH19 hop peak .15H, 19-frame flight; no air-start. *Recovery begins after landing or final active frame, whichever later, unless explicitly allowed by a route. Do not let SH18/SH19 inherit movement-only backflip/roll invulnerability.

## 7. Punch and kick combinations — short, conditional routes

| Route | Input | Move nodes / result | Requirement |
|---|---|---|---|
| SH-P1 Silent Three | P, P, P | SH01 → SH02 → SH03. Two quick touches into spacing palm. | Confirm each step; third ends. |
| SH-P2 Needle and Exit | F+P, B+P | SH07 → SH10. Inward check then step out with a jab to pursuit. | Confirm starter for fast cancel; second may miss if target retreats. No auto tracking. |
| SH-P3 Lantern Thread | P, U+P | SH01 → SH08. Quick launcher after opening jab. | Confirm jab; launcher ends combo. |
| SH-P4 Slip and Heel | D+P, B+K | SH09 → SH17. Body check then turning space-maker. | Confirm starter; kick can be defended if recovery gap exists. |
| SH-K1 Empty Moon | K, K, K | SH04 → SH05 → SH06. Alternate kicks into deliberate exit. | Confirm each step; third ends. |
| SH-K2 Check and Fade | F+K, B+P | SH14 → SH10. Step kick then retreat check. | Confirm starter; second respects reach. |
| SH-K3 Low to Palm | D+K, F+P | SH16 → SH07. Check shin then precise body punch. | Confirm starter; allow defender to act if impact arrives after stun. |
| SH-K4 Moon Landing | UB+K, P | SH19 → SH01. Retreating hop, land, check if pursuer remains close. | Confirm kick and retain flag until landing; press in last airborne phase or first 6 landing recovery frames, standard buffer expiry; earliest jab landing +6f, no guarantee of contact. |

Routes are metadata over the base nodes, not separate animations/extra hits. A directional branch is allowed only from the explicitly listed predecessor; no additional edges or reset to P1/K1 after a direction. For blocked or missed normal moves, full recovery is mandatory. SH03/SH06/SH08/SH10/SH17 are finishers when reached by these routes, not new chain starters. SH07 reached from SH-K3 and SH01 reached from SH-K4 terminate those routes; no reset to a starter chain. Store route context and mark every final node terminal. Hit confirmation lets the next startup begin earlier; it does not extend opponent stun to force a hit. A successful route can be a spacing sequence with a gap, not always a true combo.

## 8. Sweep and grounded follow-up

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| SH21 | DF+K — Hollow Sweep | Drop centre onto deeply bent support knee, short low hooking leg to ankles; root .08H forward, torso comes back upright quickly. L | 37 | 11/3/20 | .79 | .14 | Sweep KD |
| SH22 | B+P after SH21 hit — Passing Palm | Palm checks the falling torso while taking a measured .09H backward step; used to create distance, not heavy ground punish. | 24 | 6/3/16 | .70 | .18 | KD continuation |

SH21 must connect with the legs, miss jumpers above the arc, and incur full recovery when blocked/missed. Successful hit grants one linked target token. B+P buffered during sweep active/recovery 0–6 may start SH22 after the last active frame plus 2 recovery frames; require vulnerable falling target in real reach at start and contact. If invalid while sweep is active/recovering, discard candidate rather than converting to SH10. A later new B+P outside chain resolves ordinary SH10.

Proposed shared fall duration 23 frames from sweep impact; no attacks after fully grounded protected state or on get-up. SH22 token is consumed on attempt, does not refresh the original fall/knockdown timer, and cannot lead to another sweep. Retreat step must not stretch the arm or slide through the target; a falling opponent outside .70H will make SH22 miss. Default if not following up: take the spacing/neutral reset.

## 9. Dash and movement attacks

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| SH23 | F+Dash / N+Dash — Fleeting Step | Compact accelerating dash, .66H in actual movement; quick brake, no attack. | 0 | 2/11/8 | 0 | 0 | — |
| SH24 | Dash+P / F+Dash+P — Needle Entry | Step .40H with short rear straight; brake after strike, no bonus range. M | 34 | 9/3/13 | .68 | .12 | 17 stagger |
| SH25 | Dash+K / F+Dash+K — Crescent Entry | Controlled forward .37H then extended kick; slower than SH24, ends farther away via pushback. M | 41 | 11/3/18 | .88 | .24 | 20 stagger |
| SH26 | B+Dash — Empty Step | Fast rearward two-step, .83H; no invulnerability; vulnerable if cornered. | 0 | 2/13/9 | 0 | 0 | — |
| SH27 | B+Dash+P — Re-entry Palm | Retreat .30H in startup then plant, shift forward .18H into palm toward pursuer, stop on contact. M | 38 | 13/3/17 | .70 | .25 | 19 stagger |
| SH28 | B+Dash+K — Retreat Heel | Rear step .33H followed by quick heel check toward F, recover side-on. M | 44 | 12/3/20 | .88 | .30 | 21 stagger |
| SH29 | D+Dash / DB+Dash — Ground Slip | Low rear slide .29H, hands near guard, knees visibly bent; torso/head lower from travel frame 1–7 but legs remain exposed. | 0 | 3/10/11 | 0 | 0 | — |

SH23 late P/K cancel at travel frame 7–10; SH26 late P/K at travel frame 8–12. Replace remaining dash travel with the chosen attack; cap total forward movement at .77H and total retreat displacement at .92H (cap each directional component, SH27 re-entry still uses .18H only). Use fixed root curves and clamp to pushboxes/bounds; if cap would be exceeded, reduce remaining authored distance. SH29 cannot cancel until recovery ends; does not sidestep into a third dimension or turn off collision. DF/UF/UB+Dash use existing forward roll/jump/backflip behavior only if supported, no new attacks. No ground Dash begins midair. No damaging dash follow-up chain after SH24/25/27/28.

## 10. Special moves — Special + direction

Use shared existing special resource, if present: 25/100 normalized per ordinary special, 100/100 ultimate. Otherwise shared 120-frame special cooldown from activation and leave ultimate disabled pending agreed meter/readiness. Spend on activation, not successful contact; invalid start does not spend. No ability to cancel unlimited specials. Shadow's evasive specials are **authored movement with live hurtboxes**, not untouchable states.

| ID | Input / move | Execution and purpose | Dmg* | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| SH30 | S+F — Silent Interception | Quick feint step .15H, then sharp rear palm and lead low kick at ankle; footwork punishes approach instead of a charging barrage. | 32+45 | 10/11/25 | .66/.76 | .06/.27 | 16/22 stagger |
| SH31 | S+U — Moon Needle | Rapid planted rising palm into an upward heel arc, then return to low guard. Compact anti-air, smaller launch than Crane. | 28+42 | 12/10/26 | .62/.80 | .07/.17 | 17/Launch |
| SH32 | S+D — Hollow Veil | Crouch below high arc for startup frames 3–10, slip .18H forward, then deliver short angled body strike. Live leg/body hurtboxes, no automatic parry. | 54 | 13/3/23 | .64 | .22 | 21 stagger |
| SH33 | S+B — Empty Gate | Retreat .40H during startup 0–9, brake 10–12, return .22H with precise palm toward committed pursuer; no reaction-triggered counter or hit absorption. | 59 | 16/3/25 | .73 | .37 | 24 stagger |
| SH34 | S+DB — Reaper's Exit | Backward low roll .42H through startup, rise and extend heel toward opponent; move arc avoids only physically cleared high attacks, punishable by low checks. | 62 | 19/4/30 | .89 | .42 | 25 stagger |
| SH35 | S+UF — Fleeting Moon | Short arcing jump forward and single downward heel strike, compact landing; a rare aerial entry rather than Crane's specialty. | 68 | 16/5/28* | .91 | .31 | KD |

*Per impact. Multi-contact groups at zero-based active offsets:
- SH30 group 1 frames 0–2, palm M; group 2 frames 8–10, low kick L. Second only on first clean hit. Its finisher staggers but does not sweep, so no ground token.
- SH31 group 1 frames 0–2, palm Hh; group 2 frames 7–9, heel Hh/Air. First ordinary stagger, second launch. Second requires first clean hit; real high arc required. No jumping root impulse.
- Both terminate into full R on preceding block/whiff; if a later contact fails, full R, no target adjustment.
- SH32 shifts head/torso geometry only with rig pose; no invulnerability flags. SH33 retreat and return are intentional displacement curves, not a parry window or reactive automatic punish. If an enemy whiffs but remains out of range, SH33 misses normally. SH34 roll remains vulnerable to intersecting leg/body hits and throws (if supported). Roll cannot cross live pushbox.
- SH35 ground-start leap: takeoff at startup frame 7, .59H horizontal distance, .38H peak, nominal 29-frame flight. No air-start. R begins only after landing or final active frame.
- S+DF and S+UB are deliberately unassigned; neutral S does nothing. If S+F is used with full ultimate readiness, upright vulnerable target within .70H, grounded/actionable, select SH36 instead of SH30. Otherwise use SH30 normally. No extra counter button or stance switch.

## 11. Ultimate

### SH36 — Silence Before Dawn

**Input:** S+F, full ultimate meter/readiness, grounded and actionable, opponent upright/vulnerable within .70H.  
**Opening:** 15 startup frames, 3 active frames; subtle .12H step-in palm. Opening impact must overlap within .70H. Opening miss/block/interrupt aborts sequence (38-frame recovery after failed contact/phase; interruption enters shared reaction). Full meter spent on activation.

| Phase | Offset from start of opening active | Active | Damage | Movement / contact |
|---|---:|---:|---:|---|
| 1 | 0 | 3 | 32 | Lead precise palm to torso, confirm opening. |
| 2 | 7 | 3 | 28 | Small pivot, rear-hand rib strike; .04H root adjustment. |
| 3 | 15 | 3 | 32 | Quick lead-leg low check, momentary opponent stagger; no sweep. |
| 4 | 24 | 3 | 38 | Rear step .12H and precise counter-like heel toward torso; no teleport behind foe. |
| 5 | 35 | 4 | 68 | Plant foot, step in .12H, final turning palm; .62H knockback and hard KD, then controlled exit .18H during recovery. |

Base damage 198 before shared scaling. Each phase has a distinct contact group; later phases require previous clean hit and actual valid geometry at impact. Ranges .68/.77/.89/.74H for phases 2–5. Intermediate hits: HS 17/17/19/20; KB .04/.05/.05/.08H. If block/whiff/loss of target/interruption, abort into recovery/reaction; no cinematic target capture. Phase 5 ends into 38 recovery frames. Presentation is quiet, sharp, grounded and precise; optional existing hit effects only at valid contacts. No literal disappearing body, weapons, forced side swap, permanent stun or post-ultimate cancel. Ultimate is deliberately lower damage than Tiger but has relatively short startup and measured disengagement.

## 12. Combat physics and hit reactions

- Keep shared state machine, hitbox resolution and root collision. Use rig bones for head/body/legs and attacking capsules. Head and torso follow real low/turning poses; don't disable entire hurtbox for evasion. Sash cannot hit or be hit. Use real stance, support foot rotation, heel contact, knee recoil and acceleration/braking. A moving pose is not automatically safe.
- Side movement is on stage X only. Backflip and roll movement use established 2D arcs. Do not introduce lane switching, Z-depth avoidance, tracking flags, teleportation, clone effects or hidden position correction. Ground pushboxes prevent crossing; airborne crossing only if already supported. Maintain facing until action recovery completes.
- All knockback velocities use same frame physics, dissipate over HS and stop at stage edges. Listed KB is nominal distance, never immediate displacement. Light hit-stop 3 frames; heavy/special 5; ultimate finisher 8. Both actors pause action clocks consistently while inputs remain bufferable. Hit IDs prevent repeated damage while frozen.
- Launcher SH08/SH15/SH31 final: peak .33/.40/.38H above contact and horizontal drift .16/.18/.18H; derive launch velocity from shared gravity, no fixed-height snap. No new impulse if already launched in same combo; permit at most one additional air contact only under shared rules. No declared launcher cancel.
- KD ordinary SH35: provisional 18-frame protected fall, 22 down, 18 get-up; sweep SH21: 23-frame token-enabled vulnerable fall then same down/get-up; ultimate 24 fall, 26 down, 18 get-up. Only SH22 in valid token window may hit falling target; no standing move hits protected down/get-up. Do not refresh original fall clock or allow grab while downed.
- When an existing guard blocks contact, zero damage or engine-wide chip policy; block-stun max(7, floor(.65*HS)) using HS proxy 22 for launch/KD; KB half clean-hit value. No launcher/KD/follow-up token, no early normal cancel. No new guard button. All startup and recovery vulnerable to interruption unless existing global rules say otherwise. On interruption remove attack windows, root-movement override and pending route buffers, enter shared reaction.
- Proposed consecutive-hit scaling (shared): 100%, 90%, 80%, 70%, then 65% floor; reset only after defender is actionable in neutral. Round damage once. Same simultaneous-hit policy for all fighters; Shadow wins through timing, not absolute priority.
- Shadow's low attacks and retreat can be countered by a well-timed low, reach attack, or chase. Ensure retreat specials are vulnerable if cornered, and no repeated safe-action loop via low dodge → dash → special. A route that creates distance may naturally fail at wall collision; do not grant artificial knockback to compensate.

## 13. TypeScript move data shape

Use the same engine-facing representation as Tiger, via an adapter if the existing code uses millisecond durations or different animation keys. No Shadow-specific collision subsystem. Assign starter inputs independently from chain edges. Movement profiles describe actual transforms in local coordinates, not target positions.

```ts
type FighterId = "mountain" | "crane" | "tiger" | "shadow";
type Dir = "neutral" | "forward" | "back" | "up" | "down"
  | "upForward" | "downForward" | "upBack" | "downBack";
type Button = "punch" | "kick" | "dash" | "special";
type Effect = "flinch" | "stagger" | "launch" | "knockdown" | "sweep" | "fallContinue";
type Hit = {
  from: number; to: number; // active span offsets, inclusive
  damage: number; rangeH: number; knockbackH: number; stunF: number;
  effect: Effect; height: "low" | "mid" | "high" | "air";
  limb: string; continueOn?: "hit" | "hitOrBlock";
};
type Move = {
  id: string; fighter: FighterId; name: string;
  category: "normal" | "directional" | "sweep" | "dash" | "special" | "ultimate";
  animationKey: string; startupF: number; activeF: number; recoveryF: number;
  hits: Hit[]; state: "ground" | "air" | "groundOrAir";
  rootMotionKey?: string; landingRecovery?: boolean;
  cost?: number; tokenRequired?: "sweepFall"; tokenGranted?: "sweepFall";
  launchPeakH?: number; airVariant?: { startupF: number; activeF: number };
};
type RouteEdge = {
  from: string; button: Button; direction: Dir; to: string;
  condition: "hit" | "sweepFall" | "dashLate" | "landingHit";
  bufferF: number; minRecoveryF: number;
};
const shadowEmptyGate: Move = {
  id: "SH33", fighter: "shadow", name: "Empty Gate", category: "special",
  animationKey: "shadow.emptyGate", startupF: 16, activeF: 3, recoveryF: 25,
  state: "ground", cost: 25, rootMotionKey: "shadow.retreatReturn",
  hits: [{ from: 0, to: 2, damage: 59, rangeH: .73, knockbackH: .37,
    stunF: 24, effect: "stagger", height: "mid", limb: "rearPalm" }]
};
const sweepExit: RouteEdge = {
  from: "SH21", button: "punch", direction: "back", to: "SH22",
  condition: "sweepFall", bufferF: 6, minRecoveryF: 2
};
```

Each move uses canonical ID scoped to fighter and animation key; groups in a multi-contact move have separate contact ledgers, but one target can only receive damage once from each group. Route edges use input direction and state conditions; ultimate selection is separate eligibility data. Token targets must be linked to the exact sweep activation and victim. Shared state flags protect fall/get-up and enforce one airborne-start move per jump. Mark placeholder animations explicitly; don't copy Crane animations to Shadow and change the names.

## 14. Builder and testing instructions

1. Inspect current rig, renderer, input buffer, action scheduler and collision implementation. Register Shadow's moves as data; preserve existing movement and action interface. Adapt fields to actual engine.
2. Add exact directional map and aliases, chain-only exclusion, resource gating, button priority and facing mirroring. Test each supported input with player facing left and right, including after a real airborne side switch.
3. Author the authored root motion in local H units and actual limb poses; tune footwork against stage boundaries. Ensure retreat curves and crouch poses do not turn into automatic invulnerability or off-plane motion.
4. Validate SH01/04 neutral starters, alternating limbs, second/third presses, route windows, directional exits, invalid-state buffering, early cancel vs full recovery. Check that missed/blocked normal attacks never become safe through a dash/special reset.
5. Verify SH21/22 token and state at both activation and impact, one linked follow-up, protected ground/get-up, no all-purpose grounded hitbox.
6. Test Dash direct chords vs late input; never double movement. Test SH29 against high, low and wider actual hitboxes and near corner; test SH27/33 real retreat/return distances and vulnerability at each phase. Test AI can chase and punish rather than accepting artificial counter damage.
7. Test SH11/18/19 flight and landing, air-start limit, anti-air, stage floor, no extra jump. Verify SH31 launch does not grant a replay loop.
8. Test specials with resource depletion/cooldown, missing directions, S+F ultimate priority, invalid target range, opening whiff/block and mid-sequence interruption, exit after final hit, no camera or position snap.
9. Compare Shadow against Tiger pressure, Mountain reach/stagger and Crane aerial paths. Measure actual time-to-contact, recovery, hit advantage, retreat distance and damage; tune Shadow speed separately from attack power using the audit. Do not rewrite other fighters.
10. Produce implemented/placeholder/unavailable status for every ID, mapping test results and balance issues. Numerical tuning requires real engine playtests before release.

