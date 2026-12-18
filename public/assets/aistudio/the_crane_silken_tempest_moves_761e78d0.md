# THE CRANE — SILKEN TEMPEST
## Final Combat Move Specification — v1.0

**Stack:** TypeScript • React 19 • Tailwind CSS v4 • Vite  
**Status:** Finalized design reference; numerical tuning is provisional pending implementation and playtesting.  
**Scope:** Refines the supplied Crane specification without changing her established character design, role or signature attacks. Use the shared contract and final audit in this package. Adapt to the actual existing engine and animation assets.

## 1. Character identity

An agile female stickman fighter specializing in flowing precision, elegant aerial arcs, quick alternating strikes and timed deflection. Crane is the game's dedicated aerial/acrobatics fighter, not a recoloured Shadow: she sustains pressure through fast, fluid combinations and graceful jump transitions rather than constantly retreating.

- **Strengths:** very quick starters, strong aerial movement and reach, graceful alternating multi-hit strings, precise timed deflection and fast recovery on light actions.
- **Weaknesses:** lower per-hit force than Mountain/Tiger, vulnerable landing and missed heavy specials, no passive armor, less backward ground mobility than Shadow. Aerial pressure is punishable by actual anti-air collision.
- **Visual identity:** preserve her established feminine stickman silhouette, proportions, colours and waist sash. No extra upper-body clothing, realistic body rendering, character portrait or weapons. Stance narrow and light, lead toes ready to push off, hands compact. Flowing sash follows takeoff, spin, descent and recovery; visual only.
- **Movement target:** forward walk 1.30, backward 1.22 relative to Mountain baseline 1.00. Forward dash .70H, retreat .67H. Highest supported aerial arc/coverage among fighters, subject to current rig and shared gravity.

## 2. Controls, direction and timing

Facing-relative F forward, B back, U up, D down, UF up-forward, DF down-forward, UB up-back, DB down-back, N neutral. Direction alone: F/B walk, U jump, D crouch, UF forward jump, DF forward roll, UB backflip, DB backward roll. P Punch, K Kick, Dash, S Special.

- Attack button press overrides movement, not both at once. Direction sampled at activation or buffer capture relative to facing; lock through attack and recovery. Mirror root motion, animation/hitboxes correctly. No mid-spin auto-facing switch. One intentional press per attack; holding does not create a string.
- S+mapped direction wins over ordinary attacks and chords; ultimate eligible S+F wins over C39. No S alone, no S+P or separate combo button. Dash with N defaults F, Dash+P/K defaults F. Other exact Dash movement mappings below.
- Unmapped normal direction aliases N of same button only if grounded/actionable; mapped-but-illegal action does not fall back. Ground starters require grounded/actionable state. Only explicit C08/C17 air variants start from air, once per jump, inherit real velocity, no new impulse. C09/C16 contain own retreat animation; no simultaneous movement-only backflip.
- Buffer latest legal press 6 simulation frames excluding hit stop. For normal edges input accepted first active through recovery frame 6; confirmed hit allows next startup after last active plus 2 recovery frames, buffer must remain valid. No early normal cancel after miss/block. Sweep, Dash and landing branches have explicit exceptions. A directional edge wins only when declared from current node, otherwise no chain reset.
- Fixed 60 Hz / 16.67 ms per frame, reference 1,000 maximum HP, H shared standing reference rig height, not individual body height. Damage per impact, S/A/R startup/active span/recovery, Rng actual maximum root separation at impact plus geometry collision, KB nominal H displacement across reaction, HS hit-stun frames after hit stop. Low (L), mid (M), high (Hh), aerial-capable (Air) are geometry tags. No new height-block system. All attacks blockable and interruptible unless the explicit C42 deflection window qualifies.

## 3. Basic punches and kicks

