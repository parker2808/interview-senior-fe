# PROJECT_CONTEXT — interview-senior-fe (Nuxt 3 app)

> **Mandatory reading for every agent** (Cursor, Codex, Claude Code, T3 Code threads, cloud agents) before touching this repo.
> Every PR to `main` must update **§8 Open items / status** and **§9 Changelog** in the same PR (CI checks that the file changes and exists at HEAD, not individual sections; label `skip-context` bypasses the check). Changes only under `docs/` are exempt.

## 1. Project overview
- **What:** Nuxt 3 app for Senior Frontend interview prep: bilingual (vi/en) knowledge base, 30-day plan, practice path, practice design gallery, PIN-protected Q&A bank. Light/dark theme.
- **Repo:** https://github.com/parker2808/interview-senior-fe · **Production:** https://parker-interview-senior-fe.vercel.app (Vercel).
- **Stack:** Nuxt 3 + Nitro, Vue 3, TypeScript, Tailwind, `@nuxtjs/i18n` (default `vi`, `no_prefix`, cookie `sf_locale`), private Vercel Blob for progress.
- **Content:** pulled at build time from the private repo `<private-content-repo>` by `scripts/pull-data.mjs` into `.data/content` (gitignored), then served by Nitro APIs. The client never imports content JSON.
- **Layout:** `pages/` thin routes, `src/modules/*` feature modules (see `STRUCTURE.md`), `server/api`, `server/utils`, `scripts/`, `schema/`, `i18n/locales/`.

