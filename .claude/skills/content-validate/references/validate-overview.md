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
| `plan/resources/*.json` | `id`, `title`, `sections` |
| `plan/meta.json` | Optional; localized if present |
| `qna/categories.json`, `qna/questions.json` | Non-empty arrays |
| `practice/design/` | Validated only when `index.json` exists |

Errors accumulate in an array and print before exit 1. Success prints nothing and exits 0.

## Pull vs validate

`npm run data:pull` / `prebuild` / `predev` only fetch into `.data/content`. Validation is separate (`data:validate`). CI may skip production build when the content token secret is unset (see `.github/workflows/ci.yml`).