| ID | Move / input | Animation and target | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| C01 | Crane Jab — N+P | Very quick lead straight to upper chest; retract guard, minimal weight shift. M | 25 | 4/2/9 | .66 | .05 | 12 flinch |
| C02 | Twin Wing Strike — P → P | Opposite-hand straight, slight shoulder reach and .04H step. M | 32 | 5/2/11 | .71 | .08 | 16 stagger |
| C03 | Feather Hook — P ×3 | Lead compact hook at head, rotate and return to guard, quick recoil. Hh | 44 | 8/3/17 | .73 | .23 | 20 stagger |
| C10 | Crane Front Kick — N+K | Lead knee chamber and quick front kick to torso, retract softly. M | 36 | 7/3/12 | .92 | .13 | 16 stagger |
| C11 | Twin Crane Kicks — K → K | Opposite leg swift torso kick, support foot pivots, smooth return. M | 44 | 8/3/15 | .95 | .14 | 19 stagger |
| C12 | Crescent Kick — K ×3 | Lead rising crescent kick toward face, visible anticipation and balance. Hh | 54 | 11/4/21 | .94 | .33 | 23 stagger |

C02/C03/C11/C12 are chain-only atomic strikes, not whole duplicate strings. Lead→rear→lead alternation. Neutral P/K starters never automatically play three hits. Same C02 and C11 can finish declared directional routes with anatomically opposite limb selection. C03 and C12 terminate their respective neutral strings; no auto target tracking. Planted attacks have negligible root motion except named step.

## 4. Directional punches

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| C04 | F+P — Wing Elbow | .19H advancing lead jab, then compact opposite elbow after clean opening. M | 21+36 | 7/10/16 | .68/.57 | .05/.20 | 15/19 stagger |
| C05 | U+P — Rising Crane | Compact dip then fast rising uppercut; power through legs and torso, feet grounded. Hh/Air | 45 | 8/3/19 | .64 | .12 | Launch |
| C06 | D+P — Feather Body Tap | Low crouch, short rear-hand punch toward abdomen, recover to stance. M | 27 | 5/3/11 | .58 | .06 | 13 flinch |
| C07 | B+P — Spinning Feather | 180° torso pivot into quick backfist toward locked-F opponent, rotate back. Hh | 46 | 11/3/19 | .77 | .31 | 21 stagger |
| C08 | UF+P — Flying Wing Punch | Forward jump, extended fist to upper body then graceful recoil and land. Hh/Air | 43 | 11/5/17* | .76 | .19 | 19 stagger |
| C09 | UB+P — Crane Palm | Rearward angle .21H with open palm toward pursuer; compact grounded retreat step. M | 31 | 8/3/13 | .68 | .18 | 16 flinch |

C04 active group offsets 0–2 jab and 7–9 elbow. Second contact only if group 1 clean hit; if block/whiff, abort after group 1 into full recovery. Use C04 as one two-contact action, never register additional jab/elbow attacks from same press. C22 follow-up requires final elbow confirm. Both DF+P and DB+P are unassigned and may use grounded neutral fallback; no implicit rolls. C08 ground takeoff at startup frame 4, .66H nominal forward travel, peak .48H, 32f flight. Air-start 6/4/17*, inherited velocity; no new jump. On landing or end of active, whichever later, begin R unless explicitly declared landing route. C08 ordinarily staggers; if existing common airborne-hit reaction produces protected landing KD, use it without extra stun. No vague “weak opponent” hidden health condition.

## 5. Directional kicks

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| C26A | F+K — Wingstep Kick | .19H light advancing step and front kick; distinct starter formerly missing in source. M | 39 | 8/3/14 | .93 | .14 | 18 stagger |
| C13 | U+K — Rising Feather Kick | Rising crescent leg toward chin, real support-foot pivot. Hh/Air | 52 | 10/4/21 | .85 | .16 | Launch |
| C14 | D+K — Low Feather Kick | Quick low shin/thigh check; light contact, no knockdown. L | 28 | 6/3/12 | .80 | .08 | 14 flinch |
| C15 | B+K — Crane Turning Kick | Turn on support foot and thrust heel forward through rotation, recenter. M | 56 | 13/4/23 | .99 | .40 | 23 stagger |
| C16 | UB+K — Rear Wing Kick | Rear hop .30H combined with backward-angled leading foot to head on locked-F side. Hh/Air | 42 | 10/4/16* | .89 | .23 | 18 stagger |
| C17 | UF+K — Flying Crane Kick | Fluid forward leap into high extended kick, retract and land softly. Hh/Air | 55 | 12/5/20* | .98 | .30 | 22 stagger |
| C19 | DB+K — Crouching Crescent | Low retreat .09H then rise into extended face kick; not a roll. Hh | 44 | 11/4/19 | .87 | .21 | 20 stagger |

