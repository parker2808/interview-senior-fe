---
name: nuxt-local-gate
description: Run the interview-senior-fe local PR gate — npm ci, tests, data:validate, optional build, and context-check.sh. Use before opening or updating a PR; report NOT RUN when content token or Chrome flags are missing.
---

# Nuxt local gate

Order matches **AGENTS.md** navigation checks and `.github/workflows/ci.yml` intent. This skill does not replace Parker’s merge approval.

## Steps

Run from repo root (fresh worktree on a task branch):

```bash
npm ci
npm test
npm run data:validate
npm run build
bash .github/scripts/context-check.sh origin/main HEAD
```

Also: `git diff --check` on your changes; gitleaks/local secret hygiene per **secrets-hygiene**.

### `data:validate`

Needs a content tree: pulled `.data/content` (`CONTENT_REPO_TOKEN` or `CONTENT_LOCAL_PATH` in env — never commit) or aim `CONTENT_DIR` at `tests/fixtures`-derived temp dirs (see **content-validate**).

### `build`

`prebuild` runs `scripts/pull-data.mjs`. If no content token/local path, report **NOT RUN** for build (CI skips the same way when `CONTENT_REPO_TOKEN` is unset).

### `context-check.sh`

Ensures `PROJECT_CONTEXT.md` exists at HEAD and was updated when non-`docs/` files change (docs-only exempt). Label `skip-context` bypasses CI only.

## Browser / PDF

Do not launch Chrome for checks unless both `--use-mock-keychain` and `--password-store=basic` are set; otherwise mark browser-dependent steps **NOT RUN**.

## Scope-specific shortcuts

- Docs-only under `docs/` and agent markdown: context check still recommended; full `npm test`/`build` optional if no app change (state what you skipped).
- Content-shape edits: always `data:validate` + coordinated data PR.
- App-only: `npm test`; `build` when routes, Nitro, or Nuxt config change.

## Related skills

**local-gate-first**, **secrets-hygiene**, **docs-sync-for-pr**, **content-validate**, **nuxt-best-practices**, **vue-best-practices**, **typescript-best-practices**, **tdd-bugfix**.