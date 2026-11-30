# Archived slide text — MARVEL talk

These are the markdown slides written for a reveal.js version of the MARVEL
talk, kept for the writing. The deck itself was removed on 2026-11-30: the talk
is image-heavy, and a fixed-layout PDF from the thesis defense suits it better
than HTML slides. See `docs/decisions.md`.

Nothing in `archive/` is published. Hugo only reads `content/`, `layouts/`,
`assets/` and `static/`, so this folder is ignored by the build and never
appears on the site. It is here so the text is findable without digging through
git history.

The figures those slides referenced (7 PNGs, 4.3 MB) were deleted. They are
still in git history if ever needed:

```bash
git show 29c34bc:static/slides/marvel-talk/images/intro-id-vs-ood-density.png > recovered.png
```