DF+K is C18 Wing Sweep below. C17 ground takeoff startup frame 4, nominal .79H forward, peak .55H, flight 35f; air-start 7/4/20*, inherit velocity. C16 rear hop .30H, peak .21H, 22f flight after startup frame 3; no air-start. *Landing recovery starts after landing or last active, whichever later. C26A uses a light stepping variation of the front-kick animation, not Tiger's knee. C19 and other grounded kick variants do not trigger independent roll/jump movement.

## 6. Punch and kick combos — route metadata

| Original route | Input | Atomic nodes / outcome | Eligibility |
|---|---|---|---|
| C20 Feather Rush | P,P,P | C01→C02→C03: fluid 3-strike string | Each previous hit confirms. |
| C21 Twin Wing Assault | P,P,U+P | C01→C02→C05: uppercut launches instead of hook | Confirm both; launcher ends route. |
| C22 Crane's Beak | F+P,P | C04→C02: jab/elbow into sharp straight | Final elbow confirms; choose opposite hand. |
| C23 Silken Crosswind | B+P,F+P | C07→C04: turning backfist into advancing elbow sequence | Real reach and hit confirm; gap may be defendable. |
| C24 Sky Piercer | UF+P,U+P | C08→C05: flying strike, land, uppercut | Hit confirm; landing +6f, target still eligible, no automatic aerial uppercut. |
| C25 Crane Dance | K,K,K | C10→C11→C12: two torso kicks, face kick | Confirm each, visible high wind-up. |
| C26 Wingstep Combo | F+K,K | C26A→C11: advancing kick and opposite leg | Confirm first; second uses real range. |
| C27 Sweep to Sky | DF+K,U+K | C18→C31: sweep and timed rising kick | One confirmed falling-target token only. |
| C28 Aerial Feather Chain | UF+K,P | C17→C01: flying kick then landing jab | Hit confirm; landing +6f, target still eligible. |
| C29 Retreating Talon | UB+K,F+K | C16→C26A: rear face kick then forward step kick | Hit confirm; landing +6f and actual range. |

C04 reached from C23 terminates after elbow; C02 reached from C22 is a finisher, and C11 reached from C26 is a finisher. From C29, C26A is a terminal entry; no reset to its other route. C24/C28/C29 are landing branches, not forced true combos: store a hit-confirm flag until landing, accept desired follow-up press during last airborne phase or first 6 landing recovery frames, expire 6f buffer normally; earliest start landing recovery frame 6. If target is no longer valid, no follow-up and full R. These are intentionally grounded follow-ups, not a second mid-air attack mechanic. Each route uses the exact listed edges only; no global cancel or additional special/ultimate link.

## 7. Sweep and follow-up

| ID | Move / input | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| C18 | DF+K — Wing Sweep | Slide .12H forward, bend support knee and sweep low at ankles; rise in one fluid motion. L | 40 | 11/4/20 | .88 | .15 | Sweep KD |
| C31 | U+K on confirmed sweep — Feather Rise | Step .13H and deliver rising instep kick at still-falling target; no re-launch. | 29 | 7/3/18 | .80 | .14 | Fall continuation |

Original C30 is alias to C18, C27 route metadata. A clean sweep grants attacker/victim-linked token; U+K buffered during active/recovery 0–6 starts C31 after final active +2 recovery. Target vulnerable fall 23f from sweep contact. Require range, actual overlap and same target still falling at start and impact. No follow-up on miss/block, on protected down/get-up or upright target. C31's “rise” is a kick trajectory; it does not create a fresh launch or extend fall clock. Token consumed once on attempt/expiry. No repeating sweep loops. If illegal while still in sweep recovery discard buffer; later new legal U+K uses C13.

## 8. Dash and movement attacks

