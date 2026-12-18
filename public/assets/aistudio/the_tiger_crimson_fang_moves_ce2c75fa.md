# THE TIGER — CRIMSON FANG
## Complete Combat Move Specification

**Stack:** TypeScript • React 19 • Tailwind CSS v4 • Vite  
**Status:** Original fighter design, implementation-ready starting values; not yet playtested.  
**Scope:** Tiger only. Keep Mountain, Crane, Shadow, existing character selection and the current engine unchanged during Tiger’s implementation pass. The accompanying final audit defines common resolver conventions; adapt them to the actual code.

## 1. Character identity and combat philosophy

**Role:** Explosive close-range rushdown. Tiger gains ground through short committed bursts, alternates punches and kicks, and uses pounces to force a reaction. He wins by entering striking range, predicting a retreat or a jump, and converting a clean opening into a short, hard-hitting string.

- **Strengths:** Strong advancing attacks, body-to-head combinations, fast close-range conversion, forceful kick finishers and aggressive gap closing.
- **Weaknesses:** Committed forward momentum, limited retreat options, no automatic defensive counter, punishable on blocked or missed lunges, less range and stopping power than Mountain at equal commitment.
- **Contrast:** Mountain owns weight, defensive bracing and single-hit displacement; Tiger owns short bursts and continued forward pressure. Crane attacks through graceful aerial transitions; Tiger leaps in a direct compact pounce and lands with weight. Shadow moves in and out of danger; Tiger wants to stay in.
- **Silhouette:** Preserve the established stickman, proportions, colours and waist sash. If rig spacing needs adjustment, use compact athletic posture, slightly wider shoulders and a forward-set stance rather than Mountain's thick torso. No new upper-body clothing, realistic anatomy, claws, weapons or animal transformation. Sash trails a burst, catches up on braking and settles during recovery. Do not resize existing design assets without approval.
- **Stance:** Bent knees, rear heel light, elbows tucked, lead hand forward. A strike begins from the planted foot/hip, not from an independently sliding fist.

## 2. Controls and move resolution

All directions are **relative to facing at action activation**: F = forward, B = back, U = up, D = down, UF = up-forward, DF = down-forward, UB = up-back, DB = down-back. N = neutral. On screen, right is F only when facing right.

| No action button | Movement |
|---|---|
| F / B | Walk forward / backward |
| U / D | Jump / crouch or low evade |
| UF / DF | Jump forward / forward roll |
| UB / DB | Backflip / backward roll |

P = Punch; K = Kick; Dash = existing Dash; S = Special. A new press (or an intentional buffered press) triggers an attack; holding P/K does not generate an infinite string. Repeated P or K means distinct presses. Resolve S+direction before normal attacks/movement; a Dash attack is a Dash chord or a late Dash cancel, not a second simultaneous animation.

- Use exact directional mappings below. Unmapped normal directions fall back to N for the same button only if grounded and otherwise eligible; directional Specials without a mapping do nothing, including neutral S. A mapped but illegal action does not turn into a different attack.
- Ground starters require grounded and actionable state unless explicitly marked airborne. UF attacks started on the ground contain their own takeoff; never begin independent movement-jump and attack animations together. If already airborne, only the stated airborne variant may enter, once per jump, while airborne outside attack/recovery.
- Sample direction at action activation (or store the facing-relative direction at buffer capture). Lock facing for startup, active and recovery; mirror local root/limb motion and hitboxes. No mid-attack auto-turns. Re-evaluate facing when returning to idle/locomotion.
- Neutral strings take priority over neutral starters only inside the relevant chain window. A deliberate direction selects an explicitly permitted directional branch; it does not reset the string limit.
- A maximum 6-frame input buffer (excluding hit stop) holds the latest legal candidate per fighter. Consume once. For ordinary strings, accept the next press from first active frame through recovery frame 6; a confirmed hit can begin the next move after the last active frame plus 2 recovery frames. The listed non-hit branches must wait normal recovery. On whiff/block, no early cancel or automatic conversion. Discard a buffered illegal follow-up rather than launching a random starter.
- Dash without direction defaults forward. Dash+P/K with no direction defaults forward. Use exact F/B dash mappings below; other Dash directions use the already established movement if supported, with no damaging attack assigned. S always wins over a simultaneous P/K; Tiger has no Dash+S move (resolve mapped S+direction only).

