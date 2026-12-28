# Coordination brief: reusable enterprise frontend study pages and study pages menu

Status: draft for collaboration between lil.og and Duet. This coordination PR is never to be merged.
Drafted 28 Dec 2026 ICT; revised after Duet's round-1 review. This is a public document; keep every comment on this PR equally public-safe.

## Merge and production warning

**Never merge to `main` in `parker2808/interview-senior-fe` until Parker says "merge".** Merging deploys to production. Open implementation PRs and stop. Each merge needs Parker's explicit approval naming the PR, and his written go for the production deployment it starts (COMMON_RULES §3). Agreement between agents, a Duet review, a wireframe approval or a design GO is not merge or deploy approval.

## Goal and scope

Parker asked on 28 Dec 2026 for two things on https://parker-interview-senior-fe.vercel.app/, based on the existing interview study material:

- **(a) Study page.** A detailed, clear, self-contained study page for senior frontend interviews about data-dense enterprise tools. Proposed route: `/study-pages/enterprise-frontend-interview`, rendered by one shared Vue study-page renderer.
- **(b) Study pages menu.** A menu in the app that lists every standalone HTML page and every published Vue study page. Today the HTML pages can only be reached by remembering a direct link.

**Central design goal (Parker, 28 Dec 2026 18:30 ICT, t87u).** Make the study page as reusable as possible. The next time Parker sends a job description, only the content has to be replaced. Build one generic renderer and one dynamic route; no job description gets its own Vue component.

## Parker's decisions

On 28 Dec 2026 at 18:28 ICT (card t84s285), Parker decided:

1. Keep the existing Fiducian study page unchanged and include it in the menu.
2. Q&A answer content may be used for the new study page.
3. The new page covers all topics of the job description in one page.

In t85u and t86u, Parker said the page can be turned into Vue components if needed, instead of HTML. This brief proposes Vue. Parker did **not** approve an exception to the PR size limit.

At 18:30 ICT the same day (t87u), Parker added the reusability goal above.

## Out of scope

Changes to existing content data and its existing schema (only the new, additive study-pack and shared-topic content described below is in scope), authentication, databases, new dependencies, and any change to PR #27. Leave open PR #54 (Graphify refresh) and every other existing branch alone. The existing Fiducian study page keeps its URL, file and content exactly as they are, with no added back link.

Before starting, lil.og and Lil Bot both sync to the latest `main` of `<private-memory-repo>`. Every later participant re-reads the current rules from that repo before briefing or dispatching. Lil Bot synced to the shared-standards `main` and its document list and menu advice are folded into this brief.

## Verified baseline

| Repository | main | Visibility |
| --- | --- | --- |
| `parker2808/interview-senior-fe` | `d46ce4ef5ba4910d15c39abc23fd27cc72ca5c3c` | public |
| `<private-memory-repo>` | `6653f28e254a3ff50a3dffcb79b79ee4b6fb496c` | private |
| `<private-content-repo>` | `f09d1dda6edce439f221966a17ca38b450586827` | content source |

Use the placeholder for the content repo throughout this repository. The only existing standalone page is `public/page/fiducian-fe-interview.html`, added in PR #53.

## Models for this batch

Parker's per-job model choice for this batch will be sent as a top-level line in the T3 lead assignment.

**Reviewer:** Parker did not name a reviewer, so the reviewer stays on the default ROLE_MAP binding for the task tier: Medium uses the primary planner-reviewer (or its quota fallback); Hard uses the Hard pairing (A) reviewer. The reviewer is always a fresh session, never the writer or the lead. Explorers also stay on their default binding. If a chosen model runs out of usage, follow ROLE_MAP; no paid overage.

## Roles

- **lil.og** drafts this brief, folds in Lil Bot's input, and owns this coordination branch.
- **Duet** challenges and reviews the plan here, at Parker's request. Duet comments only: it does not write implementation code, open implementation PRs, replace the independent code reviewer, or merge. The standing Duet writer and reviewer route is limited to the shared standards repo.
- **T3 lead**, after agreement, leads, writes child briefs and plans, and coordinates implementation through native `delegate_task` subagents. The lead does not write implementation code itself; the writer does.
- **Lil Bot** supplies additional source documents and menu placement advice, relayed by lil.og.

