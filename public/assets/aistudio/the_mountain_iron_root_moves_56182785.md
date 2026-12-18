# THE MOUNTAIN — IRON ROOT
## Final Combat Move Specification — v1.0

**Stack:** TypeScript • React 19 • Tailwind CSS v4 • Vite  
**Status:** Finalized design reference; numbers are provisional until tested in the actual project.  
**Scope:** Refines the supplied Mountain design; preserves the heavy stickman appearance, identity, named signature attacks, grapple and ultimate. Use the shared combat contract and final audit in this package. Do not redesign the UI, rig, or current game architecture.

## 1. Identity and movement philosophy

Mountain is the grounded power fighter: deliberate acceleration, exceptional individual impact, strong stagger, braced defense and close-range throws. He should not merely feel slow. His attacks gain momentum through planted feet, torso rotation and weight transfer; a committed heavy strike is dangerous, but its miss is an opportunity for the opponent.

- **Strengths:** high single-contact damage, displacement and defensive bracing; heavy kick reach; shoulder pressure and short-range grapple.
- **Weaknesses:** longer startup/recovery, limited retreat and airborne mobility, punishable missed charges and throws. Tiger enters pressure more quickly; Crane has more aerial options; Shadow is harder to catch.
- **Silhouette:** retain the existing thick-bodied stickman and waist sash, no added clothing or realistic anatomy. Wide stance, bent support knees, stable head and torso, deliberate recoil. Sash follows inertia during charges and pivots, never participates in collision.
- **Movement baseline:** forward/back walking 1.00 reference speed; ordinary shoulder rush covers up to .64H in authored travel; retreat .45H. Mountain does not receive universal armor or automatic tracking.

## 2. Input and timing conventions

F/B/U/D/UF/DF/UB/DB denote facing-relative directions; N is neutral. Without an action: F/B walk, U jump, D crouch, UF forward jump, DF forward roll, UB backflip, DB backward roll. P = Punch, K = Kick, Dash, S = Special.

- A new press triggers an action. Repeated punch/kick means separate presses, not a held-button loop. Special+direction has priority; eligible ultimate on S+F wins over ordinary forward special. No S alone, no S+P or directionless Dash+S modifier.
- Directional attacks override movement rather than playing both. Lock logical facing throughout action; mirror rig, hitboxes and root curves. Turn only at the agreed actionable boundary. Rotation animation does not flip facing by itself.
- Starter maps below are exact; unbound normal direction may alias to neutral only if grounded/actionable. Mapped-but-illegal moves do not become different actions. Chain-only nodes cannot be selected outside their route.
- Ground attacks require grounded/actionable state. Air-start only for explicitly stated flying variants, once per jump, using existing velocity. No new impulse or second jump.
- Buffer latest legal press for up to 6 simulation frames (excluding hit stop). Normal chain input accepted from first active frame through recovery frame 6. Confirmed hit starts next node no sooner than last active frame plus 2 recovery frames; buffer must remain valid. No early normal cancel on block or whiff. Explicit sweep and dash exceptions below.
- Timing scale: fixed 60 Hz (1 frame = 16.67 ms), 1,000 reference max HP; H is shared reference standing rig height, not Mountain's own height. Dmg per impact; S/A/R = startup/active span/recovery; Rng = maximum root separation at impact plus actual collision; KB = nominal displacement in H across reaction; HS = hit-stun frames after hit stop. L/M/Hh/Air = low/body/head/air-capable geometry. Hit height affects geometry, not a new block rule. All attacks unarmored unless M34's explicit one-hit brace. All damage blockable except a supported legal grapple, as defined in §9.

## 3. Basic punches and kicks

