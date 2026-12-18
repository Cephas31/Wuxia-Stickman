# WUXIA STICKMAN FIGHTING GAME — FINAL FOUR-FIGHTER COMBAT AUDIT
## Design reconciliation, shared contract, balance and implementation acceptance — v1.0

**Scope:** The two supplied Mountain and Crane design references have been refined, and Tiger and Shadow have been retained from the earlier completed specifications with minor cross-document terminology alignment. This package is the final design handover, not a game implementation or tested release. Original source files outside this package are retained unchanged. No game code, screenshot assets, selection UI or rig was modified or inspected.

The four fighter Markdown files are the canonical per-fighter moves, animation descriptions and initial numeric targets. This audit defines the common engine contract and reconciled decisions. If the actual game engine already has a reliable equivalent system, adapt the data to it rather than replacing the architecture. Any actual numeric tuning changes should be documented and applied consistently.

## 1. Fighting identities and matchups

| Fighter | Primary role | Signature mechanics | Counterplay |
|---|---|---|---|
| Mountain — Iron Root | Grounded power | Committed shoulder rush, high individual force, one-hit brace, close-range slam | Exploit startup/recovery, whiffs, distance, unbraced lows and real grapple range |
| Crane — Silken Tempest | Aerial precision | Flowing fast combinations, jumping pressure, timed frontal deflection, diving heel | Anti-air, landing punish, deflection expiry, shorter per-hit power |
| Tiger — Crimson Fang | Explosive pressure | Advancing cross, knee, committed pounce, high-damage grounded finisher | Punish blocked/whiffed approach, keep range, retreat before entry |
| Shadow — Silent Reaper | Evasive technician | Compact checks, retreat/return, geometric low slip, spacing finisher | Pursue intelligently, use low/wide actual hits, corner pressure, punish low raw damage |

Shared jab/kick/uppercut/roll/sweep mechanics are intentional. Distinct bodies, authored motion, routes, speed, reach, impact, recovery and special effects provide identity. Do not copy a whole animation set across fighters and only rename it. Crane's female silhouette and Mountain's thick build remain established; all fighters remain stickmen with waist sashes, no elaborate upper-body clothing. Tiger does not inherit Mountain's absorption/throw, Shadow does not inherit Crane's deflection/aerial chain specialty.

## 2. Reconciled design decisions

### Mountain

| Earlier ambiguity | Final mapping and rationale |
|---|---|
| M01–M03/M14 and conflicting first two hits in M15/M17 | M01 lead jab → M03 rear hook → M02 lead cross; M15/M17 reuse exact prefix and choose uppercut/spin. Preserve earlier name and role with explicit limb variants; no duplicate neutral strings. |
| M04 Body Crusher and M06 Hammer lacking separate access for all named punches | D+P M04 remains; DF+P now M06 overhand on ground. No extra action or roll. |
| M16 / M20 advancing combos ambiguous automatic triples | F+P begins M16A, two additional confirmed P presses into M03 then M16B elbow. F+K begins M20A, confirmed K×2 into M09/M11 knee. Explicit route discriminator on shared M03/M09. |
| M18/M19 first kick nodes differed | Unified front kick/roundhouse then crushing heel or upward finisher; retains intended enders. |
| M12/M21/M23 same sweep | M23 sole registered sweep; M12 alias, M21 route name. M24 P is only linked fall follow-up. Conflicting rising front kick not a second free attack. |
| M22 aerial duplicate | Single Mountain's Flight node; separate M38 flying punch. |
| Directional kick and reversal names | M10 side/back heel, M39 rising, M40 low, M41 reverse, M42 rising dragon; actual locked-F arcs, no automatic facing flip. |
| M25 Dash charge + M26/M27 risk double damage | M25 retained damaging shoulder. Chords choose their attack, optional late startup cancel before M25 active; shared travel caps. |
| M30 Dash+S vs M31/M35/M37 | M30 Crushing Rush retained as M31 power-drive identity/ultimate phase, not a competing starter. S+F M31 or eligible M37. No directionless Special or S+P. |
| M35 Iron Barrage overlapping forward special | Assign S+UF grounded alternating barrage (explicit previously unused slot). |
| M34 Iron Fortress | 9f brace, first suitable frontal impact reduced; no universal armor. |
| M36 and M37 close-grapple dependency | Explicit capture, release, failure and real range; require supported grapple functionality. A missing dependency disables action rather than faking physics. |

