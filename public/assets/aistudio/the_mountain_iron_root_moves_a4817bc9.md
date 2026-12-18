# THE MOUNTAIN — IRON ROOT
## Combat Moves Specification

**Game stack:** TypeScript, React 19, Tailwind CSS v4, Vite  
**Purpose:** Refined, implementation-ready move design for The Mountain character.  
**Fighting identity:** Heavy power fighter — grounded strength, forward pressure, strong stagger, powerful counters, and devastating throws.

## Design Principles

- Mountain is heavy and grounded, but not simply slow.
- Attacks should show weight, momentum, balance, reach, and deliberate recovery.
- Punches extend straight toward the target except for defined hook, overhand, spinning, or elbow moves.
- Repeated punches alternate hands where anatomically appropriate.
- Repeated kicks alternate legs where the sequence permits.
- Each move has a clear input, animation, target, hit effect, and recovery.
- Use existing animation assets where suitable; replace, archive, or refine old moves as needed. Do not assume the previous 60-move library is immutable.
- Special moves are activated with the **Special button + directional input**. Do not require separate Special-button combos for Mountain's primary special abilities.
- Directional movement and directional attacks should be resolved consistently. If an input is ambiguous, prioritize the explicit attack combination while the button is held.

## 1. Basic Punches

| ID | Move | Animation and execution |
|---|---|---|
| M01 | Iron Jab | Fast lead-hand straight punch to the head; rear hand stays near cheek guard; compact recoil. |
| M02 | Heavy Cross | Rear-hand straight punch with strong hip and shoulder rotation and a slight forward weight transfer. |
| M03 | Iron Hook | Lead-hand horizontal hook to the head; planted feet, torso rotation, compact recovery. |
| M04 | Body Crusher | Heavy straight punch aimed at the abdomen; slight forward lean and rear shoulder drive. |
| M05 | Rising Iron | Deep crouch followed by a rising uppercut to the chin; power comes through legs and torso. |
| M06 | Iron Hammer | Rear-arm overhand punch with a high looping arc and heavy downward impact; pronounced recovery. |
| M07 | Spinning Backfist | Pivot and 180-degree torso rotation into an extended backfist to the face, then stable recovery. |

## 2. Basic Kicks

| ID | Move | Animation and execution |
|---|---|---|
| M08 | Iron Front Kick | Knee chambers high, straight kick to torso, leg retracts before landing. |
| M09 | Heavy Roundhouse | Support foot pivots, hip rotates, rear leg whips into opponent's torso. |
| M10 | Mountain Side Kick | Knee chambers across the body, then heel drives horizontally into abdomen. |
| M11 | Iron Knee | Short forward step and powerful rising knee to torso at close range. |
| M12 | Low Dragon Sweep | Mountain lowers into a deep stance and sweeps opponent's legs with a controlled low arc. |
| M13 | Crushing Heel | High chamber followed by a heavy descending heel kick aimed at upper body; use only when the target state permits. |

## 3. Punch Combos

| ID | Input | Sequence | Result |
|---|---|---|---|
| M14 | Punch × 3 | Lead Jab → Rear Hook → Lead Cross | Fast standard combo; final strike causes moderate stagger. |
| M15 | Punch × 2, then Up + Punch | Body Crusher → Iron Hook → Rising Iron | Heavy combo ending in a launching uppercut. |
| M16 | Forward + Punch | Iron Jab → Heavy Hook → Driving Elbow | Forward-pressure combo; elbow causes heavy close-range stagger. |
| M17 | Punch × 2, then Back + Punch | Jab → Cross → Spinning Backfist | Three-hit combo with strong final knockback. |

## 4. Kick Combos