| ID | Move / input | Animation and target | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| M01 | Iron Jab — N+P | Lead straight at head, compact recoil, rear guard stays. Hh | 42 | 7/2/15 | .74 | .10 | 18 flinch |
| M03 | Iron Hook — P → P | Opposite-hand horizontal hook, planted feet and hip rotation. Hh | 53 | 9/3/19 | .76 | .15 | 22 stagger |
| M02 | Heavy Cross — P ×3 | Opposite hand to previous hook; straight extends through shoulder, .06H weight transfer, strong recoil. M | 72 | 12/3/24 | .82 | .37 | 27 stagger |
| M08 | Iron Front Kick — N+K | Lead knee chambers then drives into abdomen; retract before plant. M | 53 | 10/3/20 | .97 | .20 | 22 stagger |
| M09 | Heavy Roundhouse — K → K | Rear leg whips toward ribs, support foot pivots; deliberate replant. M | 64 | 12/4/22 | 1.00 | .23 | 26 stagger |
| M13 | Crushing Heel — K ×3 | Lead high chamber descends toward shoulder/head; heavy contact, no knee snapping. Hh/M | 84 | 17/4/31 | .88 | .48 | KD |

M03/M02/M09/M13 are chain-only. Preserve M14's original jab→rear hook→lead cross using the correct limb variant; the named Heavy Cross defaults to rear hand when used in other authored phases, but neutral third punch uses lead. Store limb variant on a route edge; do not register a second attack for the same input. M02 is a strong finisher, not a free chain reset. M08/M09/M13 alternate lead/rear/lead. All except M02 use planted-foot root motion less than .04H.

## 4. Directional punches

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| M16A | F+P — advancing Iron Jab | Step .17H, lead straight toward upper chest; starts Iron Root Assault route. M | 46 | 10/3/18 | .78 | .10 | 21 stagger |
| M05 | U+P — Rising Iron | Deep crouch then rear uppercut through legs and torso, grounded support. Hh/Air | 68 | 13/4/27 | .71 | .18 | Launch |
| M04 | D+P — Body Crusher | Crouch slightly, rear shoulder drives heavy straight into abdomen; planted feet. M | 45 | 8/3/16 | .69 | .11 | 18 stagger |
| M07 | B+P — Iron Reversal / Spinning Backfist | Pivot 180° torso arc, strike opponent on locked-F side, return to stance. Hh | 73 | 15/4/28 | .84 | .51 | 28 heavy stagger |
| M38 | UF+P — Mountain Leap | Compact heavy forward leap into straight punch; land in bent-knee stance. Hh/Air | 62 | 15/5/25* | .84 | .32 | 25 stagger |
| M06 | DF+P — Iron Hammer | Rear-arm overhand high loop, downward drive, plant before recoil; no roll. Hh/M | 82 | 17/4/31 | .78 | .46 | 29 stagger |
| M16B | P after confirmed M16A→M03 | Driving Elbow — advance .08H, compact alternate elbow to upper chest; recovery. M | 76 | 11/3/25 | .58 | .45 | 27 heavy stagger |

UB+P and DB+P are unassigned starters, use neutral P only when grounded/actionable. M06 receives DF+P to preserve the existing overhand without adding a button. M38 ground takeoff at startup frame 6, nominal flight 29f, .50H forward, peak .33H; air-start variant 8/4/25*, same ID, inherit velocity. *R begins after landing or last active frame, whichever later. M16B is chain-only, with predecessor M03 reached specifically from M16A (route context).

## 5. Directional kicks

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| M20A | F+K — Advancing Iron Front Kick | Step .19H, chamber and drive heel; pressure route starter. M | 56 | 12/3/21 | .97 | .17 | 24 stagger |
| M39 | U+K — Iron Rising Kick | Rising knee chamber then vertical shin/foot into upper body; real support and hip lift. Hh/Air | 70 | 14/4/27 | .84 | .19 | Launch |
| M40 | D+K — Low Iron Strike | Compact low shin or thigh kick, chamber and retract; not a sweep. L | 41 | 9/3/16 | .90 | .12 | 17 flinch |
| M10 | B+K — Mountain Back Kick / Mountain Side Kick | Pivot and chamber across body, drive heel toward locked-F opponent; recover square. M | 77 | 16/4/28 | 1.04 | .52 | 29 stagger |
| M41 | UB+K — Iron Reversal Kick | Rear shift .15H then backward torso rotation into high heel contacting locked-F side. Hh | 66 | 15/4/26 | .97 | .37 | 25 stagger |
| M22 | UF+K — Mountain's Flight | Forceful heavy flying kick after short forward leap, bent-knee landing. M/Air | 76 | 16/5/30* | 1.02 | .55 | 28 stagger |
| M42 | DB+K — Rising Dragon | Drop into low stance, rise with extended kick toward face, replant. Hh | 64 | 15/4/25 | .89 | .28 | 23 stagger |
| M11 | K after confirmed M20A→M09 | Iron Knee — advance .10H into close torso with opposite knee, planted recovery. M | 72 | 12/4/25 | .58 | .38 | 27 stagger |