## 3. Timing and tuning conventions

Target a fixed 60-Hz simulation (frame = 16.67 ms). This is a tuning proposal, not a claim about the existing game. If the engine already uses milliseconds, convert once at the data adapter; never advance combat by React render cadence.

- Values assume **1,000 max HP**. Damage is per contact, not a percentage; scale all values uniformly to the actual maximum HP. Ranges and distances use **H**, the shared stage-space reference standing rig height, not each fighter's individual height. Rng is the maximum root-to-root separation at impact; actual limb hitbox/hurtbox overlap is also required. Zero values on locomotion mean no attack.
- S/A/R = startup, active span and recovery in simulation frames. Attack begins on frame 0; active starts at S and ends before S+A. Unless stated otherwise, one contact per activation. Active spans may contain disjoint hit windows. HS = unblocked hit-stun frames; KB = nominal horizontal knockback distance in H over that reaction (not instant position change). KD and launch override ordinary stun using §12. Guard/blocked reaction is in §12, if the existing game has a guard.
- L = low, M = mid/body, Hh = high/head, Air = airborne-capable contact. These are geometry bands; do not invent an overhead/low-block mechanic if it does not already exist.
- All attacks unarmored and interruptible before impact unless clearly described otherwise. No hidden invulnerability. All damaging entries below are blockable if an existing guard permits, except no guard override is introduced. T21 and other low strikes must not hit an airborne hurtbox that is clear of their arc.
- Walking baseline proposed relative to Mountain speed = 1.00: F 1.20, B 1.08; forward dash covers 0.72H in 13 travel frames (plus startup/recovery), backward dash 0.53H in 11. Tune against existing physics; no per-frame teleport.

## 4. Basic punches and kicks

| ID | Move / input | Animation and target | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| T01 | Fang Jab — N+P | Lead straight to face/upper chest; rear guard stays up; retract promptly. Hh | 28 | 5/2/10 | .69 | .06 | 13 flinch |
| T02 | Rib Ripper — P → P | Opposite-hand straight to ribs; rear hip drives forward, short step only. M | 38 | 6/3/13 | .70 | .09 | 17 stagger |
| T03 | Crimson Hook — P ×3 | Lead hook to jaw; pivot on lead foot, arc across front, recover with guard. Hh | 52 | 9/3/20 | .75 | .29 | 23 heavy stagger |
| T04 | Clawing Front Kick — N+K | Lead knee snaps up, ball of foot extends to abdomen, retract before footfall. M | 40 | 8/3/15 | .92 | .15 | 18 stagger |
| T05 | Maw Roundhouse — K → K | Opposite-leg compact roundhouse; support foot pivots, hip swings through ribs. M | 48 | 9/3/17 | .96 | .18 | 20 stagger |
| T06 | Crimson Axe — K ×3 | Lead-leg high chamber and descending heel arc down toward shoulder/chest; return to stance. Hh/M | 65 | 13/4/25 | .85 | .38 | KD |

T02/T03/T05/T06 are **chain nodes**, not independent neutral starters. Lead/rear are anatomical role names within the rig, not world-left/right. Alternate limbs in each string, including mirrored facing. When a string ends, reset to stance; do not repeatedly emit the finisher by holding the button. Chain root movement: T02 .10H, T03 .06H, T05 .08H, T06 .04H; all along locked F, distributed over startup/active with a planted-foot transfer. T01/T04 stay nearly planted.

## 5. Directional punches