## 2. Confirmed facts
| Fact | Value | Status |
|---|---|---|
| Owner / sole decision maker | Parker (GitHub `parker2808`) | confirmed |
| Content source | `<private-content-repo>` (private) | confirmed |
| Auth today | HttpOnly cookies 12h; `INTERVIEW_PASSCODE` and `EDIT_PASSCODE` are different PINs | README |
| GitHub OAuth login restricted to `parker2808` | **In development** (PR #27, do not touch) | confirmed |
| Accent-insensitive Vietnamese search, write authorization in individual API handlers, CDN caching | confirmed features | Parker, 2026-10 |
| Metrics | none; personal tool, don't invent | Parker |

## 3. Forbidden / hard rules
- Never commit Parker's phone number or personal email. Use `<email>` and `<phone>` placeholders.
- Never commit, paste, or log secrets (passcodes, token secrets, `CONTENT_REPO_TOKEN`, Vercel/Blob tokens, deploy hook URLs).
- Never merge to `main` without Parker's explicit approval ("merge"). Open a PR and stop.
- Never touch PR #27 in `interview-senior-fe` (GitHub OAuth work, in development).
- Vietnamese content must read naturally, never a literal translation of the English.
- Never invent facts, metrics, or confirmations. Mark unknowns as **(uncertain)**.

## 4. UI rules
- Mobile: wide tables scroll horizontally **inside the table only**; the page itself never scrolls sideways.
- Split layouts (e.g. KB, plan): the top nav stays visible; the left menu is a single scroll area (no nested scrollbars).
- All UI chrome strings go in `i18n/locales/en.json` and `vi.json`; document text comes from Localized JSON.
- Follow module conventions in `STRUCTURE.md`.

## 5. Workflow
- One task = one branch (or worktree) = one PR to `main`. Never push to `main` directly.
- Install: `npm ci`. Dev: `npm run dev` (runs pull-data; uses either `CONTENT_LOCAL_PATH` pointing to a local content checkout or `CONTENT_REPO_TOKEN` in env, never committed).
- Checks before PR: `npm test`, `npm run build` when relevant, `npm run data:validate` for content-shape changes.
- Reports to Parker are in Vietnamese, plain language.

## 6. Multi-agent coordination
- A coordinating agent splits work with `delegate_task`; each sub-agent is its own thread and gets a self-contained brief (it cannot see the parent's history), so include all needed context and point it at this file.
- Each agent works on its own branch or git worktree (`git worktree add ../interview-senior-fe-<task> -b <type>/<task>`). Never edit another agent's branch.
- Stay in your task's scope; record decisions and open questions here in the same PR.
- App and data are linked: a change in the content shape needs coordinated PRs in both repos, and the data PR merges only when Parker approves.

## 7. Future work
- Finish GitHub OAuth (PR #27) — Parker's call.
- Portfolio case study lives outside this repo (Parker's portfolio).

## 8. Open items / status

- Branch docs/study-pack-published / Phase 38: README EN/VI and docs/study-pack-template.md note that a study pack is published, listed on `/study-pages`, and opens with the interview PIN. No merge in this pass.
- Branch fix/filter-button-contrast: Selected interview filter buttons stay readable in the dark theme; checked by tests/interview-filter-contrast.test.ts. No merge in this pass.
- Branch fix/pin-button-contrast: The PIN form button text is readable in the dark theme; checked by tests/interview-pin-gate-contrast.test.ts. No merge in this pass.
- Branch fix/signin-check-routes: The two sign-in routes now run the shared server check; checked by tests/auth-signin-routes.test.ts. No merge in this pass.
- Branch refactor/signin-check: Added a server check for sign-in requests, not used by a route yet; checked by tests/auth-signin-check.test.ts. No merge in this pass.
- Branch refactor/signin-headers: The two sign-in routes now answer same-origin pages only; checked by tests/auth-signin-headers.test.ts. No merge in this pass.
- Branch refactor/session-key-config / Part A: sign-in session setup now comes from server configuration, or a temporary value when none is set; checked by tests/auth-session-key.test.ts. No API change. No merge in this pass.
- Branch feat/study-menu-packs / Phase 32c: /study-pages lists published study packs after the static and FDE entries, checked by tests/study-pages-menu-packs.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch feat/study-menu-merge / Phase 32b: study-pages-merge.util.ts turns the pack list into menu cards, checked by tests/study-pages-merge.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-menu-labels / Phase 32a: en.json and vi.json have the menu labels for locked, list loading and list error, checked by tests/study-pages-menu-locales.test.ts. No page uses them yet. No merge in this pass.
- Branch docs/study-pack-template / Phase 33: docs/study-pack-template.md and tests/study-pack-template.test.ts give authors a pack template, checklist and validator check on the example; README EN/VI and docs/README.md link it. No merge in this pass.
- Branch feat/study-pack-flat-content / slice FL2b: interview questions on the study pack page are flat, and tests/study-flat-content.test.ts guards the sections against frames. No merge in this pass.
- Branch feat/study-pages-flat-card / slice FL2a: the shared question card takes variant="flat", checked by tests/study-qa-card.test.ts; no page passes it yet. No merge in this pass.
- Branch feat/fde-cheat-sheet-collapse / slice K3: the three FDE cheat sheet groups are collapsible and start open, checked by tests/study-cheat-sections.test.ts. No merge in this pass.
- Branch feat/fde-study-menu / slice FDE-7: /study-pages lists the FDE study page as a Vue entry after the static page, checked by tests/study-pages-menu.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch chore/remove-fde-markdown-reexport / slice F4: the FDE markdown re-export is deleted and the JD study view imports renderFdeDetail from study-pages, checked by tests/fde-markdown.test.ts. No merge in this pass.
- Branch feat/fde-study-card / slice F2: the FDE study page draws its entries with the shared InterviewQuestion card through the FDE adapter, checked by tests/fde-study-view.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch feat/study-pack-open-all / slice K4: the study pack page has Open all and Close all for its sections and role summary, checked by tests/study-open-all.test.ts. No merge in this pass.
- Branch feat/study-checklist-on-page / slice 5b-ui-c: the study pack page shows the checklist as boxes whose ticks stay in this browser, with a reset that can be undone, checked by tests/study-page-route.test.ts and tests/study-checklist-ui.test.ts. No merge in this pass.
- Branch feat/study-checklist-reset / slice 5b-ui-b: the checklist component asks before a reset in a modal dialog and offers undo, checked by tests/study-checklist-ui.test.ts. No page shows it yet. No merge in this pass.
- Branch feat/study-checklist-boxes / slice 5b-ui-a: StudyChecklist.vue draws the checklist items of a study pack as boxes and saves the ticked ids through the storage util, checked by tests/study-checklist-ui.test.ts. No page shows it yet. No merge in this pass.
- Branch feat/study-checklist-storage / slice 5b-storage: study-checklist-storage.util.ts saves the ticked checklist item ids of a study pack in this browser, and scripts/check-study-lock.mjs allows browser storage in study page code only for that file at its reviewed bytes, running it on the pack texts; checked by tests/study-checklist-storage.test.ts and tests/study-lock-script.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-pack-closing-blocks / slice 5a2-close-b: the study pack page ends with closed blocks for the questions to ask, the checklist (a plain list, nothing saved) and the sources, each only when the pack has entries and listed in the contents only then. Checked by tests/study-page-route.test.ts and tests/study-pack-mapping.test.ts. Nothing links to the page yet. No merge in this pass.
- Branch feat/study-pack-closing-model / slice 5a2-close-a: study-pack-mapping.util.ts also gives the questions to ask, checklist and sources of a study pack, and links a source only for an https: address or a path under /docs/, checked by tests/study-pack-mapping.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-pack-interview-questions / slice 5a2-qa: the study pack page shows the interview questions of a pack in a closed block after the lessons, listed in the contents only when the pack has any; each detailed answer is in the page only while open. Checked by tests/study-page-route.test.ts and tests/study-pack-mapping.test.ts. Nothing links to the page yet. No merge in this pass.
- Branch feat/study-pack-self-check-in-lesson / slice 5a1-self (lesson): the study pack page asks the self-check questions of a lesson after its common mistakes, each answer hidden until a press, checked by tests/study-self-check.test.ts and tests/study-page-route.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-self-check / slice 5a1-self (component): SelfCheck draws one self-check question of a study pack with its answer hidden until a press, checked by tests/study-self-check.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-pack-code-in-lesson / slice 5a1-code (lesson): the study pack page shows the code examples of a lesson as text under the explanation, after its tables and diagrams, checked by tests/study-code.test.ts and tests/study-page-route.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-code-example / slice 5a1-code (component): CodeExample draws one code example of a study pack as text, checked by tests/study-code.test.ts and tests/study-pack-mapping.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-component-labels / slice R-locales-b: en.json and vi.json have the studyPages labels for the self-check, the detailed interview answer and the checklist reset, checked by tests/study-component-locales.test.ts. No page uses them yet. No merge in this pass.
- Branch feat/study-pack-diagrams / slice 4d-table (diagrams): the study pack page shows the diagrams of a lesson as preformatted text under the explanation, and long code lines wrap in print, checked by tests/study-page-route.test.ts and tests/study-pack-mapping.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-tables / slice 4d-table (tables): the study pack page draws the tables of a lesson under the explanation, each in a box that scrolls sideways, checked by tests/study-table.test.ts and tests/study-page-route.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-common-mistakes / slice 4d-points (common mistakes): the study pack page lists the common mistakes of a lesson under the key points, through the safe markdown renderer, checked by tests/study-page-route.test.ts and tests/study-pack-mapping.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-key-points / slice 4d-points (key points): the study pack page lists the key points of a lesson through the safe markdown renderer, checked by tests/study-page-route.test.ts and tests/study-pack-mapping.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-lesson-section / slice 4d-section (lesson section): StudySection.vue shows a lesson summary and explanation on the study pack page through the safe markdown renderer, with a priority chip and no card, checked by tests/study-page-route.test.ts and tests/study-pack-mapping.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-role-summary / slice 4d-section (role summary): the study pack page draws a first jd-summary section as the role summary above the lessons, checked by tests/study-page-route.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-question-cards / slice 4d-map-b: study-pack-mapping.util.ts also turns the interview questions of a study pack into question cards, checked by tests/study-pack-mapping.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-pack-mapping / slice 4d-map-a: study-pack-mapping.util.ts turns a study pack into the lessons and the role summary for the pack components, checked by tests/study-pack-mapping.test.ts with a second fictional pack. No page uses it yet. No merge in this pass.
- Branch feat/study-toc-current / slice 4c-toc-b2: on the study pack page the marked entry of the contents list follows scrolling, and the list keeps it in view and closes on a press outside, checked by tests/study-page-route.test.ts and tests/study-toc-chrome.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-toc-view / slice 4c-toc-b1: the study pack page shows the contents list of the pack's sections, marks the chosen one and names it in the address, checked by tests/study-page-route.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-lock-crawl / slice PIN 4b-2: the study lock check now starts the built server and fails if pack text reaches an answer to a visitor who has not entered the PIN, page metadata or an error message, and it reads the canary pack back after signing in; checked by tests/study-lock-script.test.ts. No real pack exists. No merge in this pass.
- Branch feat/study-lock-check / slice PIN 4b-1: scripts/check-study-lock.mjs builds the app with fictional canary study packs in a temporary copy and fails if pack text reaches the public files, a study page is prerendered or study page code uses browser storage; checked by tests/study-lock-script.test.ts. It does not ask the built server yet (PIN 4b-2). No real pack exists. No merge in this pass.
- Branch feat/study-toc-component / slice 4c-toc-a: StudyToc.vue shows the study page contents as a side list, or below md as a sticky bar with a list, checked by tests/study-toc-chrome.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-renderer-labels / slice R-locales-a: en.json and vi.json have the studyPages labels for the contents list, the parts of a section and the closing block titles, checked by tests/study-renderer-locales.test.ts. No page uses them yet. No merge in this pass.
- Branch feat/study-toc-model / slice 4c-model: study-toc-model.util.ts builds the contents list of a study pack from its sections and the closing lists that have entries, checked by tests/study-toc-model.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-pack-shared-topics / slice PIN 5c: the study pack API adds the shared topics a pack names to its sections after the session and published-pack checks, checked by tests/study-pages-refs.test.ts. Knowledge-base refs are not resolved and no real pack exists. No merge in this pass.
- Branch fix/study-gate-top-bar: on the study pack page the PIN form is part of the page under the top bar, not a dialog over it, and its error line is a lighter red in the dark theme; /interview keeps its dialog and colours; checked by tests/study-page-route.test.ts and tests/interview-unlock-regression.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-texts / slice PIN 4a-locales: the study pack PIN screen has its own title, hint and wrong-PIN message in en.json and vi.json, and a missing pack has its own message; /interview texts are unchanged; checked by tests/study-page-route.test.ts. Nothing links to the page and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-page / slice PIN 4a-3b: /study-pages/<slug> renders the study pack screen with private, no-store, a 404 for a missing pack and section links from the address, checked by tests/study-page-route.test.ts. Nothing links to it and no real pack exists. Nothing checked on a phone. No merge in this pass.
- Branch feat/study-pack-view / slice PIN 4a-3a: StudyPackView.vue shows one study pack with its PIN gate, sections and other lock states, checked by tests/study-page-route.test.ts. No page uses it yet. No merge in this pass.
- Branch feat/study-pack-session-end / slice PIN 4a-2: use-study-pack.composable.ts rechecks the session and clears an open pack when it has ended, and InterviewPinGate takes an optional heading id; checked by tests/study-pack-session.test.ts and tests/interview-unlock-regression.test.ts. No page uses the loader yet. No merge in this pass.
- Branch feat/study-pack-loader / slice PIN 4a-1: use-study-pack.composable.ts loads one study pack with its lock state through the pack API and the shared PIN session, checked by tests/study-pack-session.test.ts. No page uses it yet. No merge in this pass.
- Branch refactor/shared-pin-session / slice PIN 3c: the PIN unlock and lock steps moved to use-interview-session.composable.ts and InterviewPinGate takes an optional title and hint; /interview behaves as before, checked by tests/interview-unlock-regression.test.ts. No study page uses them yet. No merge in this pass.
- Branch feat/study-pack-list-api / slice PIN 3b: GET /api/study-pages returns menu fields for published study packs without a session, proved by tests/study-pages-list-api.test.ts. No page calls it and no real pack exists. No merge in this pass.
- Branch feat/study-pack-detail-api / slice PIN 3a: GET /api/study-pages/<slug> serves a published study pack only to a valid interview session, proved by tests/study-pages-api.test.ts. No page calls it and no real pack exists. No merge in this pass.
- Branch feat/fde-study-shell-summary / slice FDE-6: both FDE pages render the shared study shell and the role summary, which starts closed, checked by tests/fde-jd-summary.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch feat/study-shell-summary / slice C4: added StudyShell and the flat StudyJdSummary, which starts closed, checked by tests/study-core-shell.test.ts. No view uses them yet. No merge in this pass.
- Branch feat/fde-jd-summary / slice FDE-5: generic FDE role summary strings and builder added, checked by tests/fde-jd-summary.test.ts. No page shows the summary yet. No merge in this pass.
- Branch feat/fde-study-view / slice F1: added src/modules/fde/utils/fde-study-view.util.ts, proved by tests/fde-study-view.test.ts. No view uses it yet. No merge in this pass.
- Branch feat/study-qa-card / slice C5: added the shared InterviewQuestion card, proved by tests/study-qa-card.test.ts. No view uses it yet; not browser-checked. No merge in this pass.
- Branch feat/study-collapsible-section / slice K1b: added the shared collapsible study section, which starts closed, checked by tests/study-collapsible.test.ts. No view uses it yet. Nothing checked on an iPhone. No merge in this pass.
- Branch feat/study-reveal-util / slice K1a: added the study section reveal util, checked by tests/study-collapsible.test.ts. No view uses it yet. No merge in this pass.
- Branch fix/static-page-table-cells / slice FL1b: stacked table cells on the static study page keep text and inline code together at 640 px and narrower (CSS only); checked by tests/static-page-flat-content.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch fix/static-page-flat-sections / slice FL1: content inside the numbered sections of the static study page is flat (CSS only); checked by tests/static-page-flat-content.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch feat/static-page-collapse-markup / slice K2b: the role summary and the 15 numbered sections of the static study page are native collapsible blocks, none starts open, and the open-all and close-all buttons cover them; checked by tests/static-page-collapse.test.ts and tests/static-page-jd-summary.test.ts. Nothing checked on an iPhone. No merge in this pass.
- Branch docs/study-content-flatten / slice FL0: added the spec for flat content inside study sections, with index and README rows. Docs only; nothing in it is built. No merge in this pass.
- Branch feat/fde-study-pages-redirects / slice FDE-4: vercel.json redirects the four old /fde addresses to /study-pages/fde and the old route pages are removed, checked by tests/fde-route-move.test.ts. Live redirect behaviour is checked on the deploy, not by the tests. No merge in this pass.
- Branch feat/static-page-collapse-script / slice K2a: the static study page script now opens what hides a linked or searched block, survives a malformed address fragment and keeps the filter control in place, checked by tests/static-page-collapse.test.ts. No markup changed yet. No merge in this pass.
- Branch feat/study-pack-build-hook / slice 2d-b: predev and prebuild run scripts/validate-study-packs.mjs after the content pull, proved by tests/study-pack-index.test.ts. No route or API reads the index yet. No merge in this pass.
- Branch fix/fde-hash-reveal / FDE deep link: the FDE study page now reveals a hash entry after it mounts, so an entry past the first 30 is reached on first load, checked by tests/fde-hash-reveal.test.ts. No merge in this pass.
- Branch feat/study-pack-index-script / slice 2d-a: scripts/validate-study-packs.mjs checks a content folder's study packs and shared topics and writes study-packs/index.json, proved by tests/study-pack-index.test.ts. No build hook runs it yet. No merge in this pass.
- Branch feat/fde-study-pages-hub-card / slice FDE-3: the hub FDE card now opens /study-pages/fde, checked by tests/hub-study-pages-card.test.ts. /fde stays; redirects are unchanged. No merge in this pass.
- Branch feat/fde-study-pages-links / slice FDE-2: the FDE view links and the search shortcut skip now cover /study-pages/fde, checked by tests/fde-route-move.test.ts. /fde stays; the hub card and redirects are unchanged. No merge in this pass.
- Branch feat/study-pack-set-checks / slice 2c-pub-a2: scripts/lib/study-pack-validate.mjs checks shared topic blocks and reports duplicate pack slugs, duplicate shared topics and stale shared-topic, related-page and /docs/ links, proved by tests/study-pack-validate.test.ts. No build hook or script calls it yet. No merge in this pass.
- Branch feat/study-pack-content-rules / slice 2c-pub-a1: scripts/lib/study-pack-validate.mjs requires learning content beyond jd-summary on published packs and rejects duplicate section, shared-topic and checklist ids, proved by tests/study-pack-validate.test.ts. No build hook or script calls it yet. No merge in this pass.
- Branch feat/fde-study-pages-routes / slice FDE-1: added noindex route pages for /study-pages/fde and /study-pages/fde/cheat-sheet around the FDE views, checked by tests/fde-route-move.test.ts. /fde stays; links, the search shortcut, the hub card and redirects are unchanged. No merge in this pass.
- Branch feat/study-pack-published-rules / slice 2c-pub-b: scripts/lib/study-pack-validate.mjs reserves slug fde and requires a first jd-summary section on published packs, proved by tests/study-pack-validate.test.ts. No build hook or script calls it yet. No merge in this pass.
- Branch feat/study-kb-refs / slice 2c: findStaleKnowledgeBaseRefs in scripts/lib/study-pack-validate.mjs rejects stale knowledge-base refs, proved by tests/study-pack-validate.test.ts. No build hook or script calls it yet. No merge in this pass.
- Branch feat/study-core-labels / slice C3: added the studyPages.roleNeeds and studyPages.pagePurpose labels (en, vi) and tests/study-core-locales.test.ts. No view uses them yet. No merge in this pass.
- Branch feat/study-view-types / slice C2: added the shared study view types and tests/study-core-boundary.test.ts, which guards the study-pages core folders. No view changed. No merge in this pass.
- Branch feat/study-pack-shape / slice 2b-shape: tests/fixtures/study-packs/valid-shape/pack.json passes the validator, and tests/study-pack-validate.test.ts fails copies with a missing en/vi or an unsafe link scheme. Validator unchanged; no build hook yet. No merge in this pass.
- Branch feat/study-markdown-core / slice C1: renderFdeDetail moved to src/modules/study-pages/utils/study-markdown.util.ts with plainStudyText; the FDE util re-exports it, proved by tests/fde-markdown.test.ts. No view changed. No merge in this pass.
- Branch fix/markdown-escaping: the study detail renderer now escapes source text consistently; covered by tests/markdown-escaping.test.ts.
- Branch `fix/static-page-summary-flat`: the static page role summary is flat (no nested boxes), with passage headings; `tests/static-page-jd-summary.test.ts` updated. No merge in this pass.
- Branch feat/study-pack-validate / slice 2b-validate: scripts/lib/study-pack-validate.mjs validates a study pack against the schema and checks source links, proved by tests/study-pack-validate.test.ts. No fixture or build hook yet. No merge in this pass.
- Branch `feat/static-page-role-summary` / slice S0: vi/en informal-brief role summary block under the static page title in `public/page/`; `tests/static-page-jd-summary.test.ts`; README EN/VI updated. No merge in this pass.
- Branch feat/study-pack-types / slice 2a-types: study-pack.type.ts exports StudyPack, StudySection, and StudyPackIndex, with field names checked against the schema by tests/study-pack-schema.test.ts. No validator yet. No merge in this pass.
- Branch feat/study-pack-schema / slice 2a-schema: schema/study-pack.schema.json holds the closed study-pack field list and rejects unknown fields, proved by tests/study-pack-schema.test.ts. No types or validator yet. No merge in this pass.
- Branch feat/hub-study-pages-card / slice 1c: hub card study-pages links to /study-pages and hub.studyPagesTitle, hub.studyPagesDesc, and hub.studyPagesCta exist in en.json and vi.json, proved by tests/hub-study-pages-card.test.ts. No merge in this pass.
- Branch feat/study-pages-menu / slice 1b: /study-pages renders StudyPagesMenu.vue with static entries only, Open links at least 44 px, proved by tests/study-pages-menu-view.test.ts. No merge in this pass.
- Branch feat/study-pages-menu-locales / slice 1b-locales: studyPages title, open, empty, and vietnameseOnly keys exist in en.json and vi.json, proved by tests/study-pages-menu-locales.test.ts. No merge in this pass.
- Branch feat/shared-chrome-contrast / slice 1d-contrast: LocaleToggle active pair is bg-accent-soft text-accent-ink, and --ink-faint is #5f726a light / #8aa399 dark, proved by tests/shared-chrome-contrast.test.ts. No merge in this pass.
- JD modules fall back to FDE when the index is missing. Edit-mode Delete and Restore controls hand off to the bot: without an action-token issuer, they show a copyable owner command and a plain bot-chat link if configured. Only a verified edit session can list archived modules and deadlines; active lists and search hide them. The web never mutates module data. Bot action deep links, owner-scoped action-token issuance and comparison remain unimplemented; the existing `jd_` token is for job review only.
- FDE app rev1 A1-A4: safe detail Markdown preserves fenced code/ASCII spacing, search expands aliases within longer queries, and Escape yields to dialogs. App-only checks do not replace the parent's paired content checks or mobile visual review; no commit, push, merge or deploy in this implementation pass.
- FDE route and optional content endpoint are paired with a separate data PR. Merge data first, app second only after Parker's approval. Fresh offline reload is not supported; search continues on an already loaded page.
- Backend guide PR #43 documents the round-five EN/VI guide on the existing route and new 23rd catalog entry (22 on `main`); it depends on content PR #65. The paired content now distinguishes local Prisma lab output from expected/live behavior. Neither PR may be merged or deployed to production independently. No route, scope or feature-flag behavior changes.
- Agent rules: `AGENTS.md` is canonical; `AGENT_RULES.md` points to it. `docs/LESSONS.md` records new lessons. Branch and secret-scan guardrails are in place.
- `AGENTS.md` sync PR aligns approved-plan merge wording with `<private-memory-repo>` (dead quiet-hours window removed, approved-plan exception register pointers); documentation only.
- Docs rollout (branch `docs/agent-presentation-skills`): README start-here table, `docs/README.md` index, `CLAUDE.md` entry, `.agents/skills/` (with `.claude/skills` as a symlink) for content validation, bilingual content, plan changes, and local gate — docs only; no runtime change until merged.
- PR #34 review fixes: context-file existence check, accurate CI wording, private source placeholder, and corrected auth/local-dev descriptions.
- Branch feat/backlink-44px / slice 1d-back: BackLink uses at least a 44 px target (h-11 / w-11), proved by tests/shared-chrome-size.test.ts. No merge in this pass.
- Branch feat/shared-chrome-44px / slice 1d: AppTopBar home, ThemeToggle, and LocaleToggle use at least 44 px targets (h-11 / w-11 / min-w-11), proved by tests/shared-chrome-size.test.ts. BackLink stays on slice 1d-back. No merge in this pass.
- Branch fix/static-page-remove-client-name / slice ANON1: the static study page names no client or company, its file is now public/page/fe-interview.html, and vercel.json redirects the old address with status 301, checked by tests/study-pages-menu.test.ts and tests/fde-route-move.test.ts. Live redirect behaviour is checked on the deploy, not by the tests. No merge in this pass.
- Branch `t3/study-pages-static-list` / PR #56: typed static study-pages menu list (`STUDY_PAGE_MENU_ENTRIES`) and `tests/study-pages-menu.test.ts` keep `public/page/*.html` and menu entries in sync; static study page menu descriptions are user-facing EN/VI descriptions for the slice 1b menu; no `/study-pages` route in slice 1a.
- The first static study page branch added the static FE interview study HTML at `/page/fe-interview.html` via `public/page/`; README EN/VI updated. Production URL not verified until an approved deploy.
- (uncertain) anything not confirmed by Parker is listed here before acting on it.

## 9. Changelog
- 2027-01-02: Phase 38 — README EN/VI and study-pack-template.md note that a study pack is published, listed on `/study-pages`, and opens with the interview PIN; this context updated.
- 2027-01-02: Selected interview filter buttons stay readable in the dark theme; checked by tests/interview-filter-contrast.test.ts.
- 2027-01-01: The PIN form button text is readable in the dark theme; checked by tests/interview-pin-gate-contrast.test.ts.
- 2027-01-01: The two sign-in routes now run the shared server check; checked by tests/auth-signin-routes.test.ts. No merge in this pass.
- 2027-01-01: Added a server check for sign-in requests, not used by a route yet; checked by tests/auth-signin-check.test.ts. No merge in this pass.
- 2027-01-01: The two sign-in routes now answer same-origin pages only; checked by tests/auth-signin-headers.test.ts.
- 2027-01-01: Part A session key — sign-in session setup now comes from server configuration, or a temporary value when none is set; checked by tests/auth-session-key.test.ts. No API change. No merge in this pass.
- 2027-01-01: Phase 32c — the study pages menu lists published packs; view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2027-01-01: Phase 32b — added the menu merge util; util, test, README EN/VI and this context updated. No merge in this pass.
- 2027-01-01: Phase 32a — added the study menu list labels; both locale files, test, README EN/VI and this context updated. No merge in this pass.
- 2027-01-01: Phase 33 — study pack authoring template and checklist in docs/study-pack-template.md; tests/study-pack-template.test.ts; README EN/VI, docs/README.md and this context updated. No merge in this pass.
- 2027-01-01: Slice FL2b — flat interview questions on the study pack page; view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2027-01-01: Slice FL2a — flat look for the shared question card; card, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice K3 — collapsible FDE cheat sheet groups; view, new test, one case of tests/fde-jd-summary.test.ts, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice FDE-7 — the study pages menu lists the FDE study page; entry type, menu source, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice F4 — removed the FDE markdown re-export; view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice F2 — the FDE study page uses the shared Q&A card; view, rendering tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice K4 — open all and close all on the study pack page; view, both locale files, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5b-ui-c — study pack page shows the saved checklist; view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5b-ui-b — checklist reset dialog and undo; component, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5b-ui-a — checklist boxes component; component, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5b-storage — checklist progress storage and the matching study lock check rule; util, script, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a2-close-b — StudyClosing draws questions to ask, checklist and sources; component, view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a2-close-a — closing lists view model and source link rule; util, type, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a2-qa — StudyPackView draws interview questions with the InterviewQuestion card; view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a1-self (lesson) — StudySection shows self-check questions with SelfCheck; component, three tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a1-self (component) — added SelfCheck; component, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a1-code (lesson) — StudySection shows code examples with CodeExample; component, three tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 5a1-code (component) — added CodeExample; component, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice R-locales-b — added the study page component labels; en.json, vi.json, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-table (diagrams) — StudySection shows diagrams as preformatted text and wraps code in print; component, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-table (tables) — added StudyTable and used it in StudySection; two components, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-points (common mistakes) — added CommonMistakes and used it in StudySection; two components, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-points (key points) — added KeyPoints and used it in StudySection; two components, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-section (lesson section) — added StudySection and used it in the pack view; component, view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-section (role summary) — the pack view shows StudyJdSummary and takes its lessons from the mapping util; view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-map-b — added the study pack question cards to the mapping; util, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4d-map-a — added the study pack mapping; type, util, test, fixture, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4c-toc-b2 — the contents list of the study pack page follows scrolling; view, component, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4c-toc-b1 — put the contents list on the study pack page; view, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice PIN 4b-2 — the study lock check now also reads the answers of the built server; script, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice PIN 4b-1 — added the study lock check for the public files; script, fixture, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-31: Slice 4c-toc-a — added the study page contents list component; component, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice R-locales-a — added the study page renderer labels; en.json, vi.json, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice 4c-model — added the study pack contents model; type, util, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 5c — the study pack API now adds shared topics to a pack; test, README EN/VI, the study-pages core spec and this context updated. No merge in this pass.
- 2026-12-30: Study pack PIN form moved under the top bar, with a readable error line in the dark theme; gate, view, two tests, README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 4a-locales — added the study pack page texts in vi and en; view, test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 4a-3b — added the study pack page at /study-pages/<slug>; test, README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 4a-3a — added the study pack screen and its test; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 4a-2 — the study pack loader rechecks the session and clears the pack when it ends; the PIN gate takes an optional heading id; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 4a-1 — added the study pack loader composable with its test; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 3c — moved the PIN unlock and lock steps into a shared composable and added optional gate texts with a regression test; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 3b — added the study pack list API and its tests; README EN/VI, the study-pages core spec and this context updated. No merge in this pass.
- 2026-12-30: Slice PIN 3a — added the session-gated study pack detail API and its tests; README EN/VI, the study-pages core spec and this context updated. No merge in this pass.
- 2026-12-30: Slice FDE-6 — moved both FDE views onto the study shell and added the closed role summary; test, READMEs and this context updated. No merge in this pass.
- 2026-12-30: Slice C4 — added the study shell, the role summary and their test; READMEs and this context updated. No merge in this pass.
- 2026-12-30: Slice FDE-5 — added the FDE role summary strings, builder and tests/fde-jd-summary.test.ts; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice F1 — added the FDE study view adapter and its tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice C5 — added the shared study Q&A card and its test; README and this context updated. No merge in this pass.
- 2026-12-30: Slice K1b — added the collapsible study section and its tests; READMEs and this context updated. No merge in this pass.
- 2026-12-30: Slice K1a — added the study section reveal util and its test; READMEs and this context updated. No merge in this pass.
- 2026-12-30: Slice FL1b — kept stacked table cell content together on the static study page; README EN/VI, test and this context updated. No merge in this pass.
- 2026-12-30: Slice FL1 — flattened content inside the sections of the static study page; README EN/VI, test and this context updated. No merge in this pass.
- 2026-12-30: Slice ANON1 — made the static study page generic, renamed it and redirected the old address; README EN/VI, tests and this context updated. No merge in this pass.
- 2026-12-30: Slice K2b — added collapsible sections, closed on load, to the static study page; README EN/VI, tests and this context updated. No merge in this pass.
- 2026-12-30: Slice FL0 — added the flat section content spec; docs index, README and this context updated. No merge in this pass.
- 2026-12-30: Slice FDE-4 — added the /fde redirects in vercel.json and removed the old route pages; README, tests and this context updated. No merge in this pass.
- 2026-12-30: Slice K2a — prepared the static study page script for closed sections; README EN/VI, test and this context updated. No merge in this pass.
- 2026-12-30: Slice 2d-b — wired the study-pack check into predev and prebuild; READMEs and this context updated. No merge in this pass.
- 2026-12-30: FDE deep link fix — the first hash reveal waits for mount; test, README, lessons and this context updated. No merge in this pass.
- 2026-12-30: Slice 2d-a — added the study-pack check script and its tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice FDE-3 — pointed the hub FDE card at /study-pages/fde; README, tests and this context updated. No merge in this pass.
- 2026-12-30: Slice FDE-2 — pointed the FDE view links at /study-pages/fde and added the new addresses to the search shortcut skip; README, tests and this context updated. No merge in this pass.
- 2026-12-30: Slice 2c-pub-a2 — added the shared-topic, set and internal-link checks with fixtures and tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice 2c-pub-a1 — added the learning-content and duplicate-id rules and their tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice FDE-1 — added the /study-pages/fde route pages and tests/fde-route-move.test.ts; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Slice 2c-pub-b — added the reserved slug and published-pack summary checks and their tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice 2c — added the stale knowledge-base ref check and its tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice C3 — added the two study pages summary labels and tests/study-core-locales.test.ts; README and this context updated. No merge in this pass.
- 2026-12-30: Slice C2 — added study-view.type.ts and tests/study-core-boundary.test.ts; README and this context updated. No merge in this pass.
- 2026-12-30: Slice 2b-shape — added the valid-shape study-pack fixture and its tests; README and this context updated. No merge in this pass.
- 2026-12-30: Slice C1 — moved the safe markdown renderer to study-pages and added plainStudyText; extended tests/fde-markdown.test.ts; README and this context updated. No merge in this pass.
- 2026-12-30: Hardened markdown escaping in the study detail renderer and added tests. No content or view changed.
- 2026-12-30: Flattened the role summary on the static study page; updated `tests/static-page-jd-summary.test.ts`. No merge in this pass.
- 2026-12-30: Slice 2b-validate — added scripts/lib/study-pack-validate.mjs and tests/study-pack-validate.test.ts; README and this context updated. No merge in this pass.
- 2026-12-30: Slice S0 — vi/en informal-brief role summary under the static study page title; added `tests/static-page-jd-summary.test.ts`; README EN/VI and this context updated. No merge in this pass.
- 2026-12-30: Sync `AGENTS.md` with approved-plan merge and deploy wording from `<private-memory-repo>` exceptions register; remove obsolete quiet-hours merge window text. Documentation only.
- 2026-12-30: Slice 2a-types — added study-pack.type.ts and extended tests/study-pack-schema.test.ts; README and this context updated. No merge in this pass.
- 2026-12-30: Slice 2a-schema — added schema/study-pack.schema.json and tests/study-pack-schema.test.ts; README and this context updated. No merge in this pass.
- 2026-12-30: Slice 1c — added hub study-pages card and hub locale keys; README and this context updated. No merge in this pass.
- 2026-12-30: Slice 1b — added /study-pages and StudyPagesMenu.vue for static entries; both READMEs mention /study-pages; added tests/study-pages-menu-view.test.ts; this context updated. No merge in this pass.
- 2026-12-28: Slice 1b-locales — added studyPages menu locale keys in en.json and vi.json; added tests/study-pages-menu-locales.test.ts; README and this context updated. No merge in this pass.
- 2026-12-28: Slice 1d-contrast — LocaleToggle active contrast and --ink-faint tokens updated; added tests/shared-chrome-contrast.test.ts; README and this context updated. No merge in this pass.
- 2026-12-28: Slice 1d-back — raised BackLink to at least a 44 px target; extended tests/shared-chrome-size.test.ts; README and this context updated. No merge in this pass.
- 2026-12-28: Slice 1d HOLD fix — removed LocaleToggle outer p-0.5 so the 44 px buttons fit the AppTopBar h-12 row; size test updated. No merge in this pass.
- 2026-12-28: Slice 1d — raised AppTopBar home, ThemeToggle, and LocaleToggle to at least 44 px targets; added tests/shared-chrome-size.test.ts; README and this context updated. No merge in this pass.
- 2026-12-28: PR #56 — static study page menu descriptions in `STUDY_PAGE_MENU_ENTRIES` are user-facing prep copy (React/Angular, state, performance, TypeScript, finance-project frontend) for slice 1b; titles unchanged. No merge in this pass.
- 2026-12-28: Added typed static study-pages menu source (`src/modules/study-pages/`, `STUDY_PAGE_MENU_ENTRIES`) and `tests/study-pages-menu.test.ts` for `public/page/*.html` parity; README and this context updated. No route or merge in this slice.
- 2026-12-20: Added the static FE interview study page at `/page/fe-interview.html` (`public/page/`); README EN/VI and this context updated. No merge or deploy in this pass.
- 2026-12-04: Agent-neutral skills — repo-local skills moved to `.agents/skills/`, `.claude/skills` is a relative symlink, AGENTS.md `## Skills` updated; documentation only.
- 2026-11-18: Document Parker’s task-scoped full decision authority in AGENTS.md and link it from the README; all existing gates remain mandatory. No runtime change.

- 2026-11-15: Added edit-only JD archive/restore handoffs, server-gated archived listing and copyable bot-command fallback without web mutations.
- 2026-11-15: Stopped the viewport check's development-server process group after assertions so continuous integration finishes instead of timing out.
- 2026-11-15: Added optional JD module cards, bilingual short-answer-first tabs, and active-only global search without changing existing FDE routes.
- 2026-11-15: Addressed FDE app review A1-A4 with safe Markdown-lite details, token/phrase synonym expansion, scoped Escape handling, regression tests and matching EN/VI feature bullets.
- 2026-11-15: Added optional bilingual FDE interview lookup, quick cheat sheet, ranked search and tests.

- 2026-11-10 — Review round five: aligned EN/VI README lab wording and paired app context with content PR #65; retained existing routes, content schema and renderer.
- 2026-11-10 — Paired the existing app navigation with content PR #65's round-four Docker build fix, small tables and bilingual chapter edits; no route or renderer changes.
- 2026-11-10 — Confirmed existing navigation handles the paired content PR's round-three stage map, code-block diagrams and 23rd topic without route/schema changes; retained parallel EN/VI README placement.

Older and full entries: `docs/CHANGELOG_ARCHIVE.md` (read only when needed).

- 2026-11-01: Weekly Graphify refresh of `graphify-out/GRAPH_REPORT.md` (code-only, no model calls).
- 2026-11-01 — Token savings: `.cursorignore` and AGENTS.md rules to skip Graphify on small tasks and avoid reading large files.
- 2026-11-01 — Trimmed this changelog to the latest 5 entries; full history moved to `docs/CHANGELOG_ARCHIVE.md`.
- 2026-10-31 — Canonical `AGENTS.md`, lessons, protected-branch hook, local/CI gitleaks scans.
- 2026-10-31 — Graphify code map (`graphify-out/GRAPH_REPORT.md`) and shortened agent rules.
- 2026-10-31 — Front-end CI (`ci.yml`: vitest + token-gated Nuxt build).
- 2026-10-31 — Added `AGENT_RULES.md` linked from `AGENTS.md`.

## Changelog
- 2026-12-27: Graphify refresh (auto weekly, parker bot).
- 2026-12-06: Graphify refresh (auto weekly, parker bot).
- 2026-12-04: Agent presentation and skills — README start-here links, `docs/README.md`, `CLAUDE.md`, and `.claude/skills/` (content-validate, bilingual-content, plan-rewrite, nuxt-local-gate); documentation only.
- 2026-11-22: Graphify refresh (auto weekly, parker bot).
- 2026-11-15: Graphify refresh (auto weekly, parker bot).
