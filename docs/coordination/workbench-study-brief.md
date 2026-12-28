# Coordination brief: enterprise frontend study page and HTML pages menu

Status: draft for collaboration between lil.og and Duet. This coordination PR is never to be merged.
Drafted 28 Dec 2026 ICT. This is a public document; keep every comment on this PR equally public-safe.

## Merge and production warning

**Never merge to `main` in `parker2808/interview-senior-fe` until Parker says "merge".** Merging deploys to production. Open implementation PRs and stop. Each merge needs Parker's explicit approval naming the PR, and his written go for the production deployment it starts (COMMON_RULES §3). Agreement between agents, a Duet review, a wireframe approval or a design GO is not merge or deploy approval.

## Goal and scope

Parker asked on 28 Dec 2026 for two things on https://parker-interview-senior-fe.vercel.app/, based on the existing interview study material:

- **(a) Study page.** A detailed, clear, self-contained HTML study page for senior frontend interviews about data-dense enterprise tools, at `public/page/enterprise-frontend-interview.html`, served as `/page/enterprise-frontend-interview.html`.
- **(b) HTML pages menu.** A menu in the app that lists every standalone HTML page added to the site. Today those pages can only be reached by remembering a direct link.

Out of scope: changes to the content data and its schema, authentication, databases, new dependencies, and any change to PR #27. Leave open PR #54 (Graphify refresh) and every other existing branch alone. The existing Fiducian study page keeps its URL and content, except for an optional back link to the new menu if Duet and lil.og agree to include it.

Before starting, lil.og and Lil Bot both sync to the latest `main` of `<private-memory-repo>`. Every later participant re-reads the current rules from that repo before briefing or dispatching. Lil Bot synced to the same shared-standards `main` and its document list and menu advice are folded into this brief.

## Verified baseline

| Repository | main | Visibility |
| --- | --- | --- |
| `parker2808/interview-senior-fe` | `d46ce4ef5ba4910d15c39abc23fd27cc72ca5c3c` | public |
| `<private-memory-repo>` | `8eb76488059f2e366a9537375fc03af3a4ce943f` | private |
| `<private-content-repo>` | `f09d1dda6edce439f221966a17ca38b450586827` | content source |

Use the placeholder for the content repo throughout this repository. The only existing standalone page is `public/page/fiducian-fe-interview.html`, added in PR #53.

## Model override for this job only

Parker chose the models for this batch at 18:10 ICT on 28 Dec 2026. The original assignment from lil.og to the T3 lead must carry this as a top-level line, per COMMON_RULES §3.1 (F) and ROLE_MAP §5:

Model override (Parker, 28 Dec 2026 18:10 ICT, job docs/coordinate-workbench-study, ref t82u): coordinator=cursor_parker grok-4.7 reasoning_effort=medium, planner=cursor_parker grok-4.7 reasoning_effort=medium, brief writer=cursor_parker grok-4.7 reasoning_effort=medium, writer=cursor_parker composer-2.5. This job only.

This file is evidence only. The T3 lead applies an override only when it receives it through a valid source. The override covers this batch only and does not change ROLE_MAP. If the work is split into separate jobs, lil.og restates Parker's choice for each split job in that job's original assignment, because Parker chose these models for the whole batch.

**Reviewer:** Parker did not name a reviewer, so the reviewer stays on the default ROLE_MAP binding for the task tier: Medium uses the primary planner-reviewer (or its quota fallback); Hard uses the Hard pairing (A) reviewer. The reviewer is always a fresh session, never the writer or the lead. Explorers also stay on their default binding. If a chosen model runs out of usage, follow ROLE_MAP; no paid overage.

## Roles

- **lil.og** drafts this brief, folds in Lil Bot's input, and owns this coordination branch.
- **Duet** challenges and reviews the plan here, at Parker's request. Duet comments only: it does not write implementation code, open implementation PRs, replace the independent code reviewer, or merge. The standing Duet writer and reviewer route is limited to the shared standards repo.
- **T3 lead**, after agreement, leads, writes child briefs and plans, and coordinates implementation through native `delegate_task` subagents. The lead does not write implementation code itself; the writer does.
- **Lil Bot** supplies additional source documents and menu placement advice, relayed by lil.og.

## Study page outline

The study topics come from a frontend role that builds an internal console for several kinds of business users, plus a chat widget that other websites embed. The page teaches these topics generically.