### Crane

| Earlier ambiguity | Final mapping and rationale |
|---|---|
| C02/C03/C20, C11/C12/C25 duplicate strings | Convert C02/C03/C11/C12 into atomic second/third nodes; C20/C25 route labels. |
| C04 jab/elbow vs C22 | One bounded two-contact C04; C22 conditional final straight. |
| C05/C21, C07/C23 | Direct references to existing atomic attacks, chaining only on hit. |
| C08/C24, C17/C28, C16/C29 air/ground ambiguity | Confirmed landing branches only; earliest landing +6f. No hidden new airborne cancel. |
| C26/C29 F+K missing starter | C26A supplies real light advancing front kick. |
| C18/C30/C27/C31 duplicate sweep/follow-up | C18 canonical sweep, C30 alias, C31 linked U+K rise; C27 route. No relaunch/refresh fall. |
| C36 “sidestep” implies depth | C36U real hop and C36D low slip, within 2D stage. |
| C42 deflection unspecified | One bounded qualifying frontal event; real palm after cue, no auto damage or full immunity. |
| C39/C45 S+F and leap-over | Ultimate priority if eligible; actual gravity and legal crossing; phase-facing change only at explicit crossing milestone. |

### Tiger and Shadow

Both completed designs retain their move IDs, values, tactical identities and routes. The intentional T20 gap is not a missing move. Tiger has 33 registered nodes; Shadow 36. Tiger sweep follow-up F+P, Shadow B+P; Mountain P and Crane U+K. All four use identical four action controls; their follow-up choices are explicit, not new modes. Tiger S+B spacing side kick, Shadow S+B retreat-return palm: both live hurtboxes, no reactive parry. Unmapped slots intentional.

## 3. Canonical input resolver

Directions N, F, B, U, D, UF, DF, UB, DB correspond to neutral, forward, back, up, down, upForward, downForward, upBack, downBack. Resolve physical horizontal sign × logical facing; vertical unaffected. Retain diagonal when supported by input layer. Physical right is not always forward. Source terms up-right etc. become facing-relative UF etc. at action-map level.

| Direction | Movement only | P/K/S when selected |
|---|---|---|
| F/B | Walk toward/away | Exact advancing/reversal/retreat attack or special |
| U/D | Jump/crouch | Exact rising/low or body attack/special |
| UF/DF | Forward jump/forward roll | Exact flying/low attack, sweep DF+K, mapped special |
| UB/DB | Backflip/backward roll | Exact retreat/reversal, mapped special |
| N | Idle | Neutral P/K, default F Dash, no special |

**Priority per simulation tick**
1. State/resource eligibility and active action restrictions; collect one candidate. Action button edges only; direction holds locomotion.
2. S+exact mapped direction (eligible S+F ultimate first); otherwise ordinary mapped special. Unsupported S or illegal state does not choose P/K beneath it. Ultimate unavailable/outside eligibility → ordinary F special if otherwise legal.
3. Exact Dash+P/K chord or permitted dash cancel. N defaults F. Unsupported chord ignored; Dash alone may use existing movement when explicitly allowed. For P+K simultaneous without S, P priority; no simultaneous full attacks.
4. Valid linked sweep token or declared chain edge, then independent normal starter only if actionable. Chain context matters when different routes reuse same node (Mountain M03/M09, Crane C02/C11/C04). A failed or expired buffer during locked action is discarded, not turned into unintended neutral starter.
5. Dash movement/action, then ordinary direction. Attack root motion replaces locomotion during attack; no second independent movement.
6. Direction is stored relative to facing at capture; logical facing locked through action. Real aerial cross only where current physics supports it; Crane ultimate has explicit phase boundary, not global auto-turn.

