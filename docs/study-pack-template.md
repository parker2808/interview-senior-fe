# Study pack template

A study pack is content only. `schema/study-pack.schema.json` and `scripts/lib/study-pack-validate.mjs` decide what is valid; this page explains them for authors.

## Before you write

- Write every pack, draft included, as if anyone could read it.
- No client, employer or candidate names. No real job description or CV text. No secrets.
- For a published pack, the slug, title, description and `topicTags` are returned by `GET /api/study-pages` without a PIN. `description` and `topicTags` are not drawn on the pack page.
- Section and checklist ids can appear in the address bar or browser storage: write them like public slugs.

## Where the files go

```
study-packs/<slug>/pack.json
study-topics/<id>.json   (optional shared topics)
```

- One pack is one `pack.json`. No section files, notes or extra folders beside it.
- `study-packs/` holds pack folders only; `study-topics/` holds `.json` files only.
- A stray or invalid file, in a draft too, fails `predev` and `prebuild` and blocks every deploy until it is removed or fixed. The last good deployment stays up.
- The folder name must equal `slug`. Slug `fde` is reserved.
- Do not commit `study-packs/index.json`; the validator regenerates it.

## Example

```json
{
  "schemaVersion": 1,
  "slug": "example-pack",
  "title": { "en": "Example study pack", "vi": "Bộ ôn tập mẫu" },
  "description": { "en": "A made-up pack that shows the shape.", "vi": "Một bộ giả định để minh họa cấu trúc." },
  "topicTags": [{ "en": "example", "vi": "ví dụ" }],
  "addedDate": "2000-01-01",
  "order": 100,
  "status": "draft",
  "sections": [
    {
      "id": "jd-summary",
      "title": { "en": "Role summary", "vi": "Tóm tắt vị trí" },
      "priority": "P0",
      "summary": { "en": "What this page helps you practise.", "vi": "Trang này giúp bạn luyện điều gì." },
      "explanation": { "en": "A made-up role, described in general words.", "vi": "Một vị trí giả định, mô tả bằng lời chung." },
      "keyPoints": [{ "en": "A made-up requirement", "vi": "Một yêu cầu giả định" }],
      "codeExamples": [],
      "commonMistakes": [],
      "selfCheck": []
    },
    {
      "id": "example-lesson",
      "title": { "en": "Example lesson", "vi": "Bài học mẫu" },
      "priority": "P1",
      "summary": { "en": "One or two sentences.", "vi": "Một hoặc hai câu." },
      "explanation": { "en": "First paragraph.\n\nSecond paragraph with `inline code`.", "vi": "Đoạn thứ nhất.\n\nĐoạn thứ hai có `mã trong dòng`." },
      "keyPoints": [{ "en": "One point", "vi": "Một ý" }],
      "codeExamples": [{ "lang": "ts", "code": { "en": "const answer = 42", "vi": "const answer = 42" } }],
      "tables": [{ "headers": [{ "en": "Term", "vi": "Thuật ngữ" }], "rows": [[{ "en": "Example", "vi": "Ví dụ" }]] }],
      "diagrams": [{ "en": "input -> output", "vi": "đầu vào -> đầu ra" }],
      "commonMistakes": [{ "en": "One mistake", "vi": "Một lỗi" }],
      "selfCheck": [
        {
          "question": { "en": "What did you learn?", "vi": "Bạn đã học được gì?" },
          "answer": { "en": "A short answer.", "vi": "Một câu trả lời ngắn." }
        }
      ]
    }
  ],
  "knowledgeBaseRefs": [],
  "sharedTopicRefs": [],
  "relatedPages": [],
  "interviewQuestions": [
    {
      "question": { "en": "An example question?", "vi": "Một câu hỏi mẫu?" },
      "shortAnswer": { "en": "The short answer.", "vi": "Câu trả lời ngắn." },
      "detailedAnswer": { "en": "The longer answer.", "vi": "Câu trả lời đầy đủ hơn." }
    }
  ],
  "questionsToAsk": [{ "en": "A question for the interviewer?", "vi": "Một câu hỏi cho người phỏng vấn?" }],
  "checklist": [{ "id": "example-check", "text": { "en": "Say the answer aloud", "vi": "Nói thành tiếng câu trả lời" } }],
  "sources": [{ "title": { "en": "Example source", "vi": "Nguồn mẫu" }, "url": "https://example.com/guide" }]
}
```

## Fields

Pack and section fields (each `en`/`vi` pair must be non-blank unless noted):

| Field | Req | Rule / shows |
| --- | --- | --- |
| `schemaVersion` | yes | `1`; not shown |
| `slug` | yes | `^[a-z0-9]+(?:-[a-z0-9]+)*$`, folder name, not `fde`; URL and checklist key |
| `title` | yes | `en`/`vi`; pack page heading; list API when published |
| `description` | yes | `en`/`vi`; list API when published, not on the pack page |
| `topicTags` | yes | may be `[]`; list API when published, not on the pack page |
| `addedDate` | yes | `YYYY-MM-DD`; not shown |
| `order` | yes | integer; sorts list API |
| `status` | yes | `draft` (not served) or `published` |
| `sections` | yes | unique `id`; see below |
| `knowledgeBaseRefs` | yes | may be `[]`; checked, not drawn |
| `sharedTopicRefs` | yes | may be `[]`; topics after pack sections |
| `relatedPages` | no | checked, not drawn; in a published pack, targets must be published |
| `interviewQuestions`, `questionsToAsk`, `checklist`, `sources` | yes | may be `[]`; closing blocks; checklist ids in storage |
| section `id` | yes | same slug pattern, unique; address bar |
| section `title`, `priority` | yes | `P0`–`P2`; priority chip on lessons only |
| `summary`, `explanation`, `keyPoints` | yes | Markdown; on `jd-summary`: purpose, role, requirements |
| `codeExamples`, `commonMistakes`, `selfCheck` | yes | may be `[]`; lessons only (not `jd-summary`) |
| `tables`, `diagrams` | no | optional; lessons only |

