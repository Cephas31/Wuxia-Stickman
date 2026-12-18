# The Crane — Silken Tempest
## Character Move Specification

## 1. Character Identity

**Character:** The Crane  
**Style:** Agile, elegant, precision-based Wuxia martial artist  
**Combat role:** Speed, evasive movement, aerial pressure, quick combos, and punish attacks  
**Strengths:** Fast startup, mobility, multi-hit strings, strong aerial options, evasive counters  
**Weaknesses:** Lower raw damage, less armor, vulnerable when attacks are blocked or mistimed  
**Combat feel:** The Crane should flow through attacks and movement, striking quickly and repositioning before the opponent can retaliate.

The Crane is a distinct fighter. Do not reuse The Mountain's heavy attack timing, impact effects, or grounded power animations.

---

## 2. Control Assumptions

Use the shared game controls:

- **Forward:** Move toward the opponent
- **Back:** Move away from the opponent
- **Up:** Jump
- **Down:** Crouch / low evade
- **Up-Right:** Forward jump
- **Down-Right:** Forward roll
- **Up-Left:** Backflip evade
- **Down-Left:** Backward roll

Action buttons:

- **Punch**
- **Kick**
- **Dash**
- **Special**

Directional attacks use a direction held or pressed with Punch or Kick. Special moves use **Special + Direction**.

For the move system, directions are relative to the fighter's facing direction, not fixed screen coordinates.

---

## 3. Basic Punches

| ID | Move | Input | Behavior |
|---|---|---|---|
| C01 | Crane Jab | Punch | Very quick straight punch to the upper body. Low damage, fast recovery, useful for interrupting. |
| C02 | Twin Wing Strike | Punch, Punch | Jab followed by a quick alternating-hand punch. Second hit has slightly more reach. |
| C03 | Feather Hook | Punch, Punch, Punch | Jab, alternating straight punch, then a fast hook to the head. Third hit causes light stagger. |
| C04 | Wing Elbow | Forward + Punch | Short advancing jab into a compact elbow strike. Good close-range pressure; modest pushback. |
| C05 | Rising Crane | Up + Punch | Fast rising uppercut. Launches a lightly staggered opponent slightly; vulnerable if it misses. |
| C06 | Feather Body Tap | Down + Punch | Quick low body punch while crouched. Short range, interrupts some standing actions. |
| C07 | Spinning Feather | Back + Punch | A 180-degree turning backfist. Hits behind/around the fighter's turning arc; slower and stronger than the jab. |
| C08 | Flying Wing Punch | Up-Right + Punch | Forward jumping punch aimed at the face or upper body. Can knock down a weak or airborne opponent. |
| C09 | Crane Palm | Up-Left + Punch | A compact backward-angled palm strike during a retreating motion. Creates space and can interrupt close pressure. |

### Punch combo behavior

- Repeated Punch inputs should alternate hands naturally.
- The first hit is quick and low-impact; later hits gain damage and hit reaction.
- The third hit should not automatically track an opponent who has moved out of range.
- Combo inputs should have a short input buffer, but not queue indefinitely.
- If the first attack is blocked or whiffs, later hits should remain interruptible unless the game intentionally grants a combo cancel.

---

## 4. Basic Kicks

| ID | Move | Input | Behavior |
|---|---|---|---|
| C10 | Crane Front Kick | Kick | Fast front kick to the torso. Good reach, light pushback. |
| C11 | Twin Crane Kicks | Kick, Kick | Front kick followed by an alternating-leg torso kick. Second hit deals slightly more damage. |
| C12 | Crescent Kick | Kick, Kick, Kick | Two quick torso kicks followed by a rising face kick. Final hit causes a stronger stagger. |
| C13 | Rising Feather Kick | Up + Kick | Rising kick aimed at the head. Can pop an opponent into the air, but has recovery on miss. |
| C14 | Low Feather Kick | Down + Kick | Quick low kick to the thigh or lower body. Low damage; useful for checking an opponent's approach. |
| C15 | Crane Turning Kick | Back + Kick | 180-degree turning back kick. Stronger than the front kick and pushes the opponent away. |
| C16 | Rear Wing Kick | Up-Left + Kick | Backward-angled face kick while retreating. A spacing tool; use only when an opponent is close enough. |
| C17 | Flying Crane Kick | Up-Right + Kick | Forward leap into a high kick. Strong aerial approach, vulnerable to anti-air attacks. |
| C18 | Wing Sweep | Down-Right + Kick | Forward low sweep targeting the opponent's legs. Knocks down on a clean hit; punishable if blocked or missed. |
| C19 | Crouching Crescent | Down-Left + Kick | Drops low, then extends a rising kick toward the face. A surprise counter with moderate recovery. |