**Input buffer:** latest legal button press valid 6 simulation frames excluding hit stop. Consume once. Normal chain acceptance first active through recovery 6, transition no earlier than active end +2 recovery on confirmed hit. Buffer must still exist when transition starts. Landing edges can retain confirmation until actual landing but latest input still expires normally; earliest start landing +6. Dash cancels use exact late travel/startup windows. Whiff and block do not permit early normal cancels. No queue accumulation or hidden animation/state cancel. If engine uses touch timing/chord detection, a maximum 2-frame chord collection is acceptable when necessary, but do not delay all attacks for no reason.

## 4. Shared authoring contract

Use one adapter and one registry architecture, not four separate collision systems. Existing engine types can be retained. These are the agreed data semantics; identifiers in individual files are local authoring labels. In Markdown examples, Move and RouteEdge mean the following types. Where needed for specific abilities, optional fields below extend the common shape; samples in Tiger/Shadow illustrate the core subset.

```ts
type FighterId = "mountain" | "crane" | "tiger" | "shadow";
type Dir = "neutral" | "forward" | "back" | "up" | "down" |
  "upForward" | "downForward" | "upBack" | "downBack";
type Button = "punch" | "kick" | "dash" | "special";
type Effect = "flinch" | "stagger" | "launch" | "knockdown" |
  "sweep" | "fallContinue";
type Hit = {
  from: number; to: number; // inclusive active-span offsets
  damage: number; rangeH: number; knockbackH: number; stunF: number;
  effect: Effect; height: "low" | "mid" | "high" | "air"; limb: string;
  continueOn?: "hit" | "hitOrBlock"; // gate on the preceding contact
  // Optional non-damage state event for supported grapple actions:
  event?: "grappleCapture" | "grappleSlam";
};
type Move = {
  id: string; fighter: FighterId; name: string;
  category: "normal" | "directional" | "sweep" | "dash" | "special" | "ultimate";
  animationKey: string; startupF: number; activeF: number; recoveryF: number;
  hits: Hit[]; state: "ground" | "air" | "groundOrAir";
  rootMotionKey?: string; landingRecovery?: boolean;
  cost?: number; tokenRequired?: "sweepFall"; tokenGranted?: "sweepFall";
  launchPeakH?: number; airVariant?: { startupF: number; activeF: number };
  abilityKey?: "brace" | "deflect" | "grapple"; // bounded ability profile, not a global flag
  ultimate?: boolean;
};
type RouteEdge = {
  from: string; button: Button; direction: Dir; to: string;
  condition: "hit" | "sweepFall" | "dashLate" | "landingHit";
  bufferF: number; minRecoveryF: number;
  // Needed only when an atomic second node appears in two named routes.
  routeContext?: string; nextRouteContext?: string; terminal?: boolean;
  limbVariant?: "lead" | "rear";
};
type Starter = {
  fighter: FighterId; button: Button; direction: Dir;
  moveId: string; modifier?: Button; // existing Dash chord only
};
```