## Study page outline

The new page keeps every topic below, because Parker chose a complete page (t84s285). Topics that overlap with the existing page (React vs Vue, TypeScript, state, performance, system design and interview questions) may be condensed and may also link to the existing page, but each one still gives a usable explanation so the new page stands on its own.

**Language and format.** Match the existing Fiducian page: natural Vietnamese explanations, English technical terms, short comparisons with Vue for a Vue developer, and interview questions written in English with a Vietnamese translation. Each learning section starts with a short summary, then gives the detailed explanation, a small illustrative code example or diagram, common mistakes, and a "Tự kiểm tra" (self-check) block with hidden answers. Interview questions give a short answer and a detailed answer. Label sections by priority: P0 core requirements, P1 responsibilities, P2 additional topics.

**Presentation.** Vue components in the Nuxt app, shared by every content pack. Set `<meta name="robots" content="noindex">` through `useHead` on the dynamic route, as `/fde` does. A table of contents is generated from the pack's sections. Reuse the app's existing light and dark theme and toggles. Check at 430×932 first. Tables and code scroll inside their own containers, never the whole page. Local checklist progress may use `localStorage`, keyed by pack slug; if storage is unavailable, the page must still be readable. All example data is fictional and labelled as illustrative.

Source notation below refers only to topics in `<private-content-repo>`: **KB** = knowledge-base topic slug; **Q&A** = question id; **Plan** = 30-day plan day; **Practice** = practice step; **FDE** = entry id in the existing FDE preparation content. Use only generic technical material from FDE entries.

**Q&A answers.** Parker explicitly allowed Q&A answer content on this new study page only (28 Dec 2026 18:28 ICT, t84s285). Use only what each section needs; do not copy the whole bank. Those selected answers become publicly readable on this page. The existing Q&A bank and its protection stay unchanged. This permission does not extend to future packs or to shared topic blocks used by other packs. Never write any PIN or passcode value into content, code, tests, fixtures, commits or comments.

### Core requirements