**Language and format.** Match the existing Fiducian page: natural Vietnamese explanations, English technical terms, short comparisons with Vue for a Vue developer, and interview questions written in English with a Vietnamese translation. Each learning section starts with a short summary, then gives the detailed explanation, a small illustrative code example or diagram, common mistakes, and a "Tự kiểm tra" (self-check) block with hidden answers. Interview questions give a short answer and a detailed answer. Label sections by priority: P0 core requirements, P1 responsibilities, P2 additional topics.

**Presentation.** One self-contained HTML file with inline CSS and JavaScript and no external assets; `<meta name="robots" content="noindex">`; a table of contents; light and dark mode following the system setting plus a manual toggle. Check at 430×932 first. Tables and code scroll inside their own containers, never the whole page. Local checklist progress may use `localStorage`; if storage is unavailable, the page must still be readable. All example data is fictional and labelled as illustrative.

Source notation below refers only to topics in `<private-content-repo>`: **KB** = knowledge-base topic slug; **Q&A** = question id; **Plan** = 30-day plan day; **Practice** = practice step; **FDE** = entry id in the existing FDE preparation content. Use only generic technical material from FDE entries.

### Core requirements

| # | Topic | Existing sources | Gaps to write |
| --- | --- | --- | --- |
| 0 | How to use the page, priorities, and a generic overview of a data-dense admin console and its users | KB `system-design`, `architecture`; Plan 22 | Generic running example used across all sections |
| 1 | Explaining production frontend experience: trade-offs, ownership, working with tech leads and designers | KB `leadership`, `practical-questions`; Q&A `what-is-senior`, `stakeholder-communication`, `conflict-with-designer`; Plan 25–28 | A blank answer template only; no personal stories |
| 2 | TypeScript and React, with Vue comparisons | KB `typescript`, `react`, `javascript`, `vue3`; Q&A `ts-generics`, `ts-narrowing-typeguards`, `learning-react-as-vue-dev`, `react-rerender-model-vs-vue`; Plan 10, 15–16; Plan resource `react`; Q&A `react-props-state-lifecycle-hooks`; FDE `R1`, `R2`, `R12` | None significant; condense |
| 3 | State management for complex applications: local, URL, client and server state | KB `state-management`, `state-management-react`; Q&A `tanstack-query-vs-global-store`, `react-context-limits`; Plan 13; FDE `R5`, `R10`, `A9` | Combine into one worked example: filters in the URL, table data in a server cache, unsaved edits in local state |
| 4 | Shared components, tokens and design-system maintenance | KB `architecture`, `system-design`, `css-layout`; Q&A `design-system-strategy`, `ts-designing-api-props`, `modal-nested`; Plan 1, 6; Practice p04; design spec `plans/portfolio-design-system.md` | Component documentation with Storybook, semantic versioning and deprecation, visual regression tests, contribution workflow |
| 5 | WCAG 2.1 AA accessibility: keyboard, screen readers, 4.5:1 text contrast, visible focus | KB `accessibility`; Q&A `semantic-html-vs-aria-bem`, `accessibility-forms-keyboard`, `a11y-modal-focus-trap`; Plan 2, 3, 5; Practice p29 | Map the material to WCAG 2.1 AA specifically (the KB introduces WCAG 2.2); accessible virtualised tables and live announcements |
| 6 | Large datasets: virtualised lists, pagination, efficient rendering | KB `performance`, `react`, `networking`; Q&A `table-50k-rows`, `usememo-usecallback`; KB `web-apis` (web workers), `system-design` (large dashboard); Plan 4, 14, 17, 23; Practice p13, p21; FDE `R11` | A small from-scratch windowing example with variable row heights; choosing offset versus cursor pagination for audit-style data |
| 7 | Frontend test automation and continuous delivery | KB `testing`, `devops`, `build-tools`; Q&A `testing-pyramid`, `fe-ci-preview-deploys`; Practice p28, p33; FDE `concept-7-25`, `concept-7-29` | The testing material leans toward Vue and covers React Testing Library only briefly, so add React examples. One end-to-end example pipeline: component tests, integration tests with mocked APIs, Playwright or Cypress, accessibility checks, preview and rollback |

### Responsibilities