| ID | Input / move | Execution and use | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| T07 | F+P — Prowling Cross | Step .21H then rear straight at sternum; entry rather than automatic barrage. M | 43 | 8/3/15 | .78 | .12 | 18 stagger |
| T08 | U+P — Fang Uppercut | Dip briefly, drive through legs and rear fist under chin; feet leave ground only by defined launch animation if needed. Hh/Air | 55 | 10/4/23 | .65 | .12 | Launch |
| T09 | D+P — Gut Fang | Low stance, short straight to midsection, return to crouch/stance. M | 30 | 6/3/12 | .59 | .07 | 14 flinch |
| T10 | B+P — Turning Fang | Half-turn torso into backfist across front; hips return to F, strike the target on locked-F side. Hh | 50 | 11/3/21 | .77 | .33 | 23 stagger |
| T11 | UF+P — Pouncing Knuckle | Crouch then short forward jump, drive fist ahead and land bent-kneed. Hh/Air | 49 | 12/5/19* | .78 | .24 | 21 stagger |
| T12 | UB+P — Recoiling Fang | Short grounded rear step .20H with lead-handed check-punch at a pursuer; no backflip while attacking. M | 29 | 7/3/14 | .68 | .12 | 15 flinch |

DF+P maps to T09 (low entry); DB+P maps to T12 (retreating check). Both are aliases, not additional animations. The above grounded movement modifiers explicitly override the corresponding movement-only roll or jump. T11 root airborne arc: approx .58H forward, peak .40H, 28-frame flight after takeoff on startup frame 5; actual gravity/collision governs. Its single optional air-start variant uses remaining velocity with 6/4/19* timing and no additional impulse, same attack ID. Air contact must occur before landing.

## 6. Directional kicks

| ID | Input / move | Execution and use | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| T13 | F+K — Tiger Knee | Advance .26H with rear knee to gut; tight close range; plant both feet afterward. M | 54 | 10/3/19 | .58 | .18 | 21 stagger |
| T14 | U+K — Rising Talon | Drive knee upward, extend a rising instep toward chin; anti-air arc, longer commitment than uppercut. Hh/Air | 61 | 12/4/23 | .82 | .15 | Launch |
| T15 | D+K — Ankle Check | Short shin-level kick with compact hip turn; not a sweep; stay planted. L | 32 | 7/3/13 | .84 | .08 | 15 flinch |
| T16 | B+K — Fang Wheel | Turn on support foot, thrust heel toward foe on locked-F side; recenter after rotation. M | 64 | 14/4/25 | 1.00 | .45 | 24 heavy stagger |
| T17 | UF+K — Leaping Tiger | Direct pounce with bent rear leg and leading foot out; powerful flying kick, retract before landing. M/Air | 62 | 13/5/24* | .94 | .42 | 25 stagger |
| T18 | UB+K — Recoil Heel | Short rear hop .25H, heel checks an advancing enemy, then land facing F. M/Air | 40 | 11/4/18* | .86 | .25 | 18 stagger |
| T19 | DB+K — Crouching Fang | Crouch backwards .10H then planted rising round kick toward torso; not a roll. M | 45 | 12/4/20 | .79 | .20 | 20 stagger |

DF+K is T21 sweep below. T17 ground arc approx .75H forward, peak .43H, 30-frame flight (takeoff startup frame 5). Optional air-start variant 7/4/24*, no new impulse, same ID. T18 rear hop nominal 18-frame flight with .14H peak; no air-start. *All airborne R values are minimum recovery **after landing or last active frame, whichever comes later**; no cancellation except explicit legal landing branch.

## 7. Punch and kick combinations (routes, not duplicate attacks)