| # | Topic | Existing sources | Gaps to write |
| --- | --- | --- | --- |
| 0 | How to use the page, priorities, and a generic overview of a data-dense admin console and its users | KB `system-design`, `architecture`; Plan 22 | Generic running example used across all sections |
| 1 | Explaining production frontend experience: trade-offs, ownership, working with tech leads and designers | KB `leadership`, `practical-questions`; Q&A `what-is-senior`, `stakeholder-communication`, `conflict-with-designer`; Plan 25–28 | A blank answer template only; no personal stories |
| 2 | TypeScript and React, with Vue comparisons | KB `typescript`, `react`, `javascript`, `vue3`; Q&A `ts-generics`, `ts-narrowing-typeguards`, `learning-react-as-vue-dev`, `react-rerender-model-vs-vue`; Plan 10, 15–16; Plan resource `react`; Q&A `react-props-state-lifecycle-hooks`; FDE `R1`, `R2`, `R12` | None significant; condense |
| 3 | State management for complex applications: local, URL, client and server state | KB `state-management`, `state-management-react`; Q&A `tanstack-query-vs-global-store`, `react-context-limits`; Plan 13; FDE `R5`, `R10`, `A9` | Combine into one worked example: filters in the URL, table data in a server cache, unsaved edits in local state |
| 4 | Shared components, tokens and design-system maintenance | KB `architecture`, `system-design`, `css-layout`; Q&A `design-system-strategy`, `ts-designing-api-props`, `modal-nested`; Plan 1, 6; Practice p04; design spec `plans/portfolio-design-system.md` | Condense: Storybook, semantic versioning and visual regression from KB `architecture` and `system-design`; add only a short note on deprecation and the contribution workflow |
| 5 | WCAG 2.1 AA accessibility: keyboard, screen readers, 4.5:1 text contrast, visible focus | KB `accessibility`; Q&A `semantic-html-vs-aria-bem`, `accessibility-forms-keyboard`, `a11y-modal-focus-trap`; Plan 2, 3, 5; Practice p29 | Map the material to WCAG 2.1 AA specifically (the KB introduces WCAG 2.2); accessible virtualised tables and live announcements |
| 6 | Large datasets: virtualised lists, pagination, efficient rendering | KB `performance`, `react`, `networking`; Q&A `table-50k-rows`, `usememo-usecallback`; KB `web-apis` (web workers), `system-design` (large dashboard); Plan 4, 14, 17, 23; Practice p13, p21; FDE `R11` | A small from-scratch windowing example with variable row heights; condense offset versus cursor pagination from KB `networking` and apply it to audit-style data |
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
| 15 | Embeddable widgets and SDKs with theming and isolation | KB `web-apis`, `security`, `architecture`, `build-tools`; Q&A `security-xss-csrf-csp`, `lazy-loading-tradeoffs`, `third-party-script-risk`, `micro-frontends-when`, `css-layout-specificity` (Shadow DOM) | Condense `postMessage` and its origin checks from KB `web-apis` and `security`. Mostly new: Shadow DOM, custom elements and iframes compared; theming with CSS custom properties; loader script and versioning; cleanup and host-page performance |
| 16 | Browser code editors (Monaco, CodeMirror) and language-server integration | KB `build-tools`, `javascript` (only passing mentions of lazy loading and not making editor instances reactive) | New: choosing an editor, lazy loading, web workers, diagnostics, completions, how a language server communicates |
| 17 | Realtime interfaces with WebSockets and live monitoring | KB `networking`, `system-design`; Q&A `design-realtime-chat`, `design-news-feed`; Practice p23 | Live monitoring specifics: batching bursts of updates, reconnect with backoff, resyncing missed events, announcing changes accessibly |
| 18 | Multi-role enterprise SaaS interfaces | KB `security`, `react` (route guards), `backend-learning` chapter 6; Q&A `role-permission-ui`; Practice p19, p20; FDE `concept-1-3` | Multi-tenant UI considerations; server-side enforcement versus hiding controls |

**Closing sections:** a mixed interview question set, questions to ask the interviewer, a short study checklist, and links to official documentation (React, TypeScript, W3C WCAG 2.1, MDN, and the editor and testing tools). Write gaps from official documentation and mark illustrative numbers as examples. lil.og also holds additional local study notes (a React crash plan and earlier study pages) and will hand the relevant ones to the T3 lead privately.

## Reusable study-page design

**Choice between `/jd` and a new route.** Use a new dynamic route, `pages/study-pages/[slug].vue`, with feature code in `src/modules/study-pages/` per `STRUCTURE.md`. The existing `/jd` mechanism is a useful pattern, but reusing it directly is not better:

- `/jd/<slug>` reads `modules/index.json` and `modules/<slug>.json` from `<private-content-repo>`. Its entries are short answers with expandable details, grouped into fixed tabs (`jd`, `concepts`, `interview`, `cv`, `cheat`, `test`) and tied to requirement ids.
- It has no first-class sections for code examples, tables, common mistakes or self-checks, and it splits content across tabs instead of presenting one continuous page with a table of contents.
- Extending it would change the existing JD schema and views, including archive and bot-action behaviour.

Reuse the parts that already fit: the server-side content store (`server/utils/contentStore.ts`), the existing `Localized` and content block types, `BlockRenderer` (`src/modules/content/components/BlockRenderer/BlockRenderer.vue`), safe Markdown rendering, and the existing theme and locale toggles. Leave `/jd` and `/fde` behaviour unchanged. Future packs may coexist with `/jd`; migrating old modules is out of scope.

**One renderer.** `pages/study-pages/index.vue` is the menu. `pages/study-pages/[slug].vue` is a thin wrapper around one generic view. Add a shared layout `layouts/study.vue` (header, back link to the menu, table of contents, theme) and reusable components in `src/modules/study-pages/components/`: study section, code example, key points, common mistakes, self-check, interview question and checklist. Components render data only and contain no topic-specific text. A second, fictional test pack must render through the same components without any Vue change.

