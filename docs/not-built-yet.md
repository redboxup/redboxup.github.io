# Not built yet

What's deliberately missing, so nobody mistakes an empty section for a bug.
Delete an item when it's done — this file should shrink, not grow.

## Content

- **Real posts.** `content/posts/hello.md` is a feature demo, not a post. Delete
  it once something real is published.
- **Projects.** Five entries are written but still `draft: true`, so the live
  `/projects/` page is empty. Drop the `draft:` line from each to publish.
- **Talks.** Live. Two older Epoch (IIT Hyderabad) talks are written but still
  `draft: true`. The reveal.js template is `static/slides/demo-deck/`; it has
  no page in `content/talks/`, so it is reachable only by its direct URL.
- **Notes.** The structure is built; the collection isn't. Three sample notes
  exist (`notes/ml/bias-variance`, `notes/ml/svm`,
  `notes/systems/url-shortener`) to demonstrate the three note shapes —
  concept, algorithm with a collapsible derivation, and case study. They are
  real content rather than placeholders, so they can stay, but they were
  written to show the format. `content/notes/dl/` is an empty subject.
- **Cross-cutting topic index.** Discussed and not built. `disableKinds` in
  `hugo.toml` still switches Hugo's taxonomies off, so the `topics:` idea — one
  page listing every note about kernels regardless of subject folder — doesn't
  exist. Remove `"taxonomy"` and `"term"` from that line and add a template if
  the subject folders start feeling too rigid.

## A CV page

Not started. The old al-folio config held real data worth reusing, recoverable
with:

```bash
git show al-folio-archive:_data/cv.yml
```

**Caution:** only the `Education` section in that file is real —

- IISc Bangalore, M.Tech. (Research), Computational & Data Sciences, 2023–2026
- IIT Hyderabad, M.Sc. Physics, 2021–2023
- Delhi University, B.Sc. Physics, 2018–2021

The `Experience` section is still al-folio's Albert Einstein placeholder text
(Princeton, Caltech, Kaiser Wilhelm Institute). It must be replaced by hand, not
migrated.

Likely shape: a single `content/cv.md` written as plain markdown, plus a nav
entry in `hugo.toml`. No special layout needed. A PDF in `static/` can be linked
from it.

## Interactive figures

None yet. The plan is Python-rendered video first, hand-written `<canvas>` for
figures that need interaction. See `decisions.md`.

## Site odds and ends

- **The RSS feed lists the wrong pages.** Hugo's built-in feed lists every
  regular page: the notes, dated 1 January 0001, and each page of a multi-page
  post, also undated, while a multi-page post's landing page is missing. A
  small custom feed template listing the same entries as the home page's News
  would fix all three. See `decisions.md`, 2026-12-25.
- **No `favicon`.** The browser tab shows a default icon.
- **No social preview image.** Links to the site in chat apps won't show a card.
  Needs an `og:image` meta tag and an image in `static/`.
- **The author's email is not published.** There's a commented-out block in
  `hugo.toml` under `params.links` if that changes.
- **Action versions in `deploy.yml`** emit a Node 20 deprecation warning. Builds
  fine; see `deploying.md`.