| Route | Inputs | Move nodes and outcome | Confirm / constraint |
|---|---|---|---|
| T-P1 Fang Pressure | P, P, P | T01 → T02 → T03: quick entry, rib strike, hook ending in displacement | Each previous node hits to cancel; third ends string. |
| T-P2 Rising Predator | P, P, U+P | T01 → T02 → T08: adds a compact launcher instead of hook | Both hits confirm; T08 terminates. |
| T-P3 Prowl to Hook | F+P, P | T07 → T03: step cross into opposite-hand hook | T07 confirmed, target still within real reach; no autostep beyond T03 root motion. |
| T-P4 Body to Knee | D+P, F+K | T09 → T13: short body check into advancing knee | Hit-confirm; knee may be escaped if spacing/timing creates a gap. |
| T-K1 Crimson Wheel | K, K, K | T04 → T05 → T06: front kick, roundhouse, descending axe | Two confirms; axe visibly winds up. |
| T-K2 Rising Talon String | K, K, U+K | T04 → T05 → T14: rising finisher instead of axe | Hit confirm; launch ends route. |
| T-K3 Knee and Hook | F+K, P | T13 → T03: planted knee, lead hook | Close-range hit confirm; no forced reach. |
| T-K4 Pounce and Press | UF+K, P | T17 → T01: kick, land, then fast jab | Hit confirm retained until actual landing, press in last airborne phase or first 6 landing recovery frames, standard buffer expiry; earliest start landing + 6 frames, valid standing target; otherwise full recovery. May be an approach reset, not a guaranteed combo. |

Use only edges in this table plus §8 and §10; no general cancel to specials. No automatic multihit on F+P/F+K. T03/T06 are finishers and may be reused from a listed route, with limb selection consistent with the preceding strike. T13 reached from T-P4 terminates that route; it cannot unlock T-K3. Store route context and mark all final nodes terminal even if the same ID is a starter in another context. The combo routes inherit node timing/damage; do not assign extra damage or hitboxes to route labels. For a connected sequence, consume the buffer after the active span and minimum 2 recovery frames (except landing and sweep exceptions). If the target has recovered by the next impact, it can defend. A blocked or missed starter can be followed by a new attack only after normal recovery.

## 8. Sweep and grounded follow-up

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| T21 | DF+K — Predator Sweep | Drop centre of mass, support knee bends, extended leg hooks ankles in a single forward low arc; no spinning on an unsupported foot. Root advances .15H. L | 46 | 12/4/22 | .88 | .19 | Sweep KD |
| T22 | F+P after T21 hit — Pouncing Body Blow | Step .20H and deliver a short downward body punch into the still-falling target; stop above floor, recover upright. | 33 | 7/3/20 | .73 | .13 | KD continuation |

- T21 and T22 are ground-only. On T21 clean hit record a target-specific follow-up token; T22 is available only via an F+P press buffered during T21 active/recovery 0–6 and starts after 2 recovery frames. A normal F+P outside that token resolves T07.
- Target must still be in vulnerable falling state at both T22 activation and impact, with real hurtbox overlap, not airborne-juggling, fully grounded, getting up or invulnerable. No T22 on whiff/block, no step correction beyond .20H, no repeated downed hit.
- Sweep fall target window proposed 23 frames from impact (at least 10 usable frames after follow-up starts, allowing its startup). Then protect downed/get-up state. T22 does not reset the fall clock; it adds impact animation within remaining fall. Consume token once on attempted follow-up or expire it; no sweep-to-sweep loop.

## 9. Dash and movement attacks

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| T23 | F+Dash / N+Dash — Fang Rush | Low forward burst in two planted steps; .72H travel, no damaging shoulder. | 0 | 3/13/9 | 0 | 0 | — |
| T24 | Dash+P / F+Dash+P — Raking Cross | Burst .55H into compact straight strike, stop at opponent pushbox. M | 44 | 11/3/18 | .74 | .18 | 19 stagger |
| T25 | Dash+K / F+Dash+K — Charging Knee | Burst .49H then knee to body; more committed than normal T13. M | 60 | 14/4/24 | .61 | .30 | 24 heavy stagger |
| T26 | B+Dash — Tiger Break | Two quick backward steps, .53H; guard pose, no armor. | 0 | 3/11/12 | 0 | 0 | — |
| T27 | B+Dash+P — Snapback Cross | Retreat .25H, brake, plant rear foot and drive check punch toward F. M | 41 | 12/3/18 | .73 | .26 | 19 stagger |

