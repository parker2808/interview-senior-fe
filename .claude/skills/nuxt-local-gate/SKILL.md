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

Ensures `PROJECT_CONTEXT.md` exists at HEAD and was updated when the diff vs base includes paths outside `docs/`. Only changes under `docs/` are exempt (see `.github/scripts/context-check.sh`: `grep -v '^docs/'`). Root files such as `CLAUDE.md`, `AGENTS.md`, `README.md`, and `.claude/**` are **not** exempt. Label `skip-context` bypasses CI only.

## Which steps when

Follow **AGENTS.md** → **Navigation and checks** for required commands (`npm ci`, `npm test` before a PR, `npm run build` for app/build changes, `npm run data:validate` for content-shape changes, `context-check.sh` after commit). This skill does not relax those rules.

- Content-shape edits: always `data:validate` plus a coordinated data PR when applicable.
- Report **NOT RUN** only when the brief or environment blocks a step (missing content token for `build`, etc.).

## Browser / PDF

Do not launch Chrome for checks unless both `--use-mock-keychain` and `--password-store=basic` are set; otherwise mark browser-dependent steps **NOT RUN**.

## Related skills

**local-gate-first**, **secrets-hygiene**, **docs-sync-for-pr**, **content-validate**, **nuxt-best-practices**, **vue-best-practices**, **typescript-best-practices**, **tdd-bugfix**.