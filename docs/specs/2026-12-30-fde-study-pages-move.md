# FDE interview module under study pages

Date: 30 Dec 2026. The FDE module moves under `/study-pages` and renders through the study-pages core.
This spec supersedes the route statements in [the 2026-11-15 FDE spec](2026-11-15-fde-interview-module.md).

## Routes

| Old | New |
| --- | --- |
| `/fde` | `/study-pages/fde` |
| `/fde/cheat-sheet` | `/study-pages/fde/cheat-sheet` |

- The new pages are thin wrappers around the same views.
- `/study-pages/fde` does not ship, and no pack is published, until 2c-pub reserving pack slug `fde` (draft or published) is on `main`.

## Redirects

`vercel.json` gets four exact sources, all with the same explicit `statusCode`, and no wildcard, parameter or group:

- `/fde` and `/fde/` to `/study-pages/fde`
- `/fde/cheat-sheet` and `/fde/cheat-sheet/` to `/study-pages/fde/cheat-sheet`

The status is chosen from preview evidence, not in advance:

1. Baseline on production before any change: `/fde#I26` shows `I26` scrolled into view. If not, stop and report.
2. Push with status 307 and run checks A-D on that preview.
3. If all pass, change to 301 and run A-D again on the preview of the exact head that will merge.
4. If a check fails at either status, do not merge. Another status or mechanism needs an amended design.

After the production deploy, repeat A-D. Internal links are repointed before the old pages are deleted.

## Checks

- A. Each of the four sources with `?x=1` returns the chosen status and `Location` = destination plus `?x=1`.
- B. `/api/fde`, `/api/fde/available`, `/api/fde/cheat` return 200 with no `Location`.
- C. Fresh browser profile: `/fde?x=1#I26` ends at `/study-pages/fde?x=1#I26` with `I26` rendered and scrolled into view; `/fde/cheat-sheet?x=1#top` keeps query and fragment.
- D. Both new pages serve `noindex, nofollow`.

## Access

Unchanged: public, `noindex, nofollow`, no PIN, no session, no `routeRules` or middleware for `/study-pages/**`. The three FDE APIs are not edited.

## Summary block

- Both pages show `StudyJdSummary` with `id="jd-summary"` under the title: above search on the study page, above the Pitch group on the cheat sheet.
- Text is our own generic wording in locale keys `fde.jdRole`, `fde.jdSummary.r1` to `r6` and `fde.jdPurpose`; headings are `studyPages.roleNeeds` and `studyPages.pagePurpose`.
- It follows the UI language, needs no fetch, and reads no entry or requirement title. FDE content does not change.

## Menu and links

- `/study-pages` lists FDE as a non-pack entry: the same menu list gains a `kind: 'vue'` member, always shown.
- The hub `fde` card targets `/study-pages/fde`. The cheat sheet links back to it; the study page adds no back link.
- The search shortcut also skips `/study-pages/fde` and paths under it, not all of `/study-pages`.

## Plan

1. FDE-0, this spec.
2. 2b-validate, 2b-shape, 2c, then 2c-pub with the slug reservation.
3. FDE-1 new routes, FDE-2 repoint links, FDE-3 hub card, FDE-4 redirects and old page removal (after FDE-2 and FDE-3 are deployed).
4. Core C1 to C4 (may run before steps 2 and 3).
5. FDE-5 summary copy, FDE-6 shell and summary (after wireframe approval).
6. Core C5, F1, F2, F4.
7. FDE-7 menu entry, after FDE-1 and FDE-6 only; it does not wait for F1 or F2.

Every PR from FDE-1 to FDE-7 requires 2c-pub on `main`.
Rollback: revert FDE-4 freely; never revert FDE-1 while FDE-4 is live; never add a new-to-old redirect.