DF+K is M23 sweep. M22 takes off startup frame 7, nominal .63H forward, peak .35H, 30f flight; optional air-start 9/4/30*, inherit velocity only. M41 and M42 grounded, not automatic backflip/roll. M11 chain-only; route context disambiguates M09 reached from M20A.

## 6. Punch and kick combinations — route metadata

| Original route | Inputs | Atomic nodes | Condition and result |
|---|---|---|---|
| M14 standard punches | P,P,P | M01→M03→M02 | Confirm each; lead jab, rear hook, lead cross; stagger finish. |
| M15 rising iron | P,P,U+P | M01→M03→M05 | Confirm each; launches. First two normalized to actual neutral predecessors. |
| M16 Iron Root Assault | F+P,P,P | M16A→M03→M16B | Confirm each; advance, alternating hook, compact elbow. |
| M17 spinning finisher | P,P,B+P | M01→M03→M07 | Confirm each; spin pushes opponent away. |
| M18 standard kicks | K,K,K | M08→M09→M13 | Confirm each; heavy descending upper-body finishing kick KD. |
| M19 rising finisher | K,K,U+K | M08→M09→M39 | Confirm each; rising launcher instead of third kick. |
| M20 forward kick combo | F+K,K,K | M20A→M09→M11 | Confirm each; short pressure, driving knee ends. |
| M21 sweep route | DF+K,P | M23→M24 | One confirmed token-based follow-up, no alternate loop. |
| M22 Mountain's Flight | UF+K | M22 | Single aerial node, not an additional combo damage layer. |

The original M15/M17/M19 sequence descriptions conflicted with their neutral button prefixes; this version retains those directional enders and standardizes the first two contacts. M16/M20 now require repeated presses after directional entry rather than automatic triple hit; no extra control. M03/M09 use stored route context so one confirmed preceding node determines the next legal route; all edges hit-confirm-only. Ranges and timing may leave a gap — do not artificially extend stun to force a hit. A chain ends at the finisher; a deliberate new action requires return to neutral. No special/ultimate cancellation from normals.

## 7. Sweep and falling-target follow-up

| ID | Move / input | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| M23 | DF+K — Iron Root Sweep / Low Dragon Sweep | Wide low planted stance; sweeping leg arcs horizontally at ankles; advance .10H then stable replant. L | 55 | 15/4/27 | .98 | .25 | Sweep KD |
| M24 | P on confirmed sweep — Earthbreaker | Short step .16H and heavy downward fist to still-falling target, no slam through floor. | 42 | 9/3/24 | .78 | .17 | Fall continuation |

M12 is alias to M23; M21 is route metadata only. Retire the ambiguous additional rising front kick after sweep rather than awarding both hits. On clean hit grant one linked falling-target token. P buffered during M23 active/recovery 0–6 can enter M24 after 2 recovery frames; check actual target distance/state at start and contact. Vulnerable sweep fall 23f from impact, then protected down/get-up. M24 must land before the fall expires; it cannot re-launch, reset the fall timer or hit an already-down/invulnerable/standing opponent. Consume token once on attempt. On block/miss or expiry no follow-up; discard illegal buffer rather than converting to neutral P. A separate later legal P starts M01.

## 8. Dash and movement attacks