- Direct chords start the attack once. For ordinary Dash T23, a late P or K press during travel frames 8–12 starts T24/T25. T26 accepts P during travel frames 7–10 into T27. These cancels discard unused dash travel; cap total root distance to .83H forward or .60H backward by reducing remaining attack motion, not speeding it up. Attack root movement is otherwise its stated distance.
- Dash hurtbox remains live. Obstacle or pushbox contact stops root travel; startup/active/recovery continue. Airborne Dash attacks are unavailable unless an existing engine mechanic already supports them (do not add air dash).
- No B+Dash+K damaging move; B+Dash alone remains available. Do not consume extra movement if an unsupported chord is entered. No automatic cancel from the dash attacks into a string.

## 10. Special moves — Special + direction

Common resource tuning: if an existing special meter is present, use it (ordinary special cost 25/100 normalized, ultimate 100/100). If resource absent, ordinary specials use a shared 120-frame cooldown from activation; do not create the ultimate via a secret button or silently give free ultimates. Wait for agreed meter/ultimate readiness. Spend on activation including block/whiff; no refund except invalid pre-activation. No special cancel loops.

| ID | Input / name | Execution and tactical purpose | Dmg* | S/A/R | Rng | KB | HS / effect |
|---|---|---|---:|---|---:|---:|---|
| T28 | S+F — Crimson Maul | Forward .38H burst into body cross, lead hook, and turning knee. Sustained pressure, not Mountain's shoulder ram. | 31+33+52 | 12/19/32 | .74 | .07/.09/.38 | 19/19/26 stagger |
| T29 | S+U — Rising Predator | Sink and spring into rising knee then short aerial forearm; small hop, not multi-spin Crane. Anti-air/launcher. | 39+52 | 14/12/28* | .76 | .08/.18 | 17/Launch |
| T30 | S+D — Earth Fang | Low crouch and hard heel driven forward into the lead shin; single tight low impact. No ground shock or invulnerability. Root .10H. | 76 | 17/5/30 | .93 | .34 | KD |
| T31 | S+B — Bloodline Break | Step back .30H, then plant and thrust a long side kick toward F; designed to stop chase, not absorb a hit or parry. | 73 | 18/4/30 | 1.03 | .47 | 27 stagger |
| T32 | S+UF — Tiger Pounce | Visible compressed crouch then direct airborne double-foot thrust (one contact); recover legs under body before landing. | 94 | 19/6/32* | 1.02 | .60 | KD |
| T33 | S+DF — Ripping Charge | Low advancing body hook then upward knee; root .46H; can pass under high hitbox only if geometry clears it. | 37+61 | 13/12/29 | .67 | .08/.36 | 18/26 stagger |

*Damage per impact; active span offsets are zero-based, inclusive:
- T28: 0–2 cross, 8–10 hook, 16–18 knee. Only advance to later impact phases on previous clean hit **or block**, never whiff; after a whiff end the sequence into full recovery. Block does not guarantee next contact, and attacker remains vulnerable.
- T29: 0–2 knee, 9–11 forearm. Second only on first hit; first causes ordinary stagger, second launches. Hop begins startup frame 8; .22H forward, peak .27H, 22-frame flight. No additional air impulse; if grounded early, disable air-only contact.
- T33: 0–3 hook, 9–11 knee. Second only on first hit; whiff/block → recovery.
- T32 launch trajectory approx .95H forward, peak .46H, 32-frame flight after takeoff on startup frame 10. T32 ground-start only; no flying special re-jump. T29/T32 recovery begins after landing or final contact, whichever later.
- Intermediate hits do not move the opponent beyond measured range; travel uses existing authored trajectory, not range assistance. If a later phase is suppressed, transition into full listed recovery once the failed phase ends.
- Unmapped S+UB / S+DB / neutral S: no attack; let existing movement continue if actionable. On S+F with ultimate-ready + eligibility use T34 before T28; if not eligible, resolve T28 normally (explicit HUD readiness indication recommended, not new UI in this pass).

## 11. Ultimate

