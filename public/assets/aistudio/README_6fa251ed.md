# WUXIA — Final Four-Fighter Combat Design Package (v1.0)

## Read first

This is the consolidated, finalized **design specification** package for the existing TypeScript / React 19 / Tailwind CSS v4 / Vite stickman combat project. It is not the game's source code, build or an APK. It retains the existing four fighter identities, established stickman designs, waist sashes, movement controls and selection direction.

## Contents

| File | Purpose |
|---|---|
| the_mountain_iron_root_moves.md | Revised Mountain; heavy grounded pressure, brace, grapple, ultimate and explicit numeric data |
| the_crane_silken_tempest_moves.md | Revised Crane; agile aerial fighting, flowing strings, deflection and explicit numeric data |
| the_tiger_crimson_fang_moves.md | Tiger; explosive close-range pressure and committed pounces |
| the_shadow_silent_reaper_moves.md | Shadow; ground spacing, evasive movement and precision |
| wuxia_four_fighter_combat_audit.md | Final reconciled input map, shared TypeScript contract, balance targets, change log and acceptance tests |

## Builder handoff

Read the audit first, then the relevant fighter document. Treat named combinations as routes and aliases, not duplicate damaging moves. Register the unique move nodes and use the shared input, physics and state logic. Adapt field names to the actual existing source and animation API. Numerical values are initial tuning proposals, not tested engine results. Report existing missing resources, guard, grapple/deflect support and placeholder animations before altering the architecture.

The updated Mountain and Crane copies supersede their earlier design documents for implementation; the original attached files are preserved outside this ZIP. Tiger/Shadow data remain essentially unchanged. No visual redesign, new controls, UI rebuild or game implementation was performed in this assignment.