| ID | Move / input | Animation and execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| M25 | F+Dash / N+Dash — Iron Rush | Heavy 2-step shoulder charge .64H; impact only at end of startup/active, not whole dash. M | 57 | 14/4/24 | .65 | .40 | 24 stagger |
| M26 | F+Dash+P / Dash+P — Dash Belly Punch | .50H rushing straight to abdomen, brace after contact. M | 65 | 13/3/23 | .76 | .35 | 25 stagger |
| M27 | F+Dash+K / Dash+K — Mountain Ram Kick | .48H approach, chamber then front kick to torso. M | 70 | 15/4/27 | .98 | .46 | 27 stagger |
| M28 | B+Dash — Iron Retreat | Quick guarded backward step .45H, no hit or absorption. | 0 | 4/11/13 | 0 | 0 | — |
| M29 | B+Dash+P — Reversal Cross | Retreat .22H, plant then cross toward F with short .12H weight shift. M | 61 | 15/3/22 | .79 | .34 | 24 stagger |

M25 is a committed damaging dash unlike other fighters' movement-only forward dash; never stack it with M26/M27. Simultaneous attack chord chooses its specific move. For late chord P/K allow only M25 startup frames 8–11 before any shoulder contact, cancel unused movement and disable M25 hitbox. Cap combined forward travel .74H; do not accelerate the remaining curve to recover lost distance. M28 accepts P during travel 7–10 into M29, cap retreat travel .55H. No B+Dash+K attack. Other Dash directions use existing movement if supported; no new damaging attacks or free air Dash. Pushbox/bounds stop translation but not animation clock. No dash attack auto-chain. M30 Crushing Rush is retained as M31's driving strike and a named phase in M37, not a competing Dash+S starter.

## 9. Special moves — S + direction

25/100 normalized shared special meter, or 120f per-fighter common ordinary-special cooldown if no existing meter. Spend on valid activation regardless hit/block/whiff; no free ultimate in meterless mode without agreed readiness. No normal/special cancel loops. M31/M32/M33/M35/M36 do not gain armor merely for being specials.

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| M31 | S+F — Mountain Breaker / Crushing Rush | Brace visibly then .78H shoulder/forearm drive, brake and recover. M | 118 | 20/5/35 | .76 | .83 | 34 heavy stagger |
| M32 | S+U — Heaven Shaker | Deep crouch then explosive upward full body extension; strong grounded uppercut. Hh/Air | 98 | 18/5/34 | .79 | .21 | Launch |
| M33 | S+D — Earthquake Stomp | Raise foot, stomp and localized ground shock at contact; grounded targets near footprint only. L | 83 | 21/4/32 | .89 | .38 | 28 heavy stagger |
| M34 | S+B — Iron Fortress | Feet plant, forearms brace, one frontal strike reduced during timed window; no active damage. | 0 | 6/9/23 | 0 | 0 | Brace |
| M35 | S+UF — Iron Barrage | Grounded alternating fist barrage, final heavy rear cross; .10H total step. M/Hh | 21+25+24+47 | 13/20/34 | .74/.74/.74/.80 | .04/.05/.07/.48 | 18/18/19/29 stagger |
| M36 | S+DF — Mountain Back Slam | Close clinch, overhead hoist, controlled backward arch and ground slam. | 112 | 12/27/38 | .48 capture | .37 | KD |

S+UF now maps to Iron Barrage because it was ambiguous with S+F and S+P; this is a design resolution, not a flight attack. S+UB/S+DB/N not mapped. S+F uses M37 if ultimate eligible and otherwise M31. M35 groups offsets 0–2 lead fist, 6–8 rear fist, 12–14 lead fist, 17–19 rear-cross finish. Each impact alternates hands naturally. Later group requires previous clean hit; miss/block abort into full recovery. M33 shock is a short animated stage-ground hitbox from the foot, one contact only, no full-screen quake, no airborne enemy hit unless a grounded hurtbox intersects; no sweep token.

### M34 — bounded defensive brace

