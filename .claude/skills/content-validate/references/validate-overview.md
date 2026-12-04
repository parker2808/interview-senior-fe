# validate-content.mjs overview

## Default content root

1. `process.env.CONTENT_DIR`
2. `process.argv[2]`
3. `.data/content` next to `scripts/` (created by `scripts/pull-data.mjs`, gitignored)

Missing root → exit 1 with `Content directory not found`.

## Main directories under root

| Path | Rule of thumb |
| --- | --- |
| `knowledge-base/*.json` | Each doc needs `slug`, `title`, `summary`, `category`, `order`, `sections` |
| `plan/days/*.json` | Exactly 30 day files; required day fields; optional `lab` stub |
| `plan/resources/*.json` | Each file validated if any exist; no files when directory missing |
| `plan/meta.json` | Optional; localized if present |
| `qna/categories.json`, `qna/questions.json` | Non-empty arrays |
| `practice/` | When `practice/` exists and has `meta.json`, `index.json`, or `steps/`, requires `meta.json`, step files, milestone wiring; optional `index.json`. Always ends with `validatePracticeDesign()` (design gallery when `practice/design/index.json` exists). When `practice/` is absent or has no step tree, only design validation runs if applicable. |

Errors accumulate in an array and print before exit 1. Success prints `Content OK (<root>)` and exits 0.

## Pull vs validate

`npm run data:pull` / `prebuild` / `predev` only fetch into `.data/content`. Validation is separate (`data:validate`). CI may skip production build when the content token secret is unset (see `.github/workflows/ci.yml`).