### Kick combo behavior

- Repeated kicks should alternate legs where the animation permits.
- The three-hit kick string should escalate from quick body strikes to a slower, stronger high kick.
- The final high kick should have clear visual anticipation and should not be unavoidable.
- Low sweep is a knockdown tool, not a rapid repeatable stun-lock.

---

## 5. Punch Combos

| ID | Move | Input | Sequence / Result |
|---|---|---|---|
| C20 | Feather Rush | Punch × 3 | Jab, alternating straight punch, hook. Fast pressure string with light stagger. |
| C21 | Twin Wing Assault | Punch, Punch, Up + Punch | Two quick punches into Rising Crane. The uppercut launches if the first hits connect. |
| C22 | Crane's Beak | Forward + Punch, Punch | Advancing elbow followed by a sharp straight punch. Short-range combo with pushback. |
| C23 | Silken Crosswind | Back + Punch, Forward + Punch | Turning backfist into advancing elbow. A directional punish string; requires correct spacing. |
| C24 | Sky Piercer | Up-Right + Punch, Up + Punch | Flying punch into rising uppercut. Only the follow-up should connect if the first hit lands cleanly. |

---

## 6. Kick Combos

| ID | Move | Input | Sequence / Result |
|---|---|---|---|
| C25 | Crane Dance | Kick × 3 | Front kick, alternating torso kick, rising face kick. Balanced three-hit string. |
| C26 | Wingstep Combo | Forward + Kick, Kick | Advancing kick followed by a fast opposite-leg kick. Good for closing small gaps. |
| C27 | Sweep to Sky | Down-Right + Kick, Up + Kick | Low sweep into rising kick. Follow-up is available only on a confirmed sweep hit. |
| C28 | Aerial Feather Chain | Up-Right + Kick, Punch | Flying kick followed by a quick aerial or landing punch, depending on opponent state. |
| C29 | Retreating Talon | Up-Left + Kick, Forward + Kick | Backward face kick into a forward step kick. Designed as a spacing counter, not a guaranteed combo at long range. |

---

## 7. Sweep and Follow-up

| ID | Move | Input | Behavior |
|---|---|---|---|
| C30 | Wing Sweep | Down-Right + Kick | Slides forward and sweeps the opponent's legs. Clean hit causes knockdown. |
| C31 | Feather Rise Follow-up | Down-Right + Kick, then Up + Kick | On confirmed sweep hit, the Crane steps in and delivers a rising kick as the opponent begins to recover. |

Rules:
- Sweep has low hit height and should be avoidable by jumping or appropriate movement.
- Sweep should have visible startup and recovery.
- Follow-up is allowed only after a confirmed hit, not after a block or whiff.
- Prevent repeated sweep/follow-up loops from keeping the opponent permanently grounded.

---

## 8. Dash Moves

| ID | Move | Input | Behavior |
|---|---|---|---|
| C32 | Feather Dash | Dash + Forward | Fast, light dash with a short distance. Can cancel into basic attacks during its late movement phase. |
| C33 | Wingstep Jab | Dash + Punch | Dash forward into a quick jab. Good approach tool; low damage. |
| C34 | Crane Dash Kick | Dash + Kick | Forward dash into a torso kick. Moderate pushback; unsafe if blocked at close range. |
| C35 | Feather Retreat | Dash + Back | Quick backward retreat. Briefly improves spacing; does not grant full invulnerability. |
| C36 | Crane Sidestep | Dash + Up or Dash + Down | Short evasive sidestep or low slip, chosen by direction. Avoids some linear attacks but can still be hit by tracking or wide attacks. |
| C37 | Backflip Escape | Dash + Up-Left | Quick backflip retreat. High mobility, with a vulnerable landing if mistimed. |
| C38 | Rolling Entry | Dash + Down-Right | Low forward roll to pass under some high attacks and close distance. Vulnerable to lows and throws. |

---

## 9. Special Moves — Special + Direction

All specials use **Special + a direction**. They should have clear startup, unique animation, and meaningful recovery. They must not be triggered by Special alone.

| ID | Move | Input | Behavior |
|---|---|---|---|
| C39 | Silken Tempest | Special + Forward | The Crane advances with a rapid sequence of palm strikes and a final turning kick. Multi-hit pressure move; moderate damage, punishable if blocked. |
| C40 | Heavenly Crane | Special + Up | A rising spinning kick that launches the opponent. Strong anti-air / launcher, but has recovery on miss. |
| C41 | Featherstorm | Special + Down | The Crane dips low, evades forward briefly, and performs a sweeping kick. Short evasive window, then low knockdown attack. Not full invulnerability. |
| C42 | Wing Guard Counter | Special + Back | Brief defensive deflection stance. If struck during the active window by a suitable frontal attack, the Crane redirects it and counters with a palm strike. If no attack is caught, she has recovery. |
| C43 | Crosswind Strike | Special + Up-Right | Leaping diagonal attack into a high flying kick. Good mobility and aerial pressure; can be anti-aired. |
| C44 | Returning Feather | Special + Down-Left | Backward roll into a quick rising counter-kick. Creates space and punishes an opponent who pursues too aggressively. |