### T34 — Crimson Fang Rampage
**Input:** S+F with full ultimate meter, grounded and actionable, opponent upright and vulnerable within .82H at activation.  
**Opening:** 18 startup frames, 4 active frames. Root advances at most .25H; opening impact must overlap within .82H. If block or whiff, no sequence; 44 recovery frames from failed opening. An interruption instead enters the common hit-reaction state.  
**Identity:** Rapid grounded body-head pressure finished with explosive knee and heel; no Mountain hoist/slam and no Crane aerial dance.

| Phase | Start after opening active starts | Active | Damage | Animation / result |
|---|---:|---:|---:|---|
| 1 | 0 | 4 | 42 | Short driving rear cross to ribs; confirmed opening starts sequence. |
| 2 | 8 | 3 | 35 | Lead hook; rotate from planted lead foot. |
| 3 | 16 | 3 | 40 | Rear roundhouse to torso; retract and replant. |
| 4 | 27 | 4 | 47 | Driving lead knee, opponent visibly recoils. |
| 5 | 40 | 5 | 76 | Heavy rear spinning heel to torso; .75H KB, hard KD. |

Base total 240 before scaling. All phases after 1 require previous clean hit, valid hurtbox and range (.74/.90/.58/1.00H respectively); no target snapping, freeze-lock or guaranteed recontact. Within ultimate, intermediate HS 19/18/22/24 and KB .05/.05/.06/.08H; modest authored root advances .06H for phases 2 and 4 only. Target may recover/escape if real contact fails. Each successful phase enables next; any miss/block/interrupt ends sequence into 44-frame recovery (interrupt instead enters the shared hit reaction, clearing pending move phases). Final hit ends into 44-frame recovery. Spend full meter at activation. No combo cancels, full invulnerability, forced camera relocation or guaranteed damage. Optional existing hit effects/camera may accent the last strike without desynchronizing simulation.

## 12. Combat physics, animation and hit reactions

- Use shared collision and animation rig. Draw stick limbs from bone positions; collision must follow animated striking hand, elbow, knee or foot capsule only during authored active windows. Torso/head/leg hurtboxes follow the rig; sash is visual only. Maintain one pushbox per fighter; no walking or dashing through opponent unless existing legal airborne crossing allows it.
- Plant support foot through straight strikes; use hip/shoulder rotation for hooks, kick chamber → extension → recoil, visible compression before leaps and knee-bent landing. On root collision stop root translation, never stretch limbs to force contact. Use current velocities for airborne starts and consistent gravity; keep floor contact and stage bounds.
- Lightweight hit stop proposal 3 frames, heavy/special 5, ultimate finisher 8; both actors pause animation/action clocks consistently, inputs still buffer; no repeated hits from paused active windows.
- HS is measured from contact after hit stop. Apply KB as decaying horizontal velocity over hit-stun through stage collision, not as a position assignment. At a wall, truncate displacement, never add bounce unless already implemented.
- Launch: T08/T14/T29 finisher use shared gravity with nominal peak .44/.52/.50H above contact and horizontal drift .18/.23/.22H; derive initial vertical velocity from gravity (v=sqrt(2*g*height)); landing enters KD unless existing air recovery rules differ. No second launcher in same airborne string; allow at most one additional aerial hit only if shared engine permits (Tiger has no listed aerial juggle cancel), then protected fall.
- KD from ordinary axe/low special/pounce: 18-frame vulnerable-animation fall (no follow-up token), 22 down, 18 get-up; cannot be hit by ordinary standing attacks in these states. T21 uses 23-frame token-enabled fall; ultimate final heavy fall 24 + 26 + 18. All durations are provisional; use shared state clocks. T22 continuation never extends recovery clock. No attacker-side infinite ground loop.
- If guard exists: blocked damage defaults zero (or existing common chip policy), block-stun proposed max(7, floor(.65*HS)), use HS proxy 22 for KD/launch; KB .5 of clean-hit KB. Do not launch, knock down or issue follow-up tokens on block. No early normal cancels on block; special multi-hit only as noted. On hit during startup, interrupt unarmored action; remove pending attack hitboxes and token edges.
- Proposed combo damage scaling by consecutive confirmed contacts in same uninterrupted combo: 100%, 90%, 80%, 70%, then 65% floor, shared across fighters. Reset once opponent regains actionable neutral state; do not apply separate scaling to route labels. Round each damage once. Simultaneous valid strikes use shared trade policy; no fighter-specific unfair priority.

