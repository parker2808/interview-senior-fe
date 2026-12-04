---
name: content-validate
description: Run and interpret content-shape validation via scripts/validate-content.mjs and npm run data:validate. Use when editing pulled JSON shapes, plan/KB/Q&A fixtures, or before a content-coordinated PR.
---

# Content validate

## Authority

This skill does not grant merge/deploy authority. Follow **AGENTS.md** and **PROJECT_CONTEXT.md**. Never commit pulled content under `.data/content/`. Never print or log `CONTENT_REPO_TOKEN` or other secrets.

## What runs

From repo root:

```bash
npm run data:validate
```

Equivalent: `node scripts/validate-content.mjs`. Content root resolution (first match wins):

1. `CONTENT_DIR` environment variable
2. `process.argv[2]` (directory path argument)
3. Default `.data/content` beside `scripts/`

```bash
CONTENT_DIR=/path/to/fixture-tree node scripts/validate-content.mjs
# or
node scripts/validate-content.mjs /path/to/fixture-tree
```

## What it checks

`scripts/validate-content.mjs` walks the content tree and:

- Requires knowledge-base docs (except `index.json`), **30** files under `plan/days/`, Q&A bank. Each file under `plan/resources/` is validated when present (empty/missing directory skips resources). When a `practice/` tree exists (`meta.json`, `index.json`, or `steps/`), validates `practice/meta.json`, optional `practice/index.json`, step JSON under `practice/steps/`, then `practice/design/` when applicable via `validatePracticeTree()`.
- Enforces required fields per document type (KB `slug`, `sections`, plan day `studyLinks`, `algorithm`, etc.).
- Recursively verifies every `Localized` object has non-empty `en` and `vi` when either side is non-empty.

`schema/content.schema.json` documents the `Localized` primitive and block shapes; the script is the authoritative gate in this repo.

## Fixtures (no token)

Vitest uses temporary trees, for example `tests/fixtures/plan-content-tree.mjs` and `tests/plan-lab.test.ts` calling the validator with `CONTENT_DIR` set. Prefer the same pattern for ad-hoc checks instead of copying real content into git.

## Related skills

Name only (no paths): **secrets-hygiene**, **docs-sync-for-pr**, **nuxt-local-gate**, **bilingual-content**, **plan-rewrite**.

## Detail

See [references/validate-overview.md](references/validate-overview.md) for directory layout and exit codes.