- Input mapping is separate from move data; aliases and named combo routes are not registered hit-generating moves. Starter keys unique per context. Chain nodes excluded from normal starter lookup. Fighter-scoped IDs; no global old 60-ID assumption.
- 60 Hz target fixed step; if actual engine uses ms, round conversion once and preserve nonzero phases ≥1 frame. Startup frames [0,S), active [S,S+A), recovery after active or physical landing when indicated. Individual active groups are inclusive offsets inside A; gaps no hitbox. Movement-only actions empty hit array. For non-stagger reaction use stunF=0 or shared proxy for block; launch/fall clocks govern. For geometry spanning two bands, use multiple capsules in same group, not separate damage.
- Resolve conditional groups after previous real hit/block/whiff. Stage and target checks apply at each contact. Ability profiles contain bounded event windows and phases in specs (M34, C42, M36/M37); do not hardcode hidden whole-fighter immunity. Counter window is non-damaging; only conditional palm phase has damage. Capture event non-damaging; slam event uses linked target and one damage contact.
- Root curves referenced separately from animation; sample in locked-facing local coordinates, no tracking target. Air-start profile clips air-only groups to remaining actual airtime. If variant active duration differs, single hit spans variant active range; no extra group. Use shared velocity for leap and knockback. Per-move route context and limb variant resolved before animation.
- Ultimate phases: M37 S24/A73/R48 (capture event in span); C45 S14/A60/R40 landing gated; T34 S18/A45/R44; SH36 S15/A39/R38. Opening and subsequent groups require actual range; miss/block aborts into full recovery after failed group, interruption into shared reaction; clear stale damage. C45 legal crossing only at explicit boundary. Full meter spent once.
- Animation keys are examples, not verified assets. Connect registry to existing project names; missing animations clearly reported. No React damage callbacks or renderer frame-counter combat. Move actual simulation to common fixed timestep only if required, using current engine rather than replacing it wholesale.

## 5. Shared combat state and physics decisions

| Topic | Common rule |
|---|---|
| Ground/air | Ground starters actionable; only declared air-start once per jump using actual velocity. No double jump/air Dash introduced. Landing ends air-only hitboxes. |
| Collision | Real limb/hurtbox overlap and range threshold; body/leg/head follow rig; sash decorative. Ground pushboxes and stage limits; no Z-plane or target snap. |
| Hit ledger | One valid contact per activation + group + victim, including during hit-stop. Multi-hit windows separated explicitly. Resolve simultaneous trade snapshot or existing common deterministic rule, not fighter priority. |
| Hit stop | 3f light, 5f heavy/special, 8f ultimate finisher as initial values; freeze action/reaction clock consistently; accept latest input but no buffer ageing during freeze. |
| Knockback | Integrate decaying v over stated reaction; KB nominal displacement H, not instantaneous root change. Boundaries truncate, no unsolicited bounce. Launch v follows shared gravity and peak; no repeat launcher in same airborne chain. |
| KD | Ordinary protected fall18/down22/get-up18; token sweep falling23/down22/get-up18; ultimate hard fall24/down26/get-up18. Only linked fall follow-up hits during sweep window, no other downed attacks. |
| Sweep token | Store attacker/victim/sweep activation/expiry/edge. Grant only clean sweep. Validate at start and impact, consume on attempt, clear on interruption/expiry; follow-up leaves original fall clock. |
| Guard | Existing guard only; if absent no new guard button. Proposed zero or existing common chip, block-stun max(7,floor(.65×HS)), proxy22 for launch/KD; half KB, no token/launch/KD on block. Grapple guard exception only if existing throws support it. |
| Mobility | Authored motion, real collision and braking. No teleport, forced track, invisible sidestep or globally invulnerable evasion. M34 brace and C42 deflect narrowly bounded only. |
| Resources | Existing meter hooks preferred; 25/100 ordinary and 100/100 ultimate normalized. Meter absent → common ordinary special cooldown 120f per fighter, no free ultimate. Invalid self/insufficient resource no activation; valid attempt spends even failed grapple/whiff. |
| Scaling | Consecutive confirmed damaging contacts within uninterrupted combo: 100/90/80/70/65% floor. Math.round positive damage per contact; non-damage capture not counted. Reset when opponent is actionable neutral. No supplemental route damage. |
| Recovery | Whiff/block full move recovery unless explicit multigroup policy; interruption shared hit reaction overrides current action, clears active groups/root override and invalid buffers. No stun padding to force route hits. |