| ID | Move / input | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| C32 | F+Dash / N+Dash — Feather Dash | Light .70H forward burst, flowing short steps, brake cleanly. | 0 | 2/12/9 | 0 | 0 | — |
| C33 | F+Dash+P / Dash+P — Wingstep Jab | Dash .42H into quick straight, balanced stop. M | 33 | 9/3/13 | .72 | .13 | 16 stagger |
| C34 | F+Dash+K / Dash+K — Crane Dash Kick | Dash .43H then torso kick, plant and recover. M | 47 | 11/3/18 | .95 | .24 | 20 stagger |
| C35 | B+Dash — Feather Retreat | Fast .67H rearward step; live hurtboxes. | 0 | 2/12/10 | 0 | 0 | — |
| C36U | U+Dash — Crane Sidestep (hop) | Short lift/hop in stage plane, peak .19H, no horizontal lane change. | 0 | 3/20/11* | 0 | 0 | — |
| C36D | D+Dash — Crane Sidestep (low slip) | Lower torso and move .16H backward during travel; legs live. | 0 | 3/10/10 | 0 | 0 | — |
| C37 | UB+Dash — Backflip Escape | Continuous backward rotation .59H, peak .42H, nominal 30f flight. | 0 | 4/30/16* | 0 | 0 | — |
| C38 | DF+Dash — Rolling Entry | Low forward roll .51H, hands/toes follow arc; vulnerable to lows/throws. | 0 | 3/15/13 | 0 | 0 | — |

C36 becomes two exact movement variants to preserve U/D behavior in a strictly 2D plane; no depth sidestep. C36U takeoff after startup, C37 after startup; *R after landing/travel span, whichever later. Root trajectories use shared gravity and collision. C32 accepts P/K late travel frames 7–11 into C33/C34 (no additional hit); combined total F distance cap .82H, reduce remaining dash-attack travel rather than adding two dashes. C35 has no named back dash attack; B+Dash+P/K are unsupported. U/D/UB/DF Dash locomotion finishes recovery before attack. Other Dash directions use existing movement when supported; no new damaging move. Ground dash cannot start airborne. No full immunity or collision crossing on rolls/slips; all hurtboxes follow actual pose. No C33/C34 combo cancel unless later agreed.

## 9. Special moves — S + direction

Ordinary cost 25/100 normalized if common meter exists, else shared 120f cooldown from activation. Spend on activation including miss/block; invalid self state/no resource does not spend. No ultimate for free without agreed readiness. Specials cannot cancel indefinitely.

| ID | Input / move | Execution | Dmg | S/A/R | Rng | KB | HS/effect |
|---|---|---|---:|---|---:|---:|---|
| C39 | S+F — Silken Tempest | .32H advance with alternating palms and final fast turning kick. | 27+29+48 | 10/18/27 | .70/.73/.94 | .06/.08/.34 | 17/18/23 stagger |
| C40 | S+U — Heavenly Crane | Rising spinning kick, legs/hips rotate through upward arc; high launcher. Hh/Air | 72 | 13/5/27 | .90 | .20 | Launch |
| C41 | S+D — Featherstorm | Low dip .23H forward through real ducked pose, then clean sweeping kick. L | 63 | 15/4/26 | .91 | .24 | KD |
| C42 | S+B — Wing Guard Counter | Timed frontal deflection, then palm only if suitable impact caught. M | 55 conditional | 6/8/22 (+ counter phase) | .72 palm | .36 | 23 stagger |
| C43 | S+UF — Crosswind Strike | Graceful forward leap into high flying kick, strong aerial entry. Hh/Air | 79 | 15/5/27* | 1.00 | .39 | 25 stagger |
| C44 | S+DB — Returning Feather | Backward low roll .44H, rise with quick sweeping crescent counter-kick to torso/head. M/Hh | 67 | 18/4/27 | .94 | .35 | 23 stagger |

C39 active offsets 0–2 lead palm, 7–9 rear palm, 14–17 turning kick; each later group requires prior clean hit. Miss/block abort after failed group into full recovery; no automatic extra pressure on block. C40 planted rising arc, no independent jump or full body immunity. C41 low pose during startup frames 4–11, only geometrically clear high hits avoided, vulnerable to lows/throws; ordinary KD, no sweep token. C43 takeoff startup frame 5; approx .87H forward, peak .59H, 36f flight, ground-start only; R after landing or end active. C44 roll remains live, no pass-through pushbox and no automatic retaliatory trigger. Unmapped S+DF/S+UB/N no special; C45 takes priority over C39 when eligible.