**Content packs.** Each pack is typed JSON in the existing `Localized { en, vi }` format, which matches the repo's content conventions; Markdown is allowed only inside existing text fields and is rendered with the existing safe renderer. Add a versioned schema, `schema/study-pack.schema.json`, with a matching TypeScript type and a dependency-free runtime validator. Unknown fields are rejected. The schema covers:

- **Page metadata:** schema version, slug, title, description, topic tags, added date, order, and `draft` or `published` status.
- **Sections:** stable section id, title, priority, summary, explanation, key points, code examples (language and code), optional tables or diagrams, common mistakes, and self-check questions with hidden answers.
- **References:** links to existing knowledge-base topics and sections (`slug`, `sectionId`), references to shared topic blocks, and optional links to other study pages.
- **Interview Q&A:** question, short answer and detailed answer.
- **Closing content:** questions to ask the interviewer, checklist items, and sources (title and URL).

**Reusing topic content.** A pack selects existing material first and adds only what is specific to that job description:

1. Reference existing knowledge-base sections. The server resolves the reference and renders the selected section inline, or renders a short summary written for the pack plus a link, as the pack specifies. Do not copy knowledge-base text into packs.
2. For material that is not in the knowledge base and is useful for several job descriptions, add a shared topic block under `study-topics/<id>.json`, using the same section format, and reference it from packs.
3. Write pack-specific content only for the remaining differences.

The new page must still stand on its own: referenced content needed to understand a topic is rendered inline, not replaced by a link alone. Resolve only public knowledge-base content and shared topic blocks. Never resolve Q&A bank entries automatically; the Q&A permission is limited to the selected answers written into this first pack. Changing a shared topic or knowledge-base section changes every pack that uses it, so the validator checks all references and the change lists affected packs.

**Where packs live.** Store packs in `<private-content-repo>` under `study-packs/<slug>/`: `pack.json` holds metadata and the ordered list of section files, and each `sections/<id>.json` holds one or more sections, so content can be added in small PRs. Shared topic blocks live beside them in `study-topics/`. This follows the repo rule that content is pulled at build time and served by Nitro, and that the client never imports content JSON. A later content-only change in that repo already triggers a site rebuild, so a new pack needs no app change.

Packs and shared topic blocks contain generic study content only. Never commit the job description text, a CV, or personal data to either repository; per-user job descriptions and CVs are personal data. Use generic slugs and titles. Everything in a published pack is publicly readable on the site.

The build generates an index of packs from the pulled content, so adding a pack needs no manual index edit. The app serves packs through two read-only endpoints, `GET /api/study-pages` (metadata of published packs) and `GET /api/study-pages/<slug>`. Validate slugs and resolve files only from the generated index. A draft or unknown pack returns 404 from both the page and the API. If the pack directory does not exist, the menu still shows the static pages.

**Template and checklist for the next pack.** Add a short template and checklist to `docs/` in the app repo, and a script `scripts/study-pack.mjs` that creates a draft pack from the template in a local checkout of the content repo and runs validation. The template contains the metadata, one section showing each kind of content and reference, one interview question and one source. The checklist is:

1. Run the script with a generic slug to create a draft pack.
2. Map the new topics to existing knowledge-base sections and shared topic blocks; add shared blocks only for reusable new material.
3. Write only the remaining pack-specific content in natural Vietnamese and English.
4. Run the validator and tests, and scan the diff for job description text, CV content, client names and personal data.
5. Preview the draft locally, then set it to `published` in the final content PR. The menu picks it up automatically.

**Validation tests.** One test validates every pack, draft and published, and every shared topic block: schema, unique slugs and section ids, both languages, safe link schemes, existing knowledge-base and shared-topic references, and, for published packs, all required sections. CI unit tests run on fixtures only, so the test always checks fixtures and checks real packs when content is present; the same validator runs during `prebuild` against the pulled content and fails the build on any invalid pack. Run the validator against real content in the local gate as well.