Use actual project scale. H is one shared stage-space reference height; do not independently scale reach using each fighter's visual height. Normalize damage proportionally to actual max HP only once. Source timing values are recommended design targets and not measured game facts.

## 6. Cross-fighter quantitative baseline

| Metric | Mountain | Crane | Tiger | Shadow |
|---|---:|---:|---:|---:|
| Neutral P damage | 42 | 25 | 28 | 23 |
| Neutral P S/R (f) | 7/15 | 4/9 | 5/10 | 4/9 |
| Neutral K damage | 53 | 36 | 40 | 33 |
| Neutral K S/R (f) | 10/20 | 7/12 | 8/15 | 7/12 |
| Third neutral P dmg | 72 | 44 | 52 | 38 |
| Third neutral K dmg | 84 | 54 | 65 | 48 |
| Sweep dmg | 55 | 40 | 46 | 37 |
| Sweep follow-up dmg | 42 | 29 | 33 | 24 |
| Forward/B walk (relative) | 1.00/1.00 | 1.30/1.22 | 1.20/1.08 | 1.28/1.40 |
| Forward/B Dash travel H | .64/.45 (charge) | .70/.67 | .72/.53 | .66/.83 |
| Forward special raw damage | 118 | 104 | 116 | 77 |
| Ultimate raw total | 270 | 225 | 240 | 198 |

Mountain highest individual power and longest commitment. Crane fastest aerial and fluid combinations; Tiger largest advancing burst pressure and stronger multi-hit finishers; Shadow fastest ground retreat, lower raw reward. Walk multipliers, dash distance, recovery and actual reach all affect mobility. Shadow and Crane may have similar jab startup; Crane's superiority should be aerial path/combination flow, not universal speed. Mountain charge damage compared with other movement-only dashes requires explicit longer commitment and no double-dash hit.

| Sequence | Mountain raw/scaled | Crane raw/scaled | Tiger raw/scaled | Shadow raw/scaled |
|---|---:|---:|---:|---:|
| Neutral P×3 | 167 / 148 | 101 / 89 | 118 / 104 | 92 / 81 |
| Neutral K×3 | 201 / 178 | 134 / 119 | 153 / 135 | 119 / 105 |
| Sweep + follow-up | 97 / 93 | 69 / 66 | 79 / 76 | 61 / 59 |
| S+F ordinary | 118 / 118 | 104 / 91 | 116 / 103 | 77 / 73 |
| Ultimate (all phases) | 270 / 213 | 225 / 171 | 240 / 188 | 198 / 154 |

Scaled examples use proposed common positive-damage rounding and uninterrupted contact; no row guarantees a true combo or damage per second. C45 final diving heel may allow actionable defender before impact due to flight; M37 final grapple may fail if spacing is invalid. Then actual total is lower, scaling may reset if recovered. Do not pad defender stun or snap the victim to make examples true.

Ground first-frame advantage ≈ HS−(remaining active frames+R): Mountain M01 ≈18−(1+15)=+2; Crane C01 ≈12−(1+9)=+2; Tiger T01 ≈13−(1+10)=+2; Shadow SH01 ≈12−(1+9)=+2. This intentionally gives similar ordinary jab advantage while Mountain pays more startup/recovery; actual contact timing and root geometry affect outcome. Normal cancel timing may create defendable gaps (e.g. Shadow SH09→SH17) and aerial follow-ups can be resets. Measure both hit and block advantage in actual engine, no guarantee from raw numbers.

## 7. Shared engine responsibilities and integration sequence

| Layer | Responsibility |
|---|---|
| Fighter registry | Move/route/alias data, input map, animation keys and tuning |
| Input resolver | Relative input, priority, resource state, legal buffer/edge |
| Combat state | Startup/active/recovery, interruption, ability windows, tokens and contact ledger |
| Movement/physics | Root curves, gravity, velocity, stage bounds/pushboxes |
| Collision | Rig-aligned geometry, target eligibility, hit/block/trades |
| Animation | Pose sampling and sash, motion/reaction rendering; no damage callback |
| React 19/Tailwind v4/Vite | Existing UI controls and state display; not combat tick scheduling/build redesign |