| ID | Input | Sequence | Result |
|---|---|---|---|
| M18 | Kick × 3 | Iron Front Kick → Alternate-leg Roundhouse → Crushing Face Kick | Three-hit combo; final kick has stronger impact and recovery. |
| M19 | Kick × 2, then Up + Kick | Front Kick → Side Kick → Rising Knee/Kick | Torso pressure into a rising finisher. |
| M20 | Forward + Kick | Advancing Front Kick → Roundhouse → Heavy Knee | Forward-moving close-range combo. |
| M21 | Down-right + Kick | Low Dragon Sweep → Rising Front Kick | Sweep and follow-up; follow-up only if opponent is in a valid recovery/fall state. |
| M22 | Up-right + Kick | Forward Leap → Heavy Flying Kick | Aerial approach and knockback finisher. |

## 5. Directional Attacks

| Input | Move | Execution |
|---|---|---|
| Up + Punch | Rising Iron | Deep crouch followed by rising uppercut. |
| Down + Punch | Body Crusher | Low straight punch into abdomen. |
| Back + Punch | Iron Reversal | 180-degree spinning backfist. |
| Forward + Punch | Iron Root Assault | Jab → Hook → Elbow. |
| Up-right + Punch | Mountain Leap | Forward jump into heavy straight punch. |
| Up + Kick | Iron Rising Kick | Rising knee or vertical kick to upper body. |
| Down + Kick | Low Iron Strike | Low kick targeting thigh or lower torso. |
| Back + Kick | Mountain Back Kick | Pivot and powerful heel strike behind. |
| Up-left + Kick | Iron Reversal Kick | Backward rotation into high heel kick. |
| Up-right + Kick | Mountain's Flight | Forward leap into heavy flying kick. |
| Down-right + Kick | Low Dragon Sweep | Sweeping kick to opponent's legs. |
| Down-left + Kick | Rising Dragon | Low crouch followed by extended rising face kick. |

**Input note:** Directional attacks take precedence over the same direction's movement while Punch or Kick is actively pressed. Without an attack button, the direction triggers movement only.

## 6. Sweep

### M23 — Iron Root Sweep
- **Input:** Down-right + Kick
- Mountain drops into a low, wide stance.
- Supporting knee bends; sweeping leg extends low along the ground.
- Leg sweeps horizontally toward opponent's ankles.
- On hit, opponent loses balance and falls backward or sideways according to hit direction.
- Mountain returns to a stable grounded stance.
- **Follow-up:** Punch may trigger M24 only during the opponent's valid sweep-fall window.

### M24 — Earthbreaker Follow-up
- **Input:** Punch during successful sweep follow-up window
- Mountain steps forward and delivers a heavy downward punch while opponent is falling.
- Do not allow the follow-up to trigger on a standing or invulnerable opponent.

## 7. Dash Attacks

| ID | Input | Move | Execution |
|---|---|---|---|
| M25 | Forward + Dash | Iron Rush | Heavy forward shoulder charge. |
| M26 | Forward + Dash + Punch | Dash Belly Punch | Rushing straight body punch. |
| M27 | Forward + Dash + Kick | Mountain Ram Kick | Advancing front kick to torso. |
| M28 | Back + Dash | Iron Retreat | Quick backward step with guarded posture. |
| M29 | Back + Dash + Punch | Reversal Cross | Retreating evade into rear-hand counter, if opponent is in range. |
| M30 | Dash + Special (direction optional; default forward) | Crushing Rush | Powerful shoulder drive into close-range strike. |

## 8. Special Moves — Special Button + Direction

Special abilities use the **Special button plus a directional input**. Direction is read at activation; the move starts only if its conditions are met. Specials should have clear startup, hit, and recovery phases, and should not be endlessly cancellable.