## Study pages menu proposal

- **Placement.** The home hub `/` is the site's main navigation; `layouts/default.vue` has no global menu. Add one card to `HUB_MODULES` in `src/modules/hub/constants/hub-modules.constant.ts`, leading to `/study-pages`. The hub card is the only entry point. Do not add a link to the shared `AppTopBar`; consider one later only if Parker misses it.
- **Structure.** Thin route `pages/study-pages/index.vue`, feature code in `src/modules/study-pages/` per `STRUCTURE.md`.
- **List.** One typed list in `src/modules/study-pages/constants/study-pages.constant.ts` registers the static HTML pages. Its entry type supports both kinds: `static` (`/page/<name>.html`) and `vue` (`/study-pages/<slug>`). Each entry holds the kind, path, bilingual title and description, and order. Vue entries are generated from the metadata of published content packs and combined with that list, using the same type. Adding, renaming or publishing a pack therefore updates the menu without editing menu code. Show the entries in their defined order.
- **Links.** Use plain `<a href>` links for static files under `/page/`, and `NuxtLink` for Vue study routes.
- **Search.** No search or topic filter now. Add search later when the menu has about 6 or more pages. No pin, archive or edit mode.
- **Managing pages.** Adding, renaming or removing a static page is a reviewed PR that changes the file and the typed list together. Adding, renaming or removing a Vue study page is a reviewed PR that changes its content pack. No upload, editing or deletion from the web, and no new authentication or database.
- **Back link.** Every Vue study page links back to `/study-pages`. Leave the existing static page unchanged.
- **Bilingual labels.** Fixed labels go in `i18n/locales/en.json` and `vi.json`: "Study pages" / "Trang ôn tập", "Open" / "Mở", "No study pages yet" / "Chưa có trang ôn tập nào".
- **Tests.** One consistency test fails when the menu and the actual pages differ, in either direction: every `public/page/*.html` file must have exactly one static entry, every static entry must point to an existing file, every published pack must appear exactly once, every Vue entry must resolve to a published pack, and draft packs must not appear. Also cover duplicate entries, unsafe paths, missing translations and the empty state.
- **Renamed page.** If a static file or a pack slug is renamed and the menu, a cross-link or a saved link still points to the old path, that link returns 404. The consistency test must fail on a stale menu entry, and the pack validator must fail on a stale internal link. Update all internal links in the same PR as the rename. Prefer keeping published slugs stable; if a published URL must change, add a redirect from the old URL. After release, open every menu link on the live site.
- **Wireframe.** This is UI design work: a new study page, a new menu screen and a navigation change. Per COMMON_RULES §7.1, Parker must approve a grayscale wireframe, in words that name it, before visual design or implementation. One wireframe deck can cover both items. If the plan shown to Parker is longer than 30 lines, present it as an HTML plan with `html-plan-review`.

## Privacy

This repository is public. The new study pages, new menu content, implementation PRs, commits, screenshots and comments here must not contain the original job description, any client or hiring-company name, CV contents, private repository names or links, secrets, PINs or passcodes, or personal data. Teach the topics generically. Public source lists cite official documentation or the site's own knowledge-base pages. `noindex` keeps the page out of search results; it does not restrict access. Scan every diff, including content data and comments, before review.

**Existing page.** On 28 Dec 2026 at 18:28 ICT (t84s285), Parker explicitly accepted keeping the existing Fiducian study page as it is and listing it in the menu. This exception covers only that existing page, including its existing file name and title in the menu entry. The ban on client and hiring-company names still applies to the new page and all new content.

## Proposed PR split

The whole batch is L under COMMON_RULES §11 item 18. A sizing explorer runs before design; the T3 lead sets each slice's budget in the plan. Target at most about 5 files and 300 lines per PR.

The menu comes first. Then build the shared schema and renderer, and only after that add this job description's content in slices.