### C42 — timed Wing Guard Counter

- Startup 6f, active deflection window 8f. Only first intersecting suitable frontal mid/head strike (from opponent on locked-F side) can trigger. Does not catch lows/throws/rear-origin hits or attacks outside actual deflection arc. No general immunity.
- On valid catch, suppress that single incoming damage and its reaction, briefly redirect attacking limb visually using existing reaction support, not forced enemy relocation. Apply a bounded 10f deflected-hit reaction to attacker (no damage). Spend no second meter. Close window immediately; enter distinct palm phase after 4f cue/startup, active 3f, real .72H overlap required. Palm damage 55, HS23, KB .36H. If opponent moved away or counter is interrupted, palm misses, no forced follow-through.
- Palm R=22f after active; if no catch, R=22f after original window. No extra deflection during palm/recovery; a later incoming hit interrupts normally. A caught initiating strike does not make whole multihit action or subsequent strikes harmless. If actual engine lacks shared deflect event, implement as scoped capability or report dependency; no hidden universal invulnerability.

## 10. Ultimate — C45 Thousand Feather Dance

**Activation:** S+F, full meter/readiness, grounded/actionable, upright vulnerable opponent within .76H. S=14f, opening active 3f; root advances .13H maximum. Opening must overlap within .76H; block/whiff abort into 40f recovery, interruption enters common reaction. Spend full meter once.

| Phase | Active offset | Window | Dmg | Animation / range / reaction |
|---|---:|---:|---:|---|
| 1 | 0 | 3 | 32 | Lead palm; .76H, HS18, KB .04 |
| 2 | 7 | 2 | 27 | Rear straight; .72H, HS17, KB .05 |
| 3 | 14 | 2 | 29 | Lead straight; .72H, HS18, KB .05 |
| 4 | 22 | 3 | 35 | Rear turning torso kick; .91H, HS20, KB .06 |
| 5 | 31 | 3 | 41 | Lead spinning kick; .93H, HS24, KB .06 |
| 6 | 55 | 5 | 61 | Leap over/near opponent, diving heel to upper body; .94H, KB .66, hard KD |

Raw total 225. Active span 60f with explicit gaps. Modest .05H forward transfer phases 2/4 only; no re-centering to opponent. After phase 5 confirm, leap at offset 35 with actual gravity, nominal .89H forward and peak .59H, approx 36f flight. Phase 6 heel contact during actual descent (offset55–59, subject to real grounded/air geometry and target state). Use stage collision throughout. If existing airborne crossing supports passing over opponent, resolve facing at a deliberately authored apex/landing-side transition before final active only when legally crossed, keeping input action locked. If crossing is blocked, complete same-side descent without teleport; contact only if actual reach. If phase 5 hit-stun expires before heel, opponent can evade/defend; do not add special victim lock. All intervening phases require previous clean hit; any block, whiff or loss of eligibility ends sequence and full recovery; interrupt uses shared reaction. End after landing or final window, whichever later, then 40f recovery. KD final hard fall 24f + down26 + get-up18. No forced camera reposition or damage before real contact. This retains original palm/punch/two-kick/leap/diving heel choreography.

## 11. Animation, combat physics and hit effects