| ID | Input | Move | Execution |
|---|---|---|---|
| M31 | Special + Forward | Mountain Breaker | Mountain braces, charges forward, and delivers a devastating shoulder/forearm ram. Successful hit causes heavy knockback. |
| M32 | Special + Up | Heaven Shaker | Deep crouch, explosive rising uppercut, and full upward body extension. Launches opponent for a possible follow-up. |
| M33 | Special + Down | Earthquake Stomp | Mountain raises one leg and stomps with force. Short-range ground shock staggers nearby opponents; defensive utility. |
| M34 | Special + Back | Iron Fortress | Mountain plants his feet, braces guard, and absorbs/reduces one incoming hit during a brief timed window; then returns to stance. |
| M35 | Special + Punch (if supported as a modifier) | Iron Barrage | Rapid alternating-hand punch barrage ending with a heavy rear-hand cross. If the game strictly requires Special + direction, map this to Special + Forward while close to an opponent instead. |
| M36 | Special + Down-right (close range) | Mountain Back Slam | Clinch, overhead hoist, backward arch, and ground slam. Requires close range and a vulnerable opponent; otherwise show a short failed-grab recovery. |

**Recommended input priority:** Special + direction > normal directional attack > movement. For grapple special M36, validate distance and target state before starting the animation.

## 9. Signature Ultimate Combo

### M37 — Iron Root Annihilation
**Activation:** Special + Forward while the ultimate/special resource is available and opponent is within valid range.

Sequence:
1. Shoulder Barge
2. Dash Belly Punch
3. Crushing Rush Punch
4. Iron Hammer
5. Mountain Back Slam

Mountain charges, drives a heavy body punch, follows with a rushing strike, swings a devastating overhand punch, and finishes with an overhead grapple slam.

- Require a resource, cooldown, or clear gameplay condition.
- If the opening strike misses, do not force the remaining cinematic sequence.
- Each phase should transition only after the previous hit connects or the move's defined branch allows continuation.
- Ultimate should be interruptible only according to the game's agreed armor/counter rules.

## 10. Animation and Combat Rules

- **Punch anatomy:** Straight punches fully extend toward the target; hooks, overhands, spinning attacks, and elbows use their defined arcs.
- **Alternation:** Consecutive standard punches switch hands; repeated kicks switch legs where practical.
- **Grounding:** Support foot and hips rotate correctly; avoid foot sliding except during deliberate rushes.
- **Momentum:** Jumps, rushes, spins, and dash attacks carry motion through takeoff, impact, and recovery.
- **Hit reaction:** Light hits cause brief stagger; heavy hits cause stronger stagger/knockback; launchers lift; sweeps and slams knock down.
- **Recovery:** Heavy attacks should generally recover more slowly than jabs. Missed specials need meaningful recovery.
- **Range:** Elbows and grapples require close range; kicks and rushes have their own reach.
- **State checks:** Do not trigger ground follow-ups against standing, invulnerable, or out-of-range opponents.
- **Combo windows:** Allow deliberate input buffering and chaining, but do not permit every move to cancel into every other move.

## 11. TypeScript Move Data — Suggested Shape

```ts
type FighterId = "mountain" | "crane" | "tiger" | "shadow";

type MoveCategory =
  | "basic-punch"
  | "basic-kick"
  | "combo"
  | "directional"
  | "sweep"
  | "dash"
  | "special"
  | "ultimate";

type DirectionInput =
  | "forward"
  | "back"
  | "up"
  | "down"
  | "up-forward"
  | "down-forward"
  | "up-back"
  | "down-back"
  | "neutral";

type FighterMove = {
  id: string;
  name: string;
  fighter: FighterId;
  category: MoveCategory;
  input: string[];
  animation: string;
  damage: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  knockback: number;
  nextMoves?: string[];
  requiresTargetState?: "standing" | "staggered" | "airborne" | "falling";
  range?: "close" | "mid" | "long";
};
```

This is a suggested data contract, not a claim that it matches the project's current animation API. Adapt field names and timing units to the existing codebase.

## Builder Instructions

Refine and implement Mountain's move library using this specification. Keep move data separate from React UI and animation execution. Reuse, refine, archive, or replace existing animation definitions as appropriate; the old 60 IDs are not mandatory. Ensure input priority, hit validation, combo transitions, recovery, and animation physics are consistent. Do not implement new UI or change the other three characters as part of this task.