Implementation sequence:
1. Inspect actual TypeScript files and existing animation/physics/input APIs. Confirm existing health, meter, guard, deflection and grapple capabilities. No guessed folder structure or rewriting stack.
2. Create thin data adapter and registry validation; reconcile alias/route mapping against actual current assets. Preserve old reference artifacts outside package; use these four final docs for integration.
3. Implement/test Mountain and Crane refinements incrementally, retaining existing visual identity. If grapple or deflect absent, isolate dependency; report unsupported moves rather than silently faking mechanic.
4. Implement Tiger and then Shadow from their own specs, reuse shared mechanics. Verify exact input mapping and each move timing/animation; label placeholders.
5. Regression-test all four, tune based on measured results. Keep side/AI player selection slide interface unchanged during combat. If selection addressed later use established stickman assets, player slide, separate AI slide and versus presentation, no realistic/AI Wuxia portraits.

## 8. Required tests and acceptance gates

**Data checks:** unique IDs scoped per fighter, aliases resolve once, every route endpoint exists, route contexts/terminal edges defined, exact starter maps no accidental duplicates, integer nonnegative frame values, active groups inside span, movement-only no hit, resource gates/target state specified, animation keys valid/placeholder noted. T20 gap and route ID aliases intentional.

**Input/state checks:** facing both ways, every mapped direction, neutral/unsupported special, repeated press vs held, simultaneous buttons, illegal state, buffer expiry, dash late windows and caps, no duplicated movement, protected down and get-up, actual collision and no invisible teleport. Hit at first/last active frame; hit-stop cannot duplicate damage. Verify interruption clears stale route/ability and attack boxes.

**Fighter-specific checks:**
- Mountain: M25 dash-to-attack prevents shoulder double hit; M34 single suitable strike only, low/rear/second interrupt; grapple range/failure/abort/release and ultimate final capture. M35 four alternating strikes, new S+UF mapping.
- Crane: C04 two groups gated hit, C18 token, C26A ground starter, C36U/D physical geometry; C42 single deflect then real palm; C45 actual leap and possible failed final contact; no automatic air cancel.
- Tiger: pressure paths, knee range, pounce anti-air, stagger/axe KD, sweep F+P token, T28 hit-or-block gates not immunity, ultimate only on confirmed groups.
- Shadow: actual retreat/return curve, corner vulnerability, low slip geometry, sweep B+P token, no reactive parry and no teleports. Ground exit distinct from Crane.

**Matchup tests** (repeat both facing and both corners, open/mid/close range; inputs and AI obey same rules):
- Mountain vs Crane: anti-air coverage vs air entry; no universal counter.
- Mountain vs Tiger: shoulder/brace cannot erase all pressure, Tiger punished after miss.
- Mountain vs Shadow: pursuit and corner pressure, no automatic tracking.
- Crane vs Tiger: leap collision/anti-air and landing punishment.
- Crane vs Shadow: aerial vs grounded identity, no off-plane evasion.
- Tiger vs Shadow: sustained pressure vs retreat, no infinite safe loop.

Use frame-step logs and debug hitboxes; measure first contact, startup/recovery, real block/hit advantage, true combo length, damage, spacing and wall behavior. Run 20+ repeatable encounters per matchup as first tuning sample, not definitive statistics. Adjust one variable family at a time. Verify actual character proportions, stance, foot planting, alternating limbs, sash lag, ground contact and mirroring. Deliver per-ID implementation status, missing assets/dependency, test outcomes and tuning changes.

**Final design decision:** all ambiguities identified in the earlier audit are resolved in this package at specification level. Technical dependencies and balance remain to be validated inside the actual game. No claim of implemented fighters or release-ready gameplay.

