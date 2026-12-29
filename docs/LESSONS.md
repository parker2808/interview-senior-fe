# Lessons

- 2026-11-15: A bot job-review deep link is not an archive-action link; keep action tokens unconfigured until the bot recognizes and verifies them, and fall back to a plain chat plus a copyable command.

- 2026-11-15: A browser check can pass its assertions but still time out in continuous integration when a development server's child processes keep a pipe open; stop the full process group during cleanup.

- 2026-11-15: Keep optional content discovery separate from existing FDE routes; a missing modules index must fall back to the original version 1 pack.

- 2026-11-15: The shared Markdown renderer accepts raw HTML; FDE details need an isolated safe renderer that escapes HTML, drops active link/image URLs and preserves fenced whitespace instead of stripping Markdown markers.

- 2026-11-15: Optional content modules need a lightweight availability endpoint so the hub does not download the full study pack.

- 2026-10-31: An agent edited the main checkout on `main` instead of its worktree. Always use a T3 worktree branch; the pre-commit hook now blocks `main` and `master`.
- 2026-10-31: A free model failed silently or hit quota without notice. Run work through `~/ai-tools/t3-run.sh` watchdog, which switches model and reports failures.
- 2026-10-31: A big task skipped its plan/spec step. Write the plan before coding and put a spec in `docs/specs/` for big tasks.
- 2026-11-10: A documentation-only guide revision must update both README languages and verify the generated catalog count against the paired content worktree.
- 2026-11-10: Keep localized README guide placement parallel to English and distinguish a new catalog entry from a preexisting topic.
- 2026-11-10: Confirm renderer capability before authoring tutorial diagrams; the current content renderer prints code blocks but does not execute Mermaid.
- 2026-11-10: In paired content/app PRs, distinguish a disposable lab's observed output from production status in both README languages.
- 2026-12-30: A watcher with `immediate: true` in a page's async setup ran before mount, so `nextTick` rendered no new cards and a deep link did not scroll. Read the DOM from `onMounted`, and test a link past the first rendered batch.