- Animate light weight, foot/toe push-off, elegant chamber, rotation, real jump/descent, and soft but definite landing. Do not reuse Mountain's heavy strike timing. Sash follows arcs and hip movement; no collision. Track actual support foot. Air trajectories generated by common gravity, not snapped positions.
- Align actual rig capsules to attacking hand/foot during group windows only; head/body/leg hurtboxes follow pose, live on evasive moves. Root motion local to facing; pushboxes/bounds limit stage travel. No Z-axis side-step, target tracking or invented pass-through.
- Contact-ledger per activation/group/victim. Hit-stop proposal 3f light, 5f heavy/special, 8f ultimate finisher; pause both actors' action/stun clocks and allow one buffered press with unchanged expiry during freeze. Knockback is integrated decaying velocity, truncated at wall; no bonus wall damage or instantaneous shifts.
- Launchers C05/C13/C40 nominal peak .42/.51/.58H above contact and drift .18/.22/.25H; derive v from shared gravity. Fall into protected KD unless shared air recovery exists; no second launch in same airborne combo, at most one additional air contact under shared rules; no declared launcher cancel. Ordinary flying hit does not cause guaranteed instant KD.
- C41 KD uses protected fall18/down22/get-up18. C18 token fall23/down22/get-up18. C31 continuation never resets clock. Ultimate KD fall24/down26/get-up18. Downed/get-up state protected from ordinary attacks. No grounded hit loophole. C42 is only deflection, not new invulnerability for all specials.
- Common block if implemented: zero or shared chip, block-stun max(7,floor(.65*HS)), proxy22 for launch/KD; KB half; no launch/KD/sweep token on block. Normal chains cannot cancel early on block; C04/C39 abort conditional groups. Counter uses its own limited event only. Shared scaling 100/90/80/70/65% floor, round once, reset when defender actionable neutral. Same simultaneous-contact trade rule as other fighters.

## 12. TypeScript authoring shape and examples

Use the shared Move/Hit/RouteEdge contract from the final audit, not new fighter-specific physics. Milliseconds and earlier names from the original file are adapter inputs. Canonical starter maps separate from atomic nodes and route labels; C30 alias resolves to C18. C36U/D use unique movement IDs, zero hit groups.

```ts
const craneWingSweep: Move = {
  id: "C18", fighter: "crane", name: "Wing Sweep", category: "sweep",
  animationKey: "crane.wingSweep", startupF: 11, activeF: 4,
  recoveryF: 20, state: "ground", tokenGranted: "sweepFall",
  rootMotionKey: "crane.sweepStep",
  hits: [{ from: 0, to: 3, damage: 40, rangeH: .88,
    knockbackH: .15, stunF: 0, effect: "sweep", height: "low",
    limb: "sweepingLeg" }]
};
const craneSweepRise: RouteEdge = {
  from: "C18", button: "kick", direction: "up", to: "C31",
  condition: "sweepFall", bufferF: 6, minRecoveryF: 2
};
// C42 uses bounded shared deflect ability and conditional palm phase.
// C45 uses sequential groups plus authored jump and legal facing transition.
```

## 13. Builder instructions and test requirements

1. Inspect current Crane rig, visual silhouette, animations, input map and collision. Preserve established feminine stickman appearance, sash and flowing style. Map data into existing interfaces rather than replacing engine.
2. Register exact starter/dash/special inputs and aliases; neutral chain-only nodes excluded from starter lookup. C26A supplies missing F+K; C18/C30 one sweep. C04 groups and named routes must not double apply damage.
3. Test hand/leg alternation, route-specific terminal nodes, explicit hit-confirm nodes, blocked/whiff recovery, buffer lifetime, facing left/right. Confirm S+F resource priority, no neutral S, illegal state no fallback.
4. Validate real jump arcs for C08/C16/C17/C43, air-start limits, actual landing, anti-air, wall/floor collision. Landing edges C24/C28/C29 only eligible after landing+6, not automatic tracking. Test C36U hop and C36D low geometry without imaginary lanes.
5. Test C18 clean sweep vs block/miss, follow-up C31 valid/expired/invalid target, no re-launch or downed replay. Test C41 as ordinary KD not sweep token.
6. Check dash direct chord versus late cancel, travel cap; roll and backflip do not become untouchable. Test C42 qualifying frontal hit, low/throw, rear, multiple rapid contacts, empty window, palm out of range and interrupted recovery.
7. Test ultimate opening miss/block, gaps, actual legal leap/crossing, failed final contact, landing, resource spend and no target snap. If current animation or deflect support missing, report clearly.
8. Compare Crane air coverage and recovery against Tiger's direct pounce and Shadow's ground retreat, Mountain's raw force. Keep identities and initial numeric bands; tune with measured results.
9. Report per-node fully implemented/placeholder/unsupported, missing animations and state capabilities, and facing/matchup regression results. The design document alone cannot verify actual play balance.