- During its 9 active frames accept the first *suitable frontal body/head strike* only; reduce incoming damage by 60% (apply 40% of normal rounded damage), nominal KB by 60%, and cap resulting stun at 8f. No reflected damage and no counterattack. End brace immediately; enter recovery after short reaction, with remaining listed recovery. Record one consumed event; subsequent strikes use ordinary rules.
- Does not absorb low hits, grapples, already-airborne effects, rear-origin attacks or second contacts; those interrupt normally. A qualifying launcher is reduced to ordinary stagger only during the consumed brace. Startup, expiry and recovery vulnerable. If no attack is caught, full recovery. Do not add global armor to M25/M31.

### M36 — bounded grapple and failed grab

- Use existing shared grapple capability if present; if absent, report M36 and M37 grapple finisher as dependencies rather than faking target capture. Only grounded upright vulnerable victim, not protected, airborne, or already grappled; actual overlapping reach within .48H. Check at activation and at capture.
- On legal resource/action press but invalid target at activation, spend the attempted special and show 18f failed-grab recovery with short reaching pose; no target movement. If capture window misses, 18f failed-grab recovery after window. Resource not spent if the attack itself cannot activate (stun/no meter).
- Active offsets 0–2 capture contact (no damage), then 3–18 hoist/arch, 19–23 release/descend, 24–26 ground slam contact (112 once). Preserve continuous attachment to rig only after real capture; track victim through actual collision-safe trajectory. Release at stage-safe landing; damage and KD at slam, not initial latch. Interrupted before slam: release in safe position and normal reaction, clear future damage. Capture may beat ordinary guard only if current engine supports legal throws; otherwise follow existing guard/reject policy. Never auto-grab protected target. Recovery begins after release/slam; no throw loop.

## 10. Ultimate — M37 Iron Root Annihilation

**Activation:** S+F, full ultimate meter/readiness, grounded actionable Mountain and upright vulnerable opponent within .90H; requires supported grapple implementation for the full sequence. If dependency absent, disable ultimate and allow ordinary M31; do not implement a fake cinematic slam. Full meter spent once on legal activation. S=24f, opening A=4f. Opening advances at most .24H, real contact within .90H. If whiff/block/interrupt, abort (48f recovery after failed group; interruption uses shared hit reaction).

| Phase | Active offset | Window | Damage | Range / motion / reaction |
|---|---:|---:|---:|---|
| 1 Shoulder Barge | 0 | 4 | 48 | .90H; drive forward, HS 25, KB .05 |
| 2 Dash Belly Punch | 10 | 3 | 44 | .80H; .07H step, HS 24, KB .06 |
| 3 Crushing Rush Punch | 21 | 4 | 45 | .78H; .06H weight transfer, HS 26, KB .06 |
| 4 Iron Hammer | 34 | 4 | 54 | .77H; looping downward fist, HS 30, KB .05 |
| 5 Mountain Back Slam capture | 47 | 3 | 0 | .48H, real upright overlap, no snap; capture only |
| 5 slam impact | 70 | 3 | 79 | Linked victim, stage-safe drop, KB .60, hard KD |

Total raw 270. Overall active span 73f (gaps have no hitbox). Later damage requires previous clean hit, exact eligible target and actual range; fail → abort full listed 48f recovery after failed group. Capture phase checks range/throw state; if invalid abort, never pull target in. After valid capture follow M36 attachment/release rules, with shorter hoist/arch (offset 50–69). Final damage once. No added armor, forced opponent tracking, permanent stun or repeat ultimate. Use existing optional camera accents only when they do not interfere with simulation. If physical spacing precludes slam, a partial sequence is acceptable. End with 48f recovery, victim hard fall 24f + down 26f + get-up 18f.

## 11. Physics and shared hit reactions