| # | Topic | Existing sources | Gaps to write |
| --- | --- | --- | --- |
| 8 | Turning approved designs into screens with one shared design system | KB `architecture`, `css-layout`; Q&A `conflict-with-designer`; Plan 7 | Short checklist for design handoff and UX acceptance |
| 9 | Large searchable tables and review queues | KB `performance`, `system-design`; Q&A `table-50k-rows`; Plan 4, 9, 23; Practice p13, p21 | Review queue design: assignment, claiming an item, two reviewers acting on the same item, bulk actions and undo |
| 10 | Audit trails and data export | KB `system-design`, `security`, `web-apis`; Practice p27; FDE `concept-2-9` | Audit event model, time zones, filtering, large server-side exports, permission checks, CSV formula injection |
| 11 | Policy and rule editors and simulation results | KB `react`; Q&A `react-controlled-vs-uncontrolled`; Practice p22, p25 | Mostly new: rule data model, validation, drafts and publishing, diffing versions, showing simulation results and errors |
| 12 | Dashboards | KB `system-design`, `performance`; Q&A `dashboard-15-apis`; Plan 22; Practice p27 | Accessible charts with a table alternative |
| 13 | Versioned REST and GraphQL APIs; loading, error and empty states | KB `networking`, `state-management`, `monitoring`; Q&A `error-boundary-limits`; Plan 2, 9, 19; Practice p08, p09; FDE `B1` | Handling API versions, backward-compatible changes and deprecation on the frontend |
| 14 | Contributing to the design system and supporting a module after launch | KB `monitoring`, `devops`, `leadership`; Q&A `observability-frontend`; Plan 24; FDE `concept-7-26` | Short support-rota playbook: triage, reproduce, mitigate, roll back, write up |

### Additional topics

| # | Topic | Existing sources | Gaps to write |
| --- | --- | --- | --- |
| 15 | Embeddable widgets and SDKs with theming and isolation | KB `web-apis`, `security`, `architecture`, `build-tools`; Q&A `security-xss-csrf-csp`, `lazy-loading-tradeoffs`, `third-party-script-risk`, `micro-frontends-when`, `css-layout-specificity` (Shadow DOM) | Mostly new: Shadow DOM, custom elements and iframes compared; theming with CSS custom properties; loader script and versioning; origin checks for `postMessage`; cleanup and host-page performance |
| 16 | Browser code editors (Monaco, CodeMirror) and language-server integration | KB `build-tools`, `javascript` (only passing mentions of lazy loading and not making editor instances reactive) | New: choosing an editor, lazy loading, web workers, diagnostics, completions, how a language server communicates |
| 17 | Realtime interfaces with WebSockets and live monitoring | KB `networking`, `system-design`; Q&A `design-realtime-chat`, `design-news-feed`; Practice p23 | Live monitoring specifics: batching bursts of updates, reconnect with backoff, resyncing missed events, announcing changes accessibly |
| 18 | Multi-role enterprise SaaS interfaces | KB `security`, `react` (route guards), `backend-learning` chapter 6; Q&A `role-permission-ui`; Practice p19, p20; FDE `concept-1-3` | Multi-tenant UI considerations; server-side enforcement versus hiding controls |

**Closing sections:** a mixed interview question set, questions to ask the interviewer, a short study checklist, and links to official documentation (React, TypeScript, W3C WCAG 2.1, MDN, and the editor and testing tools). Write gaps from official documentation and mark illustrative numbers as examples. lil.og also holds additional local study notes (a React crash plan and earlier study pages) and will hand the relevant ones to the T3 lead privately.

## HTML pages menu proposal