## 13. TypeScript data contract (adapt, do not replace the existing API)

The move tables above are canonical authoring data; route IDs are metadata. Use a small shared representation, not a separate Tiger physics engine. All frames are integers; range and root distances are H units; animation keys may use existing project naming.

```ts
type FighterId = "mountain" | "crane" | "tiger" | "shadow";
type Dir = "neutral" | "forward" | "back" | "up" | "down"
  | "upForward" | "downForward" | "upBack" | "downBack";
type Button = "punch" | "kick" | "dash" | "special";
type Effect = "flinch" | "stagger" | "launch" | "knockdown" | "sweep" | "fallContinue";
type Hit = {
  from: number; to: number; // inclusive offsets from startup end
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
const tigerJab: Move = {
  id: "T01", fighter: "tiger", name: "Fang Jab", category: "normal",
  animationKey: "tiger.fangJab", startupF: 5, activeF: 2, recoveryF: 10,
  state: "ground", hits: [
    { from: 0, to: 1, damage: 28, rangeH: .69, knockbackH: .06,
      stunF: 13, effect: "flinch", height: "high", limb: "leadFist" }
  ]
};
const jabToRipper: RouteEdge = {
  from: "T01", button: "punch", direction: "neutral", to: "T02",
  condition: "hit", bufferF: 6, minRecoveryF: 2
};
```

Resolve input mapping and resource/ultimate selection in shared input logic, not React or animation callbacks. Multiple windows in hits are separate contact groups; a victim is struck at most once per group per activation. A group with multiple geometry bands still counts once. Landing, counter, fall token, dash-cancel and ultimate eligibility use shared state data. Mark missing animations as placeholders, never silently use Mountain moves with a new name.

## 14. Builder implementation checklist

1. Inspect existing engine, state transitions, input handlers, animation APIs and current Tiger rig. Map these data fields into compatible existing types. Do not rewrite the game or change UI.
2. Implement Tiger input table, directional aliases and ground/air eligibility. Register numbered nodes once, chain-only nodes excluded from starter lookup. T20 intentionally unused; IDs are local descriptive labels, not a legacy numbering mandate.
3. Author movement curves/animation poses for each node; verify sash lag and mirrored support-foot mechanics. Map hits to frames and rig capsules; prevent hits before contact or after recovery.
4. Implement only declared route edges, 6-frame buffer, hit confirmations and dash travel caps. Log suppressed branch reasons in development tools.
5. Test all directions facing left/right; idle/air, button held vs repeated press, simultaneous S/P/K, missing direction and invalid states. Confirm N+P/T01 vs subsequent T02/T03, N+K/T04 vs T05/T06; no automatic third strike.
6. Test sweep clean hit, block if supported, miss, protected ground, target range loss, delayed input and edge-of-stage collision. Check launch wall collision and no floor clipping.
7. Test pounce anti-air interruption, airborne starter once-per-jump, no midair extra jump, landing recovery; dash cancels never duplicate travel or strike.
8. Test special/ultimate meter/cooldown, opening miss/block, later hit loss, blocked T28 gaps, trades and recovery. Verify no forced target tracking, no endless launch/ground lock.
9. Balance in matchups with Mountain, Crane and Shadow using the audit baseline; measure startup, reach, actual frame advantage, whiff punish windows, damage per confirmed sequence and movement. Report proposed tuning changes rather than modifying other fighters.
10. Deliver a move-by-move status list: implemented/placeholder/unavailable, test results and balance concerns. Do not claim this document's numerical values are already tested.

