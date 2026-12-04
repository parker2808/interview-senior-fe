---
name: plan-rewrite
description: Change the 30-day study plan safely — content shape in plan/days, app module src/modules/study-plan, and tests. Use when editing plan JSON, plan UI, or progress encoding; never mutate live Blob progress.
---

# Plan rewrite

## Split: content vs app

| Layer | Where | Checks |
| --- | --- | --- |
| **Content** | `<private-content-repo>` → pulled `plan/days/`, `plan/resources/`, `plan/meta.json` | `npm run data:validate`; exactly **30** day files |
| **App** | `src/modules/study-plan/` (views, composables, progress codec) | `npm test`; touch `pages/` only if routes change |

Required day fields (validator): `day`, `title`, `goal`, `studyLinks`, `questionLinks`, `handsOn`, `algorithm`, `checklist`. Retired lab: `lab` optional; empty `lab.sections` means no Lab tab (`hasLabContent` in `src/modules/content/utils/plan-lab.util.ts`).

## App touchpoints

- APIs: `server/api/` plan routes (listed in README).
- UI: `PlanHome.vue`, `PlanDay.vue`, `PlanDayContent.vue`, progress via `progress.service.ts` and `progress-codec.util.ts`.
- Types/utils shared with content: `src/modules/content/` (plan types, lab visibility).

## Tests to run after shape or UI changes

- `tests/plan-lab.test.ts` — validator against fixture trees from `tests/fixtures/plan-content-tree.mjs`, lab visibility, resource lists.
- Re-run full `npm test` before PR (**nuxt-local-gate**).

## Progress storage

User progress lives in **private Vercel Blob**, not in this repo. Do not read, write, or reset production progress in agent work. Edit-mode flows are PIN-gated per **PROJECT_CONTEXT.md**.

## Coordinated PRs

Plan **content** changes need a PR in `<private-content-repo>` and an app PR here when shape or rendering changes. Merge only with Parker’s approval; data PR often lands first.

## Related skills

**content-validate**, **bilingual-content**, **tdd-bugfix**, **nuxt-local-gate**, **local-gate-first**.