- **Placement.** The home hub `/` is the site's main navigation; `layouts/default.vue` has no global menu. Add a card to `HUB_MODULES` in `src/modules/hub/constants/hub-modules.constant.ts` leading to a new route `/study-pages`. Add the same link to the shared `AppTopBar` so the list is reachable from inner pages without returning home; confirm in the wireframe that the top bar still fits on a phone. Lil Bot proposed a `/html-pages` route with a hub card, a manifest plus a test that checks it against `public/page/*.html`, and the existing `/jd` dashboard (`src/modules/jd/views/JdDashboard.vue`) as a pattern for search and filtering. `AppTopBar` currently has only a home button. This brief keeps `/study-pages` as the proposal; Duet may prefer Lil Bot's name or the simpler manifest-only design.
- **Structure.** Thin route `pages/study-pages/index.vue`, feature code in `src/modules/study-pages/` per `STRUCTURE.md`. Use plain `<a href>` links because the files under `/page/` are static and are not Vue routes.
- **Registration.** At build time, discover every `.html` file under `public/page/` and combine it with a metadata manifest in the app, for example `src/modules/study-pages/constants/study-pages.manifest.ts`. Each entry holds the file name, bilingual title and description, topic tags, an added date, and `active` or `archived` status. A discovered file without metadata still appears, using its HTML `<title>` or file name, so a new page is never lost. The T3 lead confirms the build-time discovery method for Nuxt 3 on Vercel during design; do not rely on reading `public/` from the filesystem at runtime.
- **Finding pages.** Accent-insensitive search across Vietnamese and English titles, descriptions and tags, reusing the existing search utilities; topic filter; newest first by default.
- **Managing pages.** Copy link, and pin or unpin favourites in the visitor's own browser. Archiving, renaming metadata and removing a page happen through a reviewed PR that edits the manifest. Show archived pages under a separate filter. No upload, editing or deletion from the web, and no new authentication or database. Archiving only hides a page from the default list; it does not make the static URL private, and the UI should not suggest otherwise.
- **Back link.** The new study page links back to `/study-pages`. The existing page can get the same link in a separate small change.
- **Bilingual labels.** Fixed labels go in `i18n/locales/en.json` and `vi.json`: "Study pages" / "Trang ôn tập", "Search study pages" / "Tìm trang ôn tập", "Open" / "Mở", "Copy link" / "Sao chép liên kết", "Pin" / "Ghim", "Archived" / "Đã lưu trữ", "No study pages yet" / "Chưa có trang ôn tập nào".
- **Tests.** Cover duplicate entries, a manifest entry whose file is missing, an unregistered file that still appears, unsafe paths (only files under `/page/` are allowed), missing translations, empty and no-result states, and unavailable local storage.
- **Wireframe.** This is UI design work: a new study page, a new menu screen and a navigation change. Per COMMON_RULES §7.1, Parker must approve a grayscale wireframe, in words that name it, before visual design or implementation. One wireframe deck can cover both items. If the plan shown to Parker is longer than 30 lines, present it as an HTML plan with `html-plan-review`.

## Privacy

This repository is public. The study page, the menu, implementation PRs, commits, screenshots and comments here must not contain the original job description, any client or hiring-company name, CV contents, private repository names or links, secrets, or personal data. Teach the topics generically. Public source lists cite official documentation or the site's own knowledge-base pages. `noindex` keeps the page out of search results; it does not restrict access. Scan every diff, including HTML comments and inline scripts, before review.

## Proposed PR split

The whole batch is L under COMMON_RULES §11 item 18. A sizing explorer runs before design; the T3 lead sets each slice's budget in the plan. Target at most about 5 files and 300 lines per PR.

1. **Menu registry and tests:** build-time discovery, manifest, validation tests.
2. **Menu screen and navigation:** `/study-pages`, hub card, top bar link, bilingual labels, listing the existing page.
3. **Study page, core sections:** page shell and sections 0–7.
4. **Study page, responsibilities:** sections 8–14.
5. **Study page, additional and closing sections:** sections 15–18 and closing sections.

The detailed study page will very likely exceed 300 lines even when split; the existing study page is about 185 KB. PR #53 shipped the whole existing study page in one PR. Duet should say whether this page should likewise be one PR, subject to Parker's approval if it exceeds the size limit, or be split. Avoid publishing an unfinished study page: keep intermediate slices as draft PRs and merge the first study-page slice only when the complete page can follow, or merge the menu first and register the new page only with its final slice. If the study page is ready before the menu, it can ship alone and the menu will discover it later.

Merge one PR at a time in this repo. The later PR merges `origin/main` and gets a fresh gate and review. Each implementation PR updates `PROJECT_CONTEXT.md` §8 and §9; the menu and study page are documented in both `README.md` and `README-vi.md`. No doc-number guard test is proposed.

Each child brief states one goal, checkable done criteria, allowed files, out-of-scope items, a time estimate with its ICT start, and skills. Use simple single-step commands. Child threads message their parent; the parent uses grok-ping.

## Gates, review and merge

