# Collapsible study sections

Date: 30 Dec 2026. Each study section opens and closes by hand, so a page stays short on a phone. No new dependency; no schema, content, API or data change.

This spec is the one definition of the role summary. For summary structure, collapsing and slice order it takes precedence over [2026-12-30-study-pages-core.md](2026-12-30-study-pages-core.md).

## Role summary

Surfaces: the static study page, the pack view, the FDE study page and the FDE cheat sheet. It stays near the top, under the page title.

**The role summary starts closed on every surface, phone and desktop.** A tap opens it, as do "Open all" and a link to it or to anything inside it. A reload without such a link shows it closed again. Print shows its content.

Structure:

1. One `<section>` with `aria-labelledby`. The summary adds no border, background, box padding, shadow or stripe; the page's own container is the only one around it.
2. A passage is a heading followed by one body element: a `p` for plain text, or one unstyled `div` for rendered markdown. No wrapper holds a heading and body together.
3. Groups run in `langs` order: all passages of the first language, then the next. A group may have one unstyled wrapper, and needs one when it carries `lang` or is not the first.
4. A group in a language other than the page's carries `lang`. A heading whose language differs from its group's carries its own `lang`.
5. By order, the second and later groups get the group gap and muted body text; their headings keep the accent colour. The first group gets neither, even with a `lang`.
6. Headings are real `h2` headings. Summary text starts on the same left edge as the page title.
7. The only disclosure is a native `details` / `summary` around the content, with the first heading inside `summary`.

Type (each app colour reaches at least 4.5:1 contrast in light and dark):

| Role | Size / line | Weight | Colour (static page / app) |
| --- | --- | --- | --- |
| Heading, every group | 17 px / 1.4 | 700 | `--accent` / `text-accent-ink` |
| Body, first group | 16 px / 1.6 | 400 | `--text` / `text-ink` |
| Body, later groups | 16 px / 1.6 | 400 | `--muted` / `text-ink-muted` |

Space: 16 px above the summary and 32 px below it; 4 px from a heading to its body; 16 px from a body to the next heading; 32 px between groups. No divider lines. Spacing sits on the element that follows a heading, so a closed block has no extra space.

`StudyJdSummary`, with the props in the core spec:

- The role heading shows only when `role` or a requirement exists, the role body only when `role` exists, the list only when `requirements` is not empty; the purpose always shows. Heading text is `labels.role` and `labels.purpose`.
- Markdown renders through the core safe renderer into the body `div`: no top margin on the first child, no bottom margin on the last, 8 px between blocks.
- Requirements are a plain `ul` under the role heading and body: 4 px above, 22 px left padding, one `li` each, no box. In markdown format each item uses the same renderer.
- With one entry in `langs` there is one group: no group gap and no muted text.
- Its root is `StudyCollapsibleSection`: it passes `id`, the first heading shown as `title`, `titleLang` when the heading's language differs from the page language, and the heading classes. It sets no `tabindex` of its own and does not pass `defaultOpen`.
- One constant holds `text-[17px] leading-[1.4] font-bold text-accent-ink` for the title and every other heading. The app has no 17 px step; no token is added.

## Shared component

`components/StudyCollapsibleSection`:

```ts
props: { id: string; title: string; titleClass?: string; titleLang?: LocaleCode; defaultOpen?: boolean }
// titleClass default 'text-lg font-bold text-ink'; defaultOpen default false
slots: default, meta // meta: non-interactive chips under the title
```

`utils/study-reveal.util.ts`:

```ts
openStudyTarget(target: Element): void // every ancestor details, the target if it is details, its direct child details[data-study-section]
revealStudyTarget(id: string): Element | null // getElementById, openStudyTarget, scrollIntoView({ block: 'start' })
setStudySectionsOpen(root: ParentNode, open: boolean): void
```

- Root `<section>` with `:id`, `tabindex="-1"` and `aria-labelledby`, holding `<details data-study-section>` and a native `summary` with the `h2` (id `<id>__title`, plain text, no `v-html`), the `meta` slot and a decorative chevron. The default marker is hidden and a press shows feedback.
- One unstyled, class-less `div` wraps the default slot. It is the only wrapper the component adds.
- No added `role`, `aria-expanded` or key handler. Nothing interactive inside `summary`. Header text stays selectable.
- No border, background, shadow or padding class on the root, `details` or `summary`. Room for the chevron is right padding on the title.
- The row's 44 px target is an invisible layer that extends upward when the row is shorter. A view leaves at least 16 px of clear space above each header, so the layer never covers a control in the open block above. That 16 px is enough for rows of 28 px or more; a shorter row reaches further up. Above the role summary is only the page title.
- On mount it reads the DOM `open` back, then opens for the URL hash; it watches `route.hash` after render. It only opens and never scrolls. It acts only when the target is its root or inside it, and ignores a malformed escape.
- Root scroll margin `calc(var(--app-header-h) + 4rem)`. Print: `[data-study-section]::details-content { content-visibility: visible; display: block; }` in `@media print`, as its own rule.
- Core boundary holds: no FDE import, no `fde.` or `jd.` key, no fetch, no locale string.