1. **Menu:** typed list of static pages, `/study-pages`, hub card, bilingual labels, consistency tests, listing the existing page. This PR is useful on its own.
2. **Schema and validation:** study-pack schema, types, validator, build-time index generation and tests, with fictional fixtures.
3. **Shared layout and renderer:** dynamic route, `layouts/study.vue`, API endpoints and the basic section components.
4. **Remaining shared components:** code examples, self-checks, interview questions, checklist, and resolution of knowledge-base and shared-topic references.
5. **Menu integration and authoring tools:** generate menu entries from published packs, extend the consistency test, add the template, creation script and checklist.
6. **Content, core sections:** this pack as a draft, with sections 0–7, divided into several content PRs of about two or three sections each.
7. **Content, responsibilities:** sections 8–14, in similar content PRs.
8. **Content, additional and closing sections:** sections 15–18 and closing sections.
9. **Publish:** the final content PR sets the pack to `published`, which adds it to the menu automatically, and completes the documentation.

The T3 lead may divide steps 2–5 further if the sizing explorer finds they exceed the limits.

**Do not expose an unfinished page.** Before the first content slice, the dynamic route and APIs must return 404 for draft packs. Keep the pack as `draft` through every content slice, with no menu entry, no public documentation link and no link from other pages. Only the final slice publishes it. Tests cover draft packs in the menu, the route and the API. Draft content must still follow the privacy rules.

**Size.** Vue lets the interface be written once and lets content be split into smaller PRs, but the detailed content itself is still large. The existing study page is 167,719 bytes (about 168 KB, about 1,650 lines). With 19 sections plus closing sections, and bilingual fields, this pack will very likely need well over a thousand lines even after condensing and reusing existing topics. Splitting content into one or two sections per PR can keep individual PRs near 300 lines, but that would mean roughly 10–20 content PRs, each needing its own review and merge approval. The first shared PRs may also exceed about 5 files because they touch routes, server endpoints, components, locales and tests. Parker has not approved a size exception. If the sizing explorer confirms that the slices cannot reasonably meet the limit, lil.og takes the measured sizes to Parker, who decides whether to accept more small PRs or approve an exception for named PRs. Until then, follow the limit.

Merge one PR at a time in each repo. The later PR merges `origin/main` and gets a fresh gate and review. The app must support the pack format before any pack is published. Each implementation PR updates `PROJECT_CONTEXT.md` §8 and §9 where that repo requires it; the menu and study pages are documented in both `README.md` and `README-vi.md`. No doc-number guard test is proposed.

Each child brief states one goal, checkable done criteria, allowed files, out-of-scope items, a time estimate with its ICT start, and skills. Use simple single-step commands. Child threads message their parent; the parent uses grok-ping.

## Gates, review and merge

- **Design:** sizing explorer, then a short design approved by a fresh reviewer and the repo owner bot, and Parker's wireframe approval, before any writer starts.
- **Design GO:** for `parker2808/interview-senior-fe`, the design GO comes from **lil.T3** or **[ADMIN] Lil.GOD**. COMMON_RULES §11 item 19 (`rules/core/review.md`) assigns design approval to the repo owner bot per the §13 owner map, and `rules/profile/authority.md` names those two for every repo without a named owning bot. `rules/roles/coordinator.md` ("Design approval") also says that repos without a named bot use the coordinator's owner; that wording differs, so this brief follows the owner map required by item 19. Agreement between lil.og and Duet is not a design GO. There is no approved master plan for this batch, so the routine-design exception does not apply.
- **Checks:** `npm ci`, `npm test`, `npm run data:validate`, `npm run build`, and the study-pack validator against real content, following `.agents/skills/nuxt-local-gate/SKILL.md`. Run the content repo's own validation scripts for content PRs. `bash .github/scripts/context-check.sh origin/main HEAD`; gitleaks and a secrets/PII scan. Browser checks on the Mac use a fresh worktree and Chrome flags `--use-mock-keychain` and `--password-store=basic`; otherwise mark them NOT RUN. Check dark and light mode at 430 px and desktop, both interface languages, keyboard use, table-of-contents anchors and direct links to sections, hydration errors, draft and unknown slugs returning 404, and `noindex` in the server-rendered HTML. The study page must add no external requests beyond the fonts the app already loads globally. Render a second fictional pack to prove that a new pack needs only content.
- **Gate log:** line 1 is the exact head SHA, every step `rc=0`, last line `EXIT 0`. Every new or claimed test must actually run. Each run uses its own temp directory and cleans it up.
- **Review:** fresh independent reviewer on the exact head. Round 1 reports all P0–P2 findings; later rounds verify the delta only. After three failed rounds, stop, summarise and redo the design. PR bodies claim only what tests, gates or logs prove.
- **Merge:** only after the gate, a clean review with no open P0–P2, green CI on the exact head, and Parker's explicit "merge" for that PR plus production approval. Squash with `gh pr merge --squash --match-head-commit <sha>`. Never push to `main` and never force-push.
- **Rollback:** a revert PR, merged under the same approval rules.