- **Design:** sizing explorer, then a short design approved by a fresh reviewer and the repo owner bot, and Parker's wireframe approval, before any writer starts.
- **Checks:** `npm ci`, `npm test`, `npm run build`, and `npm run data:validate` if content shape changes; `bash .github/scripts/context-check.sh origin/main HEAD`; gitleaks and a secrets/PII scan. Browser checks on the Mac use a fresh worktree and Chrome flags `--use-mock-keychain` and `--password-store=basic`; otherwise mark them NOT RUN. Check dark and light mode at 430 px and desktop, keyboard use, no external requests from the study page, and `noindex`.
- **Gate log:** line 1 is the exact head SHA, every step `rc=0`, last line `EXIT 0`. Every new or claimed test must actually run. Each run uses its own temp directory and cleans it up.
- **Review:** fresh independent reviewer on the exact head. Round 1 reports all P0–P2 findings; later rounds verify the delta only. After three failed rounds, stop, summarise and redo the design. PR bodies claim only what tests, gates or logs prove.
- **Merge:** only after the gate, a clean review with no open P0–P2, green CI on the exact head, and Parker's explicit "merge" for that PR plus production approval. Squash with `gh pr merge --squash --match-head-commit <sha>`. Never push to `main` and never force-push.
- **Rollback:** a revert PR, merged under the same approval rules.

## Life cycle

1. **Open:** lil.og and Duet review this brief. One full review and one verify-only round.
2. **Plan and design:** lil.og starts the T3 lead only after the second review. The lead sizes the work, prepares the plan and wireframes, and obtains approvals.
3. **Build:** writers implement the split PRs; independent reviewers review them.
4. **Errors:** if a check fails, the writer fixes it within scope. On a provider error, retry once after about 60 seconds, then report blocked. A blocked command stops that step; do not work around it. If a privacy leak is found, stop and tell Parker.
5. **Offline or unavailable:** a study page that is already open remains readable if the connection drops. The menu is server-rendered by the app; if the manifest is invalid, the build or tests fail before release. If Duet or Lil Bot is unavailable, keep the PR open and record what is awaited.
6. **Release:** after each approved merge, check the live URLs, fast-forward the local checkout under the usual prechecks, and refresh the handoff records.
7. **Close-out:** record the final decision summary and the final coordination commit SHA in `rules/decisions/` of `<private-memory-repo>` through a normal PR. Post one `[DONE]` comment here with the merged PRs and final commits. Only after that summary is on `main`, and with Parker's approval naming each item, close this Draft PR unmerged and delete its branch. Then each participant turns off only its own subscription.

## Questions for Duet

1. Are both items worth building as proposed, and is this the best approach? Give an answer and a reason for each.
2. Does the outline cover every topic at the right depth? Which gaps are misclassified, and are there better existing sources?
3. Is build-time discovery plus a metadata manifest better than a manifest alone? Is the proposed placement right, and does adding a link to `AppTopBar` crowd the mobile header?
4. Is the proposed meaning of "manage" enough, or should Parker see an edit-mode option?
5. How should the detailed single-file study page be split to respect the sizing rules?
6. Does anything in this public brief need to be removed or made more generic?
7. Are there missing failure cases in the life cycle?

## Skills

Planner (T3 lead): `t3-plan`, `t3-brief-writing`, `task-sizing-design-gate`, `t3-subagent-orchestration`, `html-plan-review`, `ui-wireframe-first`.

- **Writer must load:** `ui-wireframe-first`, `frontend-design`, `design-system-tokens`, `mobile-web-feel`, `web-interface-review`, `layout-shift-fix`, `ui-worst-case-data`, `webapp-testing-ts`, `ui-before-after-evidence`, `chrome-worktree-gate`, `local-gate-first`, `secrets-hygiene`, `docs-sync-for-pr`, `pr-writer`, `unslop`; menu also `nuxt-best-practices`, `vue-best-practices`, `typescript-best-practices`; repo-local `.agents/skills/bilingual-content/SKILL.md` and `.agents/skills/nuxt-local-gate/SKILL.md`.
- **Reviewer must load:** `review-rubric`, `ui-change-review-rubric`, `vue-react-code-review`, `web-interface-review`, `mobile-web-feel`, `test-coverage-review`, `ui-before-after-evidence`, `webapp-testing-ts`, `web-quality-audit`, `chrome-worktree-gate`, `docs-sync-for-pr`, `unslop`; menu also `nuxt-best-practices`. Privacy is checked by the gate's diff scan.

The writer's ready note includes `Skills read:`; the review header includes `Skills loaded:`.
