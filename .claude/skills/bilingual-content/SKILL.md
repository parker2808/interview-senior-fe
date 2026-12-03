---
name: bilingual-content
description: Keep UI chrome in i18n/locales and document text in Localized JSON aligned (vi/en). Use when editing copy, locales, KB/plan content, or Vietnamese wording.
---

# Bilingual content

## Two layers

1. **UI chrome** — `i18n/locales/en.json` and `i18n/locales/vi.json` (`@nuxtjs/i18n`, default `vi`, `no_prefix`). Add or change keys in **both** files; Vietnamese must read naturally, not word-for-word from English (see **AGENTS.md**).
2. **Pulled documents** — KB, plan, Q&A, practice data in `<private-content-repo>`. Every user-facing string uses `Localized { en, vi }` per `schema/content.schema.json`.

Never invent facts; mark unknowns **(uncertain)** in project docs.

## Validation

- **Content JSON:** `npm run data:validate` / `scripts/validate-content.mjs` walks all `Localized` nodes (see **content-validate** skill).
- **Vitest:** `tests/spec-locale.test.ts` covers **practice design spec** Markdown paths (`.vi.md` sibling), not `i18n/locales` key parity. There is no dedicated test that diffs `en.json` vs `vi.json` keys; review locale files manually or extend tests if you add many keys.
- **Search/index tests** such as `tests/kb-search.test.ts` assert both locales for indexed content blocks.

## Practice specs

`src/modules/practice/utils/spec-locale.util.ts` maps English spec paths to `*.vi.md` siblings; fallback to English when Vietnamese is missing (tested in `spec-locale.test.ts`).

## Related skills

**content-validate**, **plan-rewrite**, **nuxt-best-practices**, **vue-best-practices**, **typescript-best-practices**, **docs-sync-for-pr**, **secrets-hygiene**.