Unknown fields fail at every level, including `$schema`.

Checklist `id` uses the same slug pattern. `sources[].url` must be `https://` with no user name or password (as `URL` parses it), or `/docs/en/<doc>` or `/docs/vi/<doc>` with an optional `#heading` that exists in that doc; no spaces, backslashes or control characters in the string.

A `knowledgeBaseRefs` entry is `{ slug, sectionId, summary? }`. `slug` names a knowledge-base doc; `sectionId` matches the English heading id in that doc; optional `summary` has `en` and `vi`. It is checked but not drawn.

## Text and Markdown

- Both `en` and `vi`, not blank. Vietnamese should read naturally, not word for word.
- Markdown is read in: `summary`, `explanation`, `keyPoints`, `commonMistakes`, self-check `answer`, interview `shortAnswer` and `detailedAnswer`. All other text is plain.
- No `#` headings. No pipe tables (use `tables`). No raw HTML, images or links in prose (put links in `sources`).
- Use LF line endings in code. No bidirectional control characters.
- Keep code short. Lines wrap in print. `lang` is not shown on the page.
- Tables: give each row as many cells as the headers (not checked). Keep columns few; very wide tables print badly. Line breaks and tabs in a cell collapse.
- A diagram is plain text. Do not start it with blank lines.

## The first section: jd-summary

- Required first in a published pack, with at least one key point.
- `explanation` = the role, `keyPoints` = requirements, `summary` = purpose. General words only.
- Keep `codeExamples`, `commonMistakes`, `selfCheck` as `[]` and omit `tables` and `diagrams`: they are not shown.

## Shared topics, references and related packs

- A topic file is one section object; `id` = file name. Topics have no `status`, so every topic must be safe to publish.
- `sharedTopicRefs` adds topics after the pack's own sections. A topic id must not repeat a section id in the pack.
- `knowledgeBaseRefs` and `relatedPages` are checked but not drawn. Do not rely on either for learning content or navigation.
- A published pack's `relatedPages` may name published packs only, so packs that point at each other are published together.

## Draft and published

- New packs start as `draft`. Drafts are validated but not served.
- Change to `published` only when the owner asks. A published pack needs `jd-summary` first with at least one key point, and learning content beyond it.
- Learning content means at least one of: another section, a `sharedTopicRefs` entry, or a `knowledgeBaseRefs` entry. The last passes the check but draws nothing, so do not rely on it alone.
- Changing `slug` changes the address and drops saved checklist ticks; changing a checklist `id` drops that tick.

## Check your work

```sh
npm ci
node scripts/validate-study-packs.mjs <content-dir>
node scripts/check-study-lock.mjs --content <content-dir>
```

- `<content-dir>` is the folder that contains `study-packs/`.
- Read the count. `validate-study-packs.mjs` prints `N pack(s), M topic(s)`: a wrong folder also passes, with 0 packs. `N` must equal your number of pack folders.
- `check-study-lock.mjs` adds two test packs of its own, so its count is yours plus 2.
- `check-study-lock.mjs` needs Node 22.18 or later, builds the app, and is run before merging a content change.
- `validate-study-packs.mjs` writes `study-packs/index.json` into `<content-dir>`: do not commit it.

## Preview a pack

- `npm run dev` needs a full content tree: `knowledge-base/`, `plan/` and `qna/` beside `study-packs/`. A folder with packs only is rejected. Use a temporary copy of the content, not your checkout.
- In that copy, set the pack to `published` (drafts are not served).

```sh
INTERVIEW_PASSCODE=<six digits> CONTENT_LOCAL_PATH=<content-copy> npm run dev
```
- Open `http://localhost:3000/study-pages/<slug>` and enter the same six digits. The `/study-pages` menu does not list packs yet.
- Do not commit the `published` change unless the owner asked to publish.

## Checklist

Privacy

- [ ] No client, employer or candidate names; no real job description or CV text; no secrets
- [ ] slug, title, description, topicTags, section ids and checklist ids are public-safe
- [ ] Every shared topic the pack names is publishable
- [ ] No pack text, name or link is copied into the app repo or any other public file

Files

- [ ] Only `study-packs/<slug>/pack.json` (and `study-topics/<id>.json`); no `index.json` or notes committed
- [ ] Folder name equals slug

Content

- [ ] en and vi both written and both read naturally
- [ ] First section is jd-summary and states role, requirements and page purpose
- [ ] Nothing important sits only in jd-summary fields that are not shown
- [ ] Learning content does not depend on knowledgeBaseRefs
- [ ] No # headings or pipe tables; code and tables read well on a phone
- [ ] Facts and metrics are not invented; unknowns are marked (uncertain)
- [ ] Interview questions, questions to ask, checklist and sources reviewed
- [ ] Every source opens

Release

- [ ] status is draft unless the owner asked to publish
- [ ] Packs that name each other are published together
- [ ] Both check commands pass and report the expected pack count
- [ ] The content repository's README is updated in the same change