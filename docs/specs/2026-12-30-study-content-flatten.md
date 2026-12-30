# Flat content inside study sections

Date: 30 Dec 2026. A study section keeps at most one level of visible frame, so a phone screen keeps its width for the text. No new dependency; no schema, content, API or data change. This spec sets the target; it does not say anything is built.

For the look of content inside a section, and for the `variant` prop of `InterviewQuestion` (R5), this spec takes precedence over [2026-12-30-study-pages-core.md](2026-12-30-study-pages-core.md) and over the line on boxes under "Limits" in [2026-12-30-study-collapsible-sections.md](2026-12-30-study-collapsible-sections.md). Open and close rules stay with the collapsible spec.

## The rule

**Inside a study section there is at most one level of visible frame.** Grouping comes from type, spacing and a 1 px divider line, as in the role summary.

A frame is a border on three or four sides, a background fill that differs from what is behind it, a shadow, or a left stripe. A top or bottom divider line is not a frame. Chips, number badges and inline code tint are text marks, not frames.

| May keep a frame | Reason |
| --- | --- |
| Code block and preformatted diagram | keeps white space, scrolls on its own, separates code from prose |
| Table that scrolls sideways | the edge shows that the table continues |
| Controls: answer and reveal buttons, search box, segmented filter, checkbox filter, copy button | a control needs a visible hit area |
| Modal dialog | a layer over the page, not section content |
| Quote inside authored markdown (left stripe) | the author's quotation mark |
| Checklist progress bar on the static study page | a status graphic; it holds no content |
| Copy button on a code block | the one allowed control inside a kept frame |
| Header row tint of the one sideways-scrolling table, and of `StudyTable` | the one allowed fill inside a kept frame |

Apart from the Copy button and that header row, no kept frame sits inside another frame. FDE study cards and their search stripe are not inside a section, and the FDE cheat sheet frames nothing inside its groups. Neither changes.

## Static study page

CSS only: no markup, text, id, URL or script change. Every selector starts with `section.sec` followed by a space, so the boxes in the page hero, the contents lists and the role summary rules are not touched. The rules will be one block placed directly before the print block.

| Element | Becomes |
| --- | --- |
| Section intro, paired cards, sources | plain text, 24 px between groups |
| Callouts and note blocks | a bold label in the accent colour, then the text; warning, bad and ok labels keep their status colour |
| Sub-topic | a 2 px divider, an 18 px bold title, the chevron fixed at the right; a press dims the row |
| Self-check question | a 1 px divider, question, answer button, answer text, checkbox |
| Day | a 2 px divider, number badge and title, checklist, practice paragraph |
| Table that stacks on phones | no outer frame and no header tint; header underline; at 640 px and below, rows are separated by a line |

## Pack renderer

These rules apply when the pack components are written; they are written flat from the start.

- **R1.** No wrapper in these eight components has a border box, background, shadow, ring, outline, radius or stripe: `StudySection`, `KeyPoints`, `CommonMistakes`, `SelfCheck`, `CodeExample`, `StudyTable`, `StudyClosing`, `StudyChecklist`. The one exception is the scroll wrapper of `StudyTable`. The same holds for the wrappers `StudyPackView.vue` places inside a section.
- **R2.** A block inside a section is an `h3` followed by its body, 4 px apart, with 24 px above the next heading. Heading classes come from one exported constant, `STUDY_BLOCK_HEADING_CLASS`, never a copied literal.
- **R3.** Repeated items (self-check and interview questions) are separated by `border-t border-line pt-4 mt-4`.
- **R4.** Allowed frames: `pre` (code frame classes go on the `pre`, not a wrapper); the `overflow-x-auto` wrapper of `StudyTable` and its header row; buttons and inputs; the reset dialog; the quote stripe inside rendered markdown.
- **R5.** FL2 work. `InterviewQuestion` will get `variant?: 'card' | 'flat'`, default `'card'`. `flat` will replace the root card classes with `border-t border-line pt-4`, render the question as `h3` with `text-base font-bold leading-snug text-ink`, and drop the `sm:text-lg` step from the short answer. No size step in `flat` will be larger than 16 px. The pack view will pass `flat`; FDE will pass nothing and will look the same.
- **R6.** The markdown wrapper in a pack section and in the `flat` card will add `[&_h1]:text-base [&_h2]:text-base [&_h3]:text-base [&_h4]:text-base`. The `flat` card part is FL2 work. Not tried in a browser; FL2 will check it there.

Type in a pack section, at every width:

| Text | Size and colour | Classes |
| --- | --- | --- |
| Section title (unchanged) | 18 px bold, ink | `text-lg font-bold text-ink` |
| Block heading | 17 px bold, accent | `text-[17px] leading-[1.4] font-bold text-accent-ink` |
| Interview question, flat | 16 px bold, ink | `text-base font-bold leading-snug text-ink` |
| Body, short answer, self-check question | 16 px or less | `text-base leading-relaxed text-ink` |
| Headings inside markdown | 16 px bold | R6 |

`STUDY_BLOCK_HEADING_CLASS` will hold the block heading classes. It will live in `src/modules/study-pages/utils/study-class.util.ts`; C4 will create it, and `StudyJdSummary` will use it for its title and headings.

The pack markdown renderer runs with `gfm: false`, so pack text can produce code blocks and quotes but no tables.

## Unchanged behaviour

Open and close defaults, answer reveal, search, "Open all" and "Close all", hash links, checklist storage, keyboard order, ids and URLs do not change.

## Plan

1. FL0: this spec.
2. FL1: the static page rules, right after collapsible K2b is merged and checked on production. "Before" screenshots are retaken on that base, and the K2b iPhone checks are reported separately.
3. FL1b, after FL1 is merged and checked: on phones, a stacked table cell keeps text and inline code together.
4. C4 adds `study-class.util.ts`. If C4 merges without it, FL-H adds it and switches `StudyJdSummary` to it before 4d-section.
5. 4d-section, 4d-points, 4d-table, 5a1-code, 5a1-self, 5a2-close and 5b-ui write their components flat.
6. FL2, after K4, C5 and every renderer slice touching its files or a component the guard reads: the `flat` variant, the pack view and a guard test.
7. FL2a and FL2b only if a pack component lands with a frame: they restyle it after K4, before FL2.

Only one pull request that changes the static page is open at a time.

## Limits and evidence

- Divider lines are below 3:1 contrast. They are decoration; space, type and the heavier line carry the grouping.
- In dark mode a code block frame is faint against the page once the box around it is gone.
- A test of the static page will read its source. It will claim nothing about the rendered page, and it will not catch a box added by a selector that does not start with `section.sec` and a space.
- A pack guard test will read component templates and the pack view. It will not catch a class built in script or in a `<style>` block.
- Browser and screenshot evidence starts from the closed state.
- VoiceOver, find-in-page, print and tap feedback on an iPhone are reported NOT RUN until tried on a real device.