Special move rules:
- Specials should consume the game's special resource if one exists; otherwise use cooldown or higher recovery to prevent spam.
- Counter timing must be readable and limited.
- Avoid giving every special armor, invulnerability, or guaranteed knockdown.
- Special move direction is relative to facing direction.

---

## 10. Ultimate

| ID | Move | Input | Behavior |
|---|---|---|---|
| C45 | Thousand Feather Dance | Special + Forward with full ultimate meter, at close range | The Crane lands a quick palm strike, follows with a rapid alternating punch sequence, spins into two kicks, leaps over the opponent, and finishes with a diving heel kick. The final hit causes a dramatic knockdown. |

Ultimate rules:
- Requires full ultimate meter.
- Must have a clear activation cue and a range check.
- If the opening strike misses, the sequence should end rather than magnetically tracking the opponent.
- Use a cinematic camera moment only if it does not disrupt the rest of the game's combat flow.
- The ultimate should feel fast and precise, contrasting with The Mountain's heavy, crushing finisher.

---

## 11. Combat and Physics Rules

- The Crane's movement and attack startup should generally be faster than The Mountain's, while her individual hits deal less damage.
- Use distinct hit reactions: light flinch, stagger, launch, sweep knockdown, and ultimate knockdown.
- Attacks should respect range and facing. Avoid automatic teleporting or excessive target correction.
- Aerial attacks should use the character's actual jump arc and collision timing.
- Hitboxes should match the active animation frames as closely as practical.
- Missed heavy attacks and specials should have recovery windows so opponents can punish them.
- Evasive moves should avoid only the attacks their movement and timing reasonably evade.
- The Crane should not be able to chain low sweeps, launchers, or counters indefinitely.
- Combos should require confirmed hits or deliberate input timing; do not make every move automatically connect regardless of spacing.
- Keep attack data separate from React components, UI controls, and animation rendering.

---

## 12. Suggested TypeScript Move Data Shape

```ts
type Direction =
  | "forward"
  | "back"
  | "up"
  | "down"
  | "upForward"
  | "downForward"
  | "upBack"
  | "downBack";

type AttackButton = "punch" | "kick" | "dash" | "special";

type MoveCategory =
  | "basic"
  | "combo"
  | "sweep"
  | "dash"
  | "special"
  | "ultimate";

type HitEffect =
  | "lightFlinch"
  | "stagger"
  | "launch"
  | "knockdown"
  | "pushback"
  | "counter";

interface FighterMove {
  id: string;
  character: "crane";
  name: string;
  category: MoveCategory;
  input: {
    direction?: Direction;
    button: AttackButton;
    sequence?: AttackButton[];
    requiresUltimateMeter?: boolean;
  };
  damage: number;
  startupMs: number;
  activeMs: number;
  recoveryMs: number;
  range: number;
  hitEffect: HitEffect;
  canBeBlocked: boolean;
  canBeInterrupted: boolean;
  followUpMoveIds?: string[];
  animationKey: string;
  description: string;
}
```

This is a suggested data contract, not a requirement to rewrite the existing engine. Adapt field names to the project's current move and animation types.

---

## 13. Builder / Implementation Instructions

1. Implement **The Crane only** in this pass. Do not modify The Mountain or other fighters.
2. Treat this document as the Crane's move design reference; do not preserve old move IDs if the project uses a different clean ID system.
3. Keep move definitions in structured data separate from React UI, input handling, animation playback, and collision logic.
4. Connect each move to an animation key. If an animation is missing, use a temporary placeholder and clearly report it rather than silently reusing a heavy Mountain animation.
5. Implement direction resolution relative to the fighter's facing direction.
6. Add input buffering and combo follow-up checks, but require hit confirmation for sweep and launcher follow-ups.
7. Tune speed, damage, recovery, and hit reactions so the Crane feels quick and evasive without becoming overpowered.
8. Test every input in both player-facing directions, including diagonals, aerial states, blocked attacks, whiffs, and hit-confirmed follow-ups.
9. Report which moves are fully implemented, which use placeholder animations, and which require balancing.
10. Do not add extra buttons or complicated control layers. Use the established Punch, Kick, Dash, and Special controls.
