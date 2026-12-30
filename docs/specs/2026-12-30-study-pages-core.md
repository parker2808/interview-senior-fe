# Study-pages core module

Date: 30 Dec 2026. `src/modules/study-pages/` is the shared core for study pages: it gets only what FDE and the pack renderer both use.
FDE search, filters, language switch, load-more, hash reveal, shortcuts and the cheat-sheet list stay in `modules/fde`.

## Boundary

- Core is `study-pages/components`, `utils`, `types`: no `$fetch`, `useFetch` or `useAsyncData`, no `fde.` or `jd.` locale key.
- No import from `modules/fde`, `modules/jd` or `modules/interview-qa`. Allowed: `modules/core`, `modules/content`, `modules/knowledge-base/utils`.
- Adapters import the core, never the reverse. These components take every label as a prop; pack-only components may read `studyPages.*`.
- Core never binds an adapter's HTML string: every `v-html` in core is `renderFdeDetail(...)` or `highlightSnippet(...)`.

## Shared parts

| Core part | FDE user | Pack user |
| --- | --- | --- |
| `utils/study-markdown.util.ts` (safe markdown) | card detail | section rendering |
| `components/StudyShell` (top bar, locale, theme) | study page, cheat sheet | study layout |
| `components/StudyJdSummary` | study page, cheat sheet | pack view |
| `components/InterviewQuestion` (Q&A card) | study page | interview questions |

## Signatures

Types live in `types/entities/study-view.type.ts`. The pack schema does not change.

```ts
import type { LocaleCode, Localized } from '@/modules/content/types'

export type StudyTextFormat = 'plain' | 'markdown'
export type StudyJdSummaryModel = {
  role?: Localized
  requirements: Localized[]
  purpose: Localized
}
export type StudyQaItem = {
  id: string
  question: Localized
  shortAnswer: Localized
  keyPoints: Localized[]
  detail: Localized
}
export type StudySnippet = {
  text: string
  term: string
  prefix?: string
}
```

```ts
// StudyShell.vue: AppTopBar with lock-visible, LocaleToggle, ThemeToggle
props: { title: string; backTo?: string; backLabel?: string }
slots: default
// StudyJdSummary.vue: root is StudyCollapsibleSection; passes id, sets no tabindex, starts closed (2026-12-30-study-collapsible-sections.md)
props: { id: string; model: StudyJdSummaryModel; langs: LocaleCode[]; format: StudyTextFormat; labels: { role: string; purpose: string } }
// InterviewQuestion.vue: root <article :id="item.id">
props: { item: StudyQaItem; langs: LocaleCode[]; open: boolean; shortFormat: StudyTextFormat; labels: { show: string; hide: string }; snippet?: StudySnippet }
emits: { toggle: [id: string] }
slots: meta, actions
```

## Changes to approved renderer and phase 1 work

- `renderFdeDetail` keeps its name and moves to `study-pages/utils/study-markdown.util.ts`.
- `layouts/study.vue` renders `StudyShell`; the two toggles and `lock-visible` move into the shell.
- The pack mapping also builds the summary model and the `iq_<n>` question items; `StudyPackView.vue` renders the summary with anchor `jd-summary`.
- The pack question card comes from C5.
- 2c-pub also rejects a published pack without a first `jd-summary` section holding a key point, and reserves slug `fde` at any status.

## Pack detail API

- `GET /api/study-pages/<slug>` returns one study pack, read from `study-packs/<slug>/pack.json`.
- It needs a valid interview session, sent as a Bearer token or as the interview session cookie.
- Only a pack listed as `published` in `study-packs/index.json` is returned. The pack file must also be `published` and carry the same slug.
- 200 returns the pack. 401 means no valid session. 404 means a draft, unknown or malformed slug. 503 means no valid passcode is configured. 500 means a pack could not be read.
- Each id in `sharedTopicRefs` is read from `study-topics/<id>.json` and appended to `sections`, after the pack's own sections and in ref order, once the checks above have passed. An id that is malformed, missing, or stored under another `id` answers 500.
- `knowledgeBaseRefs` are returned unchanged. No Q&A bank entry is read.
- Every response carries `Cache-Control: private, no-store`.

## Pack list API

- `GET /api/study-pages` returns one menu item for each row listed as `published` in `study-packs/index.json`, in index order.
- It needs no session and no configured passcode. It reads only the index.
- An item holds `slug`, `title`, `description`, `topicTags`, `order` and `locked`, which is always `true`.
- 200 returns the items, or an empty list when there is no index. 500 means the index could not be read.
- Every response carries `Cache-Control: private, no-store`.

## Plan

1. C0 spec, then C1 markdown move, C2 types and boundary test, C3 summary labels, C4 shell and summary, C5 Q&A card, F1 FDE adapter. None waits for 2c-pub.
2. 2c-pub, after 2b-validate, 2b-shape and 2c.
3. FDE-1 to FDE-4 after 2c-pub; FDE-5 after C2, C3 and 2c-pub.
4. FDE-6 after C3, C4, FDE-2, FDE-5 and wireframe approval; then F2 (FDE card swap) and F4 (remove re-export).
5. FDE-7 (menu entry) after FDE-1 and FDE-6 only; it does not wait for F1 or F2.
6. Renderer slices after PIN 4a: mapping needs C2, layout C4, section C3 and C4, question card C5.
7. S0, any time: a vi then en summary on the static page. Its placement is governed by the S0 slice brief.
8. No pack is published before 2c-pub is merged.
9. PIN slices run in this order: 3a (the pack detail API), 3b, 3c, 4a, 4a-locales, 4b, 5c. No real pack is added before 4b.