## Life cycle

1. **Open:** lil.og and Duet review this brief. One full review and one verify-only round.
2. **Plan and design:** lil.og starts the T3 lead only after the second review. The lead sizes the work, prepares the plan and wireframes, and obtains approvals.
3. **Build:** writers implement the split PRs; independent reviewers review them.
4. **Errors:** if a check fails, the writer fixes it within scope. On a provider error, retry once after about 60 seconds, then report blocked. A blocked command stops that step; do not work around it. If a privacy leak is found, stop and tell Parker.
5. **Offline or unavailable:** a study page that is already open remains readable if the connection drops; a fresh offline reload is not supported. The menu and study pages are server-rendered by the app; if the static list or a content pack is invalid, the build or tests fail before release. If a page was renamed and an old link returns 404, restore the old path or add a redirect, and correct the menu entry or internal link in the same PR. If Duet or Lil Bot is unavailable, keep the PR open and record what is awaited.
6. **Release:** after each approved merge, check the live URLs, fast-forward the local checkout under the usual prechecks, and refresh the handoff records.
7. **Close-out:** record the final decision summary and the final coordination commit SHA in `rules/decisions/` of `<private-memory-repo>` through a normal PR. Post one `[DONE]` comment here with the merged PRs and final commits. Only after that summary is on `main`, and with Parker's approval naming each item, close this Draft PR unmerged and delete its branch. Then each participant turns off only its own subscription.

## Questions for Duet

Round 2 is verify-only: check that each round-1 point is resolved and raise new P2 findings only for regressions caused by this revision.

## Skills

Planner (T3 lead): `t3-plan`, `t3-brief-writing`, `task-sizing-design-gate`, `t3-subagent-orchestration`, `html-plan-review`, `ui-wireframe-first`.

- **Writer must load:** `ui-wireframe-first`, `frontend-design`, `design-system-tokens`, `mobile-web-feel`, `web-interface-review`, `layout-shift-fix`, `ui-worst-case-data`, `webapp-testing-ts`, `ui-before-after-evidence`, `chrome-worktree-gate`, `local-gate-first`, `secrets-hygiene`, `docs-sync-for-pr`, `pr-writer`, `unslop`; `nuxt-best-practices`, `vue-best-practices`, `typescript-best-practices`, `component-api-design`; repo-local `.agents/skills/bilingual-content/SKILL.md`, `.agents/skills/content-validate/SKILL.md` and `.agents/skills/nuxt-local-gate/SKILL.md`.
- **Reviewer must load:** `review-rubric`, `ui-change-review-rubric`, `vue-react-code-review`, `web-interface-review`, `mobile-web-feel`, `test-coverage-review`, `ui-before-after-evidence`, `webapp-testing-ts`, `web-quality-audit`, `chrome-worktree-gate`, `docs-sync-for-pr`, `unslop`; `nuxt-best-practices`, `typescript-best-practices`. Privacy is checked by the gate's diff scan.

The writer's ready note includes `Skills read:`; the review header includes `Skills loaded:`.
