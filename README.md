# Senior FE Interview Prep

> 🌍 **Language / Ngôn ngữ:** [🇬🇧 English](./README.md) | [🇻🇳 Tiếng Việt](./README-vi.md)

Nuxt app for **Senior Frontend interview prep**: a bilingual knowledge base, a 30-day plan, an optional practice path, and a PIN-protected Q&A bank.

**Live:** [parker-interview-senior-fe.vercel.app](https://parker-interview-senior-fe.vercel.app)

## Start here (agents)

| Doc | Use |
| --- | --- |
| [AGENTS.md](./AGENTS.md) | Canonical rules, checks, workflow |
| [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) | Facts, bans, open items, changelog |
| [STRUCTURE.md](./STRUCTURE.md) | Module layout and naming |
| [docs/README.md](./docs/README.md) | Index of `docs/` |
| [docs/LESSONS.md](./docs/LESSONS.md) | Lessons log |
| [docs/specs/](./docs/specs/) | Feature specs |
| [Flat content spec](./docs/specs/2026-12-30-study-content-flatten.md) | Target rules for flat content inside study sections |

Agent skills: see [.agents/skills/](.agents/skills/) (`SKILL.md` per skill).

## Features

- **Knowledge base** — 23 vi/en topics (including a backend learning path), sidebar, full-text search, nested heading TOC
- **30-day plan** — daily checkpoints, algorithms, view vs edit progress
- **Practice path** — milestone steps (`/practice`) from optional `practice/` in the data repo
- **Practice Design** — optional screen gallery + numbered spec (`/practice/design`); hidden when `practice/design/` is missing
- **Interview Q&A** — model answers behind a 6-digit PIN
- **FDE prep:** optional `/study-pages/fde` client-side bilingual search, JD filters, detailed explanations and `/study-pages/fde/cheat-sheet`; shown when `fde/fde-prep.json` exists in the content pull. On Vercel the old `/fde` and `/fde/cheat-sheet` addresses redirect there with status 301; `npm run dev` does not apply these redirects. Links inside the two views open the `/study-pages/fde` addresses, and the site-wide `/` and Ctrl+K search shortcut stays off on them. These pages use `noindex` and reuse the light/dark theme. Loaded pages remain searchable if the connection drops, but a fresh offline reload is not supported. The hub's FDE card opens `/study-pages/fde`.
- **FDE entry links:** on the FDE study page, an address ending in `#<entry id>` shows that entry and scrolls to it, also past the first 30 entries; checked by `tests/fde-hash-reveal.test.ts`.
- **FDE role summary:** `src/modules/fde/utils/fde-jd-summary.util.ts` builds the role, six requirements and purpose from our own generic strings in the locale files, in the current UI language. Both FDE pages show it near the top through the shared shell, closed until opened. Checked by `tests/fde-jd-summary.test.ts`.
- **FDE cheat sheet groups** — on `/study-pages/fde/cheat-sheet`, the three groups (`pitch`, `rescue`, `ask`) use the shared collapsible section. They start open, each one can be closed by hand, the address `#pitch`, `#rescue` or `#ask` points at one, and the choice is not stored. The role summary above them still starts closed. Checked by `tests/study-cheat-sections.test.ts`.
- **JD modules:** `/jd` lists active study modules beside FDE, with role and tag filters. `/jd/<slug>` offers short answers followed by expandable explanations, and `/search` searches active modules in both languages. For example, the fictional fixture demonstrates keyboard focus without using a real job description. The index is optional: when `modules/` is missing, FDE still appears. In edit mode, active non-FDE cards and pages show Delete; the Archived filter lists restore deadlines and Restore controls. The web never changes module data: copy the shown bot command and send it in the private chat; with a configured bot username, the link opens the plain chat. A one-tap action link needs a future private action-token issuer and bot contract, which do not exist yet; the existing `jd_` token is only for job review. Visitors cannot list archived modules, and archived module pages behave as missing. Comparison remains future work.
- **Study pages (static menu source)** — typed entries in `STUDY_PAGE_MENU_ENTRIES` (`src/modules/study-pages/constants/study-pages.constant.ts`), listed at `/study-pages`; `tests/study-pages-menu.test.ts` keeps static entries in sync with `public/page/*.html` and rejects a Vue entry that has no page file of its own under `pages/study-pages/`
- **Study pages menu copy** — bilingual `studyPages` keys `title`, `open`, `empty`, `vietnameseOnly`, `locked`, `listLoading`, and `listError` in `en.json` and `vi.json`.
- **Study pages menu list** — `src/modules/study-pages/utils/study-pages-merge.util.ts` turns the pack list answer into menu cards and puts them after the static and FDE entries, by pack order then slug. Checked by `tests/study-pages-merge.test.ts`. The study pages menu uses it.
- **Study pages menu** — `/study-pages` renders `StudyPagesMenu.vue` and lists the static page, the FDE study page (`/study-pages/fde`) and then the published study packs, each with an Open link; a pack card is marked Locked. While the pack list loads or if it fails, the first two cards stay and a message shows below them, with Retry on failure. The FDE entry is listed even when no FDE content was pulled. Checked by `tests/study-pages-menu-packs.test.ts`.
- **Study pages hub card** — the hub card `study-pages` is the only entry to `/study-pages`.
- **Study pack schema** — `schema/study-pack.schema.json` lists the closed study-pack fields and sets `additionalProperties: false`.
- **Study pack types** — `src/modules/study-pages/types/entities/study-pack.type.ts` exports `StudyPack`, `StudySection`, and `StudyPackIndex`; `tests/study-pack-schema.test.ts` checks type field names against the schema.
- **Study pack validator** — `scripts/lib/study-pack-validate.mjs` rejects unknown fields, missing `en`/`vi`, other schema violations, and source links that are not `https://` or under `/docs/`; checked by `tests/study-pack-validate.test.ts`, which also passes the fixture `tests/fixtures/study-packs/valid-shape/pack.json` and fails copies of it with a missing `en`/`vi` or an unsafe link scheme. Its `findStaleKnowledgeBaseRefs` export rejects a knowledge-base ref whose document or heading does not exist, matching the heading's `id.en`. It also rejects the reserved slug `fde` and a published pack whose first section is not `jd-summary` with at least one key point. A published pack also needs learning content beyond `jd-summary` (another section, a shared topic ref or a knowledge-base ref). Duplicate section, shared-topic and checklist ids are rejected. `validateStudyTopic` checks a shared topic block, and `findStudyPackSetErrors` rejects a duplicate pack slug, a duplicate shared topic, and stale shared-topic refs, related pages and `/docs/` links. `scripts/validate-study-packs.mjs [contentDir]` runs these checks over a content folder and, when they all pass, writes `study-packs/index.json`; each pack is one `study-packs/<slug>/pack.json`. `predev` and `prebuild` run it, so any error stops them; content with no `study-packs/` folder still builds.
- **Study pack authoring** — [docs/study-pack-template.md](./docs/study-pack-template.md) is the template and checklist for new packs; each pack is one `pack.json` and a stray file under `study-packs/` or `study-topics/` blocks every deploy; `tests/study-pack-template.test.ts` keeps the template example valid.
- **Study pages markdown** — `src/modules/study-pages/utils/study-markdown.util.ts` holds `renderFdeDetail` (safe markdown) and `plainStudyText`; the JD study page imports `renderFdeDetail` from it; checked by `tests/fde-markdown.test.ts` and `tests/markdown-escaping.test.ts`.
- **Study pages core boundary** — `src/modules/study-pages/types/entities/study-view.type.ts` holds the shared view types; `tests/study-core-boundary.test.ts` rejects fetch helpers, imports from `modules/fde`, `modules/jd` or `modules/interview-qa`, and `fde.` / `jd.` locale keys in the core `components`, `utils` and `types` folders.
- **Study pages section reveal** — `src/modules/study-pages/utils/study-reveal.util.ts` opens what hides a target, scrolls to a target by id, and opens or closes all study sections; the collapsible section uses it, on the FDE pages through the role summary; checked by `tests/study-collapsible.test.ts`.
- **Study pages collapsible section** — `src/modules/study-pages/components/StudyCollapsibleSection/StudyCollapsibleSection.vue` is a native open and close section that starts closed, opens for a link to it or into it, and has a print rule for closed content; the FDE pages use it through the role summary; checked by `tests/study-collapsible.test.ts`.
- **Study pages summary labels** — `studyPages.roleNeeds` and `studyPages.pagePurpose` in `en.json` and `vi.json` are the role summary headings; checked by `tests/study-core-locales.test.ts`.
- **Study pack API** — `GET /api/study-pages/<slug>` returns one published study pack only to a valid interview session. Without one it answers 401, or 503 when the PIN is not configured; drafts and unknown slugs answer 404. Checked by `tests/study-pages-api.test.ts`. The study pack page uses it.
- **Shared topics in a pack** — `GET /api/study-pages/<slug>` adds each topic named in `sharedTopicRefs` (`study-topics/<id>.json`) to the end of the pack's `sections`, in ref order, only after the same session and published-pack checks. A topic that cannot be read answers 500. `knowledgeBaseRefs` are returned as written, and no Q&A bank entry is read. Checked by `tests/study-pages-refs.test.ts`.
- **Study pack contents model** — `src/modules/study-pages/utils/study-toc-model.util.ts` lists a pack's sections, shared topics included, then its interview questions, questions to ask, checklist and sources. An empty closing list is left out, and the item with the given id is marked current. The closing ids hold `_`, so no section or topic id can match them. Checked by `tests/study-toc-model.test.ts`. The study pack page uses it.
- **Study checklist storage** — `src/modules/study-pages/utils/study-checklist-storage.util.ts` saves which checklist items of a study pack are ticked, in `localStorage` under `study-checklist:<slug>` as `{"v":1,"checked":[item ids]}`: no pack text, PIN or token. The entry stays when the PIN session ends, so the slug and the ticked ids can be read in that browser without the PIN. A value it cannot read, or blocked storage, reads as no progress, and a save to blocked or full storage fails; ids the pack no longer has are left out, and no ticks removes the entry. Checked by `tests/study-checklist-storage.test.ts`. The checklist boxes use it.
- **Study checklist boxes** — `src/modules/study-pages/components/StudyChecklist/StudyChecklist.vue` draws the checklist items of a study pack as boxes. The server sends them unticked and disabled; once mounted, the component reads which ones are ticked, and it saves each press through the storage util, which only this component imports. A box still ticks when the browser does not save it. **Reset checklist** asks in a modal dialog, then clears every tick and offers **Undo** until a box is pressed or the list leaves the screen. Checked by `tests/study-checklist-ui.test.ts`. The study pack page shows it in its checklist block.
- **Study pack mapping** — `src/modules/study-pages/utils/study-pack-mapping.util.ts` turns a pack into what the lesson, role summary and question card components take. Lessons come out in one language, in pack order: priority, title, summary, explanation, key points, mistakes, tables, diagrams, code examples and self-check. A first section `jd-summary` is left out of them and becomes the role summary, and interview questions become cards `iq_1`, `iq_2` and on; both keep the two languages. An absent section or question list or text comes out empty and an absent role stays absent; this does not cover `null` or a table without rows, and a missing priority stays missing. Text is left as written, not turned into HTML. It also gives the questions to ask, the checklist and the sources in one language; a source gets a link only when its address is `https:` with no user name or password, or a path that stays under `/docs/`. Checked by `tests/study-pack-mapping.test.ts` with a second made-up pack. The study pack page uses the lessons, the role summary, the question cards and the three closing lists.
- **Study pages lesson section** — `src/modules/study-pages/components/StudySection/StudySection.vue` shows the summary, explanation, key points and common mistakes of one lesson under their headings, with `components/KeyPoints/KeyPoints.vue` and `components/CommonMistakes/CommonMistakes.vue` listing one item for each point and mistake, all through `renderFdeDetail`: raw HTML in pack text shows as text, and links and images are not made into elements. Under the explanation text, `components/StudyTable/StudyTable.vue` draws each table in its own box, which scrolls sideways and takes keyboard focus, with every cell written as text. Each diagram follows as preformatted text in the frame of a code block, and nothing runs it. Each code example follows as text in the same frame, drawn by `components/CodeExample/CodeExample.vue`, with no heading and no language name. In print, long lines of code and diagrams wrap. Last, under a self-check heading, `components/SelfCheck/SelfCheck.vue` shows each question of the lesson with a button that shows and hides its answer. A part the pack leaves empty gets no heading. The study pack page uses it, without a card around each section; checked by `tests/study-page-route.test.ts`, `tests/study-pack-mapping.test.ts`, `tests/study-table.test.ts` and `tests/study-code.test.ts`.
- **Study pages code example** — `src/modules/study-pages/components/CodeExample/CodeExample.vue` draws one code example as preformatted text in a box that scrolls sideways and takes keyboard focus. Nothing runs or highlights it, and the pack's `lang` is not shown. Checked by `tests/study-code.test.ts` and `tests/study-pack-mapping.test.ts`. The study pack page uses it.
- **Study pages self-check** — `src/modules/study-pages/components/SelfCheck/SelfCheck.vue` shows one self-check question with a button that shows and hides its answer. The answer starts hidden and is left out of the page until the button is pressed. It is drawn with `renderFdeDetail`, and the question is written as text. In print the button is left out, and only an open answer shows. Checked by `tests/study-self-check.test.ts`. The study pack page uses it.
- **Study pages renderer labels** — `en.json` and `vi.json` hold the `studyPages` labels for the contents list (`toc`, `currentSection`, `openToc`), the parts of a section (`summary`, `explanation`, `keyPoints`, `commonMistakes`) and the closing block titles (`interviewQuestions`, `askInterviewer`, `checklist`, `sources`). Checked by `tests/study-renderer-locales.test.ts`. The study pack page uses the contents list labels and all of these headings.
- **Study pages component labels** — `en.json` and `vi.json` hold the `studyPages` labels for the self-check (`selfCheck`, `showAnswer`, `hideAnswer`), the detailed interview answer (`showDetail`, `hideDetail`) and the checklist reset (`resetChecklist`, `resetConfirm`, `resetWarning`, `resetDone`, `resetCancel`, `resetUndo`). Checked by `tests/study-component-locales.test.ts`. The study pack page uses all of them.
- **Study pages contents list** — `src/modules/study-pages/components/StudyToc/StudyToc.vue` shows the items it is given as a navigation list of `#id` links and marks the current one. From `md` up it is a side list; below that, a bar under the header names the current section and opens the list. Choosing an entry opens that block, scrolls to it and focuses it. The study pack page uses it for the pack's sections: the mark follows scrolling, with the last section marked at the end of the page; a section just chosen, or named in the address, stays marked until it moves. Choosing puts it in the address with no new history entry. The list keeps the marked entry in view, and a press outside the open phone list closes it. The interview questions, questions to ask, checklist and sources follow the sections, each only when the pack has entries for it. Checked by `tests/study-toc-chrome.test.ts` and `tests/study-page-route.test.ts`.
- **Study pack list API** — `GET /api/study-pages` needs no session and returns menu fields for published study packs only: slug, title, description, topic tags, order and `locked`. Pack content stays behind `GET /api/study-pages/<slug>`. Checked by `tests/study-pages-list-api.test.ts`. The study pages menu uses it.
- **Shared PIN session** — `src/modules/interview-qa/composables/use-interview-session.composable.ts` holds the PIN unlock and lock steps that `/interview` uses, and `InterviewPinGate` takes an optional title, hint and heading id; checked by `tests/interview-unlock-regression.test.ts`. The study pack page uses both.
- **Sign-in request check** — `server/utils/signInCheck.ts` holds a server check for sign-in requests. Both sign-in routes use it. Checked by `tests/auth-signin-check.test.ts` and `tests/auth-signin-routes.test.ts`.
- **Study pack loader** — `src/modules/study-pages/composables/use-study-pack.composable.ts` loads one study pack with its lock state, asks once more with the token backup after a locked first answer, and unlocks through the shared PIN session without requesting the Q&A bank. It asks again when the tab becomes visible or the page returns from the back/forward cache, and hides an open pack when the session has ended or the stored token is removed in another tab; checked by `tests/study-pack-session.test.ts`. The study pack page uses it.
- **Study pack page** — `/study-pages/<slug>` renders `src/modules/study-pages/views/StudyPackView.vue`: the PIN gate, the pack title, the role summary made from a first `jd-summary` section, one closed section for each other section showing its priority, summary, explanation, tables, diagrams, code examples, key points, common mistakes and self-check questions, then, when the pack has interview questions, a closed section with one card for each, then, drawn by `src/modules/study-pages/components/StudyClosing/StudyClosing.vue`, a closed section each for the questions to ask, the checklist and the sources when the pack has entries for them, and the ended, not-found, not-configured and failed-load screens. The checklist is a list of boxes whose ticks this browser keeps, after the PIN session ends too, with a reset that can be undone. A source with an address the page links opens in a new tab with `noopener noreferrer`; any other source shows its title only. A section link in the address opens and focuses that section. In print the sections use the full width. The page is sent with `private, no-store` and `noindex`, and answers 404 for an unknown or draft pack when the session cookie is valid. Checked by `tests/study-page-route.test.ts`. The study pages menu links to published packs.
- **Study pack open all and close all** — `src/modules/study-pages/views/StudyPackView.vue` has **Open all** and **Close all** (`studyPages.openAll`, `studyPages.closeAll`) under the role summary. They open or close every section of the pack, the role summary and the closing blocks included, and open no answer. After a press the page scrolls to hold the pressed button where it was, as far as the page can scroll. The two buttons do not print, and nothing is stored. Checked by `tests/study-open-all.test.ts`.
- **Study pages shell and role summary** — `src/modules/study-pages/components/StudyShell/StudyShell.vue` is the top bar with language and theme controls, `components/StudyJdSummary/StudyJdSummary.vue` is the flat role summary that starts closed, and `utils/study-class.util.ts` holds its heading classes; the two FDE pages and the study pack page use them; checked by `tests/study-core-shell.test.ts`.
- **FDE study view mapping** — `src/modules/fde/utils/fde-study-view.util.ts` maps an FDE entry to the shared Q&A item and a search hit to the shared snippet; the FDE study page uses it; checked by `tests/fde-study-view.test.ts`.
- **Study pages Q&A card** — `src/modules/study-pages/components/InterviewQuestion/InterviewQuestion.vue` is the shared question card with a labelled reveal, safe markdown and an optional search snippet; `variant="flat"` draws a divider line in place of the card, with an `h3` question, no text above 16 px (headings written in pack text included) and no line or stripe from pack markdown; the study pack page uses it, flat, for the interview questions, with each detailed answer closed until pressed and no button in print; the FDE study page uses it for its entry list, in the default card look; checked by `tests/study-qa-card.test.ts`.
- **FE interview study** — static bilingual prep page at `/page/fe-interview.html` (served from `public/page/`; no Vue route); a vi/en role summary from an informal brief sits under the page title; no client or company is named on the page
- **Study packs** — One study pack is published, listed on `/study-pages`, and opens with the interview PIN.
- **PIN-protected study pages** — a study pack page at `/study-pages/<slug>` opens with the same 6-digit PIN as Interview Q&A. Its PIN screen has its own title, hint and wrong-PIN message, and a missing pack has its own not-found message, in `en.json` and `vi.json`; `/interview` keeps its texts. On this page the PIN form is part of the page, under the top bar, so back, home, language and theme work while it is locked, and its error line is a lighter red in the dark theme; `/interview` keeps its full-screen dialog. Checked by `tests/study-page-route.test.ts`.
- **Study lock check** — `node scripts/check-study-lock.mjs` builds the app in a temporary copy, with made-up canary study packs added to the content, and fails if pack text reaches the public files, or an answer of the built server to a visitor who has not entered the PIN, including page metadata and error messages; also if a study page is prerendered, study page code uses browser storage, or the repo has server middleware or config handlers. It signs in with a made-up PIN, fails unless that canary pack and its topic are shown, then asks again without a session. `--content <dir>` checks another content folder. Checked by `tests/study-lock-script.test.ts`. The one exception to the storage rule is the checklist storage file: it must hold the bytes whose hash the script records. The script also runs it, in a separate process with a fake browser, with each pack text it searches for as the slug, a tick, a ticked id and an extra argument, and fails if it exports anything but its two functions, calls `setItem` with anything but the one ticked probe id, reads one of the browser globals the script lists, such as `window` or `document`, or reads, sets or deletes any other member of `localStorage` than `getItem`, `setItem` and `removeItem`. That run does not show what the file does under conditions it does not create (it needs Node 22.18 or later).
- **Static page script for closed sections** — the static study page opens a closed topic when a search matches inside it, keeps a working page on a malformed address fragment, ignores hidden targets for the contents highlight and keeps the filter control in place; checked by `tests/static-page-collapse.test.ts`.
- **Closed sections on the static study page** — the role summary and the 15 numbered sections open and close, and all start closed; a link to a block, a search match and the open-all button open it, and print styles include closed content; checked by `tests/static-page-collapse.test.ts` and `tests/static-page-jd-summary.test.ts`.
- **Flat sections on the static study page** — content inside the numbered sections is grouped by type, spacing and divider lines in place of nested boxes; code blocks, the sideways-scrolling table and buttons and filters keep their frames; the CSS rules are checked by `tests/static-page-flat-content.test.ts`.
- **Stacked table cells on the static study page** — on screens 640 px wide and narrower, each cell of a stacked table keeps its text and inline code together beside its column label; the CSS rules are checked by `tests/static-page-flat-content.test.ts`.
- **Flat sections on the study pack page** — inside a section no wrapper draws a box of its own; code blocks, the table's scroll box, buttons, checkboxes and the reset dialog keep their frames. `tests/study-flat-content.test.ts` reads the source of the view and the block components for this.
- **i18n** — `vi` / `en`, no URL prefix; locale cookie
- **Light / dark** theme
- **Shared chrome touch targets** — AppTopBar home, ThemeToggle, LocaleToggle, and BackLink use at least 44 px targets (`h-11` / `w-11` / `min-w-11`)
- **Shared chrome contrast** — LocaleToggle active locale uses `bg-accent-soft` / `text-accent-ink` (not white on accent), and `--ink-faint` is updated for at least 4.5:1 on hub surfaces (`#5f726a` light / `#8aa399` dark)

![Hub](./docs/readme/hub.png)
![Knowledge base](./docs/readme/knowledge-base.png)
![30-day plan](./docs/readme/plan.png)

## Stack

Nuxt 3 + Nitro · Vue 3 · TypeScript · Tailwind CSS · `@nuxtjs/i18n` (vi/en, `no_prefix`) · Vercel (Nitro `vercel` preset) · private Vercel Blob for plan progress

## Architecture

```text
pages/                         # thin routes → module views
src/modules/
  hub/  knowledge-base/  study-plan/  practice/  interview-qa/  study-pages/
  content/                     # Localized blocks + BlockRenderer
  core/                        # chrome, theme, locale, session
server/api/                    # Nitro endpoints
server/utils/                  # content store, auth, search, progress
scripts/                       # pull-data, export, validate
schema/                        # JSON Schema for Localized content
i18n/locales/                  # en.json / vi.json
.data/content/                 # gitignored build-time pull
```

UI module conventions (naming, new-module scaffold): [STRUCTURE.md](./STRUCTURE.md).

### Content model

KB / plan / Q&A / optional practice live in private `<private-content-repo>`. Every user-facing string is `Localized`:

```ts
type Localized<T = string> = { en: T; vi: T }
```

Docs are `{ sections: { id, title, blocks }[] }`. Block types: `heading`, `paragraph`, `list`, `callout`, `code`, `table`, `senior-answer`, `key-takeaways`, `markdown`, `thematic-break`.

Build (`predev` / `prebuild`) runs `scripts/pull-data.mjs` → `.data/content`, then `scripts/validate-study-packs.mjs` checks the study packs and writes their index, then Nitro copies that tree into server assets. The client never imports the JSON files.

The backend learning guide adds the 23rd data-only catalog topic in Infrastructure at `/docs/en/backend-learning` and `/docs/vi/backend-learning`. It contains eight connected EN/VI core chapters and optional operations, with existing nested heading TOC and full-text search via `/api/knowledge-base/docs/:slug`. Chapter 5 distinguishes observed disposable local Prisma/MySQL lab output from production behavior. Pull the paired content PR #65 before app PR #43 is published; neither PR is ready for independent merge or deploy. The 30-day frontend plan and app-side backend services are unchanged.

### APIs

| Method | Path | Auth |
|---|---|---|
| `GET` | `/api/knowledge-base/docs` | public |
| `GET` | `/api/knowledge-base/docs/:slug` | public |
| `GET` | `/api/knowledge-base/search?q=&lang=vi\|en&limit=` | public |
| `GET` | `/api/plan/days` | public |
| `GET` | `/api/plan/days/:n` | public |
| `GET` | `/api/plan/resources/:id` | public |
| `GET` | `/api/practice` | public (404 if `practice/` missing) |
| `GET` | `/api/practice/steps` | public (all steps, for search) |
| `GET` | `/api/practice/step/:id` | public (`^p\\d{2}$`, else 404) |
| `GET` | `/api/practice/progress` | public read (Blob `practice-progress.json`) |
| `GET` | `/api/practice/design` | public (404 if `practice/design/` missing) |
| `GET` | `/api/practice/design/available` | public `{ available }` |
| `GET` | `/api/practice/design/screen/:name` | public WebP fallback |
| static | `/assets/practice-design/screens/:file` | copied at pull/build |
| static | `/page/fe-interview.html` | `public/page/` at site root |
| `PUT` / `POST` | `/api/practice/progress` | edit session |
| `GET` | `/api/interview/questions` | interview session |
| `GET` | `/api/study-pages` | public (menu fields of published packs only) |
| `GET` | `/api/study-pages/:slug` | interview session (published packs only) |
| `GET` | `/api/fde` | public (404 until optional FDE data exists) |
| `GET` | `/api/fde/available` | public |
| `GET` | `/api/fde/cheat` | public (compact cheat-sheet entries) |
| `POST` | `/api/auth/interview` | body `{ passcode }` → HttpOnly cookie |
| `POST` | `/api/auth/edit` | body `{ passcode }` → HttpOnly cookie |
| `GET` | `/api/auth/session` | reports interview + edit scopes |
| `DELETE` | `/api/auth/session?scope=interview\|edit\|all` | clears cookies |
| `GET` | `/api/progress` | public read (Blob) |
| `PUT` / `POST` | `/api/progress` | edit session |

### Auth

HttpOnly cookies, 12h. **`INTERVIEW_PASSCODE` ≠ `EDIT_PASSCODE`** — one PIN does not unlock both.

- Interview cookie unlocks `GET /api/interview/questions` and `GET /api/study-pages/<slug>`
- Edit cookie unlocks plan progress writes
- Optional `PROGRESS_WRITE_TOKEN` / `x-edit-token` for progress writes
- Token HMAC secrets: `INTERVIEW_TOKEN_SECRET`, `EDIT_TOKEN_SECRET`

### i18n

`@nuxtjs/i18n`, default `vi`, strategy `no_prefix`, cookie `sf_locale`. KB routes are `/docs/:lang/:slug`. UI chrome uses locale files; document bodies come from Localized JSON.

## Data flow

```mermaid
flowchart LR
  editor[Editor] --> dataRepo["private <private-content-repo>"]
  dataRepo --> ci[CI validate Localized JSON]
  ci --> main[merge to main]
  main --> hook[GitHub Action deploy hook]
  hook --> vercel[Vercel build]
  vercel --> pull["pull-data + CONTENT_REPO_TOKEN"]
  pull --> nitro[Nitro server assets]
  nitro --> apis[Content APIs]
  apis --> pages[Nuxt pages]
```

## Page request flow

```mermaid
sequenceDiagram
  participant Browser
  participant Page as Nuxt page
  participant API as Nitro API
  participant Store as content store
  Browser->>Page: GET /docs/vi/javascript
  Page->>API: useAsyncData GET /api/knowledge-base/docs/javascript
  API->>Store: readKnowledgeDoc
  Store-->>API: Localized JSON
  API-->>Page: document
  Page-->>Browser: SSR HTML
  Note over Browser,Page: Client navigation keeps the same fetch and shows skeletons while pending
```

## PIN unlock

```mermaid
sequenceDiagram
  participant UI
  participant Auth as POST /api/auth/interview
  participant Session as GET /api/auth/session
  participant Bank as GET /api/interview/questions
  UI->>Auth: JSON passcode
  Auth-->>UI: Set-Cookie HttpOnly
  UI->>Session: cookie
  Session-->>UI: interview valid
  UI->>Bank: cookie
  Bank-->>UI: questions
```

Edit mode is the same sequence against `POST /api/auth/edit` and `PUT /api/progress`.

## Local development

**Needs:** Node 22+, npm, and either a local checkout of `<private-content-repo>` or a GitHub PAT that can read that private repo.

```bash
cp .env.example .env          # fill PINs locally; never commit secrets
# Option A — local data repo
CONTENT_LOCAL_PATH="/path/to/<private-content-repo>" npm run dev
# Option B — token pull
CONTENT_REPO_TOKEN=… npm run dev
```

| Script | What it does |
|---|---|
| `npm run dev` | `data:pull`, study pack check, then `nuxt dev` |
| `npm run build` | `data:pull`, study pack check, then `nuxt build` (Vercel preset) |
| `npm run data:pull` | Copy `CONTENT_LOCAL_PATH` or download the data repo → `.data/content` |
| `npm run data:export` | Rebuild JSON from markdown sources (maintainer / seed) |
| `npm run data:validate` | Schema-check Localized JSON |
| `npm run preview` | Not used for the Vercel preset locally |

### Environment

No secret values belong in git. Copy `.env.example` and fill locally / on Vercel.

| Variable | Where | Purpose |
|---|---|---|
| `CONTENT_REPO_TOKEN` | Vercel + optional local | Fine-grained PAT, **Contents: Read** on `<private-content-repo>` |
| `CONTENT_REPO_REF` | optional | Git ref to pull (default `main`) |
| `CONTENT_REPO_OWNER` / `CONTENT_REPO_NAME` | optional | Override data-repo coordinates |
| `CONTENT_LOCAL_PATH` | local | Checkout or export of the data repo; skips GitHub |
| `INTERVIEW_PASSCODE` | Vercel + local | 6-digit PIN for Q&A and study packs; `EDIT_PASSCODE` is used when unset |
| `EDIT_PASSCODE` | Vercel + local | 6-digit plan-edit PIN (must differ) |
| `INTERVIEW_TOKEN_SECRET` / `EDIT_TOKEN_SECRET` | Vercel; optional locally | Session signing; use 32+ random characters on Vercel so sign-ins persist |
| `PROGRESS_WRITE_TOKEN` | optional | Alternate progress write auth |
| `BLOB_READ_WRITE_TOKEN` | Vercel | Private Blob store for `/api/progress` |
| `VERCEL_DEPLOY_HOOK_URL` | **data repo** secret | Action on `main` triggers a site rebuild |

## Deploy and content updates

1. Edit JSON in **`<private-content-repo>`**.
2. PR CI validates Localized JSON.
3. Merge to `main` → Action `POST`s the Vercel deploy hook.
4. Vercel build runs `data:pull` with `CONTENT_REPO_TOKEN`, checks the study packs, copies content into Nitro, deploys.

App repo pushes also rebuild on Vercel. Content is **not** in this repo.

**Backup / integrity:** source of truth is git on the private data repo. Vercel only serves the last successful build. If a build fails, the previous deployment keeps serving. Progress JSON lives in private Blob, separate from content.

## Agent rules

The task-scoped [full decision authority rule](./AGENTS.md#full-decision-authority) applies only when Parker assigns it; all existing review, privacy, CI, and deployment gates still apply.

## License

Free for personal interview prep. Credit the source if you share it.