- Shared 2D rig-based hit/hurtboxes, floor, stage bounds, pushboxes and velocity. Straight fist extends from shoulder, rotation through hips; kicks chamber/extend/retract over planted support. Heavy motions compress stance and recovery. No foot sliding except designed charge, no extended reach correction or teleport.
- Active groups are one contact/victim/group; do not reapply on hit-stop. Shared 3f light, 5f heavy/special, 8f ultimate final hit-stop (both actors). Knockback integrated decaying velocity over reaction, clipped by walls. No extra wall bounces without existing support.
- M05/M39/M32 launch peak .55/.60/.68H above contact, nominal horizontal drift .20/.24/.27H; derive v from shared gravity. Land into protected KD unless existing common air recovery rules apply. No re-launch inside same airborne string; at most one air hit if common engine permits, no listed Mountain launcher cancel.
- M13 and ordinary M36 slam use common 18f protected fall + 22 down + 18 get-up; M23 uses 23f token-enabled fall + same down/get-up. M24 does not refresh clock. All protected states reject ordinary strikes/grabs. No repeated stomp/sweep abuse.
- Guard if existing: zero damage or common chip policy, block-stun max(7,floor(.65*HS)), use HS proxy 22 for KD/launch; half nominal KB; no sweep token/launch/KD on block. M36 legal grapple exception only if supported. Shared scaling 100/90/80/70/65% floor, round once/contact, reset upon defender actionable neutral.
- Interrupt unarmored startup/active/recovery with shared hit reaction, remove active groups and pending edges. If actual engine has separate trade rules, apply equally to all fighters. A failed grapple/ultimate does not leave target attached or protected indefinitely.

## 12. TypeScript authoring shape and example

Use the canonical Move/Hit/RouteEdge contract in the shared audit. Millisecond fields in the original design are adapter inputs, not a reason to rewrite engine. IDs are scoped to fighter, aliases resolved before registry. Body regions and limb variants reference existing rig names.

```ts
const ironJab: Move = {
  id: "M01", fighter: "mountain", name: "Iron Jab", category: "normal",
  animationKey: "mountain.ironJab", startupF: 7, activeF: 2,
  recoveryF: 15, state: "ground",
  hits: [{ from: 0, to: 1, damage: 42, rangeH: .74,
    knockbackH: .10, stunF: 18, effect: "flinch",
    height: "high", limb: "leadFist" }]
};
const ironSweepFollowUp: RouteEdge = {
  from: "M23", button: "punch", direction: "neutral", to: "M24",
  condition: "sweepFall", bufferF: 6, minRecoveryF: 2
};
// M34 brace and M36 capture/release use optional shared state abilities;
// no special-case damage callbacks in React or the animation renderer.
```

## 13. Builder instructions and acceptance tests

1. Inspect existing Mountain art, rig, animation library, control resolver and state machine before integration. Keep appearance, original character weight and game architecture. Register canonical IDs once, route labels/aliases separately.
2. Implement M01→M03→M02 hand variants, M16A→M03→M16B, M08→M09→M13, M20A→M09→M11, route context and directional enders; test facing mirroring and repeated presses. Do not keep duplicate M12/M23 damage.
3. Check every direction/action, attack priority, unsupported S slots, meter/ultimate gate and no neutral S. Dash M25 contact never stacks with M26/M27. Verify early cancel caps and late startup refusal.
4. Animate planted weight, punch extension, torso spin, kick chambers, pounce/jump landing and sash. If no existing move animation fits, report placeholder explicitly; do not silently reuse another fighter's authored pose.
5. Test sweep token, target out of range, block/miss/expiry, down/protected targets, wall collision, launch gravity and no airborne reset.
6. Test M34 before/during/after window, first eligible strike vs second, low, rear, throw; no permanent armor. Test M36 valid/invalid capture, interruption, stage edge, release, block behavior where supported, one slam. Report missing grapple dependency.
7. Test M37 opening miss/block, intermediate range loss, successful/failed final capture, interruption and resource spend. Confirm shared clocks and no target snapping.
8. Tune Mountain against Tiger's pressure, Crane's air and Shadow's retreat. Preserve higher individual power and recovery commitment. Report actual frame/damage outcomes before altering values.
9. Deliver per-move implementation status, missing animations, test results and balance changes. No claim of playtest success from this document alone.