## Defaults, links, search, print, state

| Block | Starts |
| --- | --- |
| Role summary | closed |
| Learning sections, closing blocks, static numbered sections | closed |
| FDE cheat-sheet groups | open; only these pass `defaultOpen` |
| Static topics, answers, FDE cards | unchanged |

- The defaults are the same on phone and desktop; no script tests the width.
- A hash on load or change opens its target and everything around it. A link to a section root opens that section. A tap on a link to the current hash opens it again. A section rendered late opens when it mounts. `#I26` on the FDE study page works as before.
- "Open all" and "Close all" cover sections and the role summary, on the static page and in the pack view. They never open answers.
- The FDE study search and its flat card list do not change. A later search over sectioned content opens matching sections through `openStudyTarget`.
- Print shows closed content and hides chevrons. No `beforeprint` script.
- Nothing is stored. A reload gives the defaults; a `#id` link reopens its section.

## Static study page

Same file, URL and text. The script lands first (K2a), then markup and style (K2b), so no release has closed sections without the script.

- K2a: guard `decodeURIComponent` with try/catch; open the target's ancestors, then its direct child `details[data-study-section]` (`:scope >`, so a jump to the page top does not open the summary); a tap on the current hash opens it again; the contents highlight skips targets inside a closed `details` and also runs on `toggle`.
- K2a filter: while a search term or the unsure filter is active, open the topic and section around every shown quiz. Clearing closes nothing. A group button alone opens nothing.
- Keep the control in place: `applyFilter` takes the input, change or click event, and the group button handler passes it on. Read the control's `getBoundingClientRect().top` before and after opening, then `window.scrollBy` by the difference with `behavior: 'instant'`, because the page scrolls smoothly by default.
- The filter also runs once on load with no event. That call opens nothing and does not scroll.
- K2b: each of the 15 numbered sections and the role summary gets a child `details` with `data-study-section`, keeps its id, and its header row becomes `summary`. None has `open`. Both buttons select `details[data-study-section], details.topic`. The page still opens and closes without JavaScript, and print also shows closed topics and answers.
- The disclosure adds no box. The one allowance is `padding-right` on a numbered section header, to make room for the chevron.

## Limits

- Nothing here was run on Safari or an iPhone. By WebKit and MDN documentation read on 30 Dec 2026, find-in-page opens a closed section only from iOS 26.2 and may not scroll to the match. "Open all" before searching is the reliable path.
- On the app pages, before 26.2 a link to an item inside a closed section opens the section but may not scroll to the item.
- Printing closed sections relies on `::details-content` (Safari and iOS 18.4 or later). An older browser may print them closed; open them before printing.
- Some browsers may drop a heading inside `summary` from heading navigation; the named region still gives navigation. If an iPhone check shows that the open state is not announced, restore the default marker and check again. A different markup needs a design change.
- Each collapsible section is a named region.
- With every section closed on a wide screen the page barely scrolls, so some sections never become the highlighted contents item.
- Boxes already inside section content stay as they are in this work; flattening is a separate design.

## Changes to later slices

| Slice | Change |
| --- | --- |
| C4 | `StudyJdSummary` sits on the collapsible component and starts closed. Its root check becomes: passes `id` to the component and has no `tabindex` of its own |
| FDE-6 | Same files and code; the summary arrives flat, collapsible and closed |
| 4c-toc | The view's contents click calls `revealStudyTarget(id)` before focusing |
| 4d-section | The view wraps each `StudySection`; the priority chip goes in `meta`; no heading inside |
| 5a2-qa | The view wraps the interview questions block |
| 5a2-close | Questions to ask, checklist and sources are one component each, with no second heading |
| 5b-ui | `StudyChecklist` prints no block heading |

## Plan

1. K0: this spec.
2. K2a: static page script.
3. K2b: static page markup and style.
4. K1: component and util (also waits for C2).
5. C4: the summary, after K1 and its other dependencies.
6. FDE-6.
7. K3: cheat-sheet groups `pitch`, `rescue`, `ask`, titled by the `fde.sections.*` keys, start open, header inside each group's box.
8. Renderer slices, with K4 last: `studyPages.openAll` (`Open all` / `Mở hết mục`) and `studyPages.closeAll` (`Close all` / `Thu gọn hết mục`), buttons at least 44 px.

## Checks later slices must keep

- A role summary that starts open must fail the K2b test and the C4 test.
- Browser and screenshot evidence starts from the closed state.
- Find-in-page, `#id` links, VoiceOver and print on an iPhone are reported NOT RUN until tried on a real device.
