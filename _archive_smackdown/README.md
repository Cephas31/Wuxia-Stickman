# Archived Smash Commands

This folder archives the previously active `Arm-Whip Smackdown` command (`moveId: 59`) and `Mountain Back Slam` special finisher (`moveId: 36`) in case we revert back to them later.

## 1. Arm-Whip Smackdown (`Smackdown` Action / `moveId: 59`)
- **MoveSpec (`constants.ts`)**:
  `{ id: 59, name: 'Arm-Whip Smackdown', limb: 'hand', duration: 0.72, power: 46, cost: 18, reaction: 'fall', push: 240, activeWindow: [0.22, 0.75], blockStun: 0.12 }`
- **Default Control Coordinate (`constants.ts`)**:
  `Smackdown: { x: 874, y: 644 }`
- **Keyboard Trigger (`engine.ts`)**:
  `KeyE` / `KeyG` -> `this.performAction(p, 'Smackdown')`
- **Pose (`poses.ts`)**:
  `smackdownPose(f, duration)` — seizes opponent's wrist, hoists overhead, whips 180° onto the floor behind.
- **Engine Grab/Slam Logic (`engine.ts`)**:
  - Costs `25%` meter + `18` stamina + `3.0s` cooldown (`smackCd`).
  - Active grab window `0.08..0.32`, arc throw `0.24..0.74`, slam impact at `0.74`.

## 2. Mountain Special Smash Finisher (`moveId: 36` in `Iron Barrage`)
- Previously `STYLE_SPECIAL_SEQUENCES[0][0]` ended with `36` (`Mountain Back Slam`, damage `38`), replaced by `70` (`Power Belly Kick`, linear backward launch).
- `36` remains preserved in `MOVES` and `STYLE_SPECIAL_SEQUENCES[0][1]` / `[0][2]`.
