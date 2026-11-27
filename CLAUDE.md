# CLAUDE.md

Instructions for Claude Code when working in this repository.

## What this is

My personal site: a deliberately minimal Hugo site, hand-written, no theme.
It replaced an al-folio Jekyll install, which was far too much machinery.
The old site is preserved on the `al-folio-archive` git branch.

## Hard rules

- **Keep it small.** The whole site is ~8 files. If a change would add a build
  step, a framework, a theme, an npm package or a Ruby gem, don't — propose it
  first and say what it costs. Twenty lines of plain CSS or vanilla JS beats a
  dependency.
- **No CSS frameworks.** All styling goes in `assets/css/main.css`, which is
  one readable file with the colour and type "dials" at the top in `:root`.
- **Explain changes in plain language.** I'm new to web development. When you
  touch a template, say what the file does and why the change works. Don't
  assume I know HTML/CSS/Hugo conventions.
- **Don't refactor what I didn't ask about.** Small reviewable steps.

## The layout of it

```
hugo.toml            site config: title, nav menu, links, markdown settings
content/
  _index.md          the home page intro text
  posts/             long-form writing
  notes/             short notes
  projects/          projects
  talks/             presentations
layouts/
  baseof.html        the HTML shell every page sits inside
  home.html          the home page
  list.html          a section index (/posts/, /notes/, ...)
  single.html        one post/note/project/talk
assets/css/main.css  the entire visual design
static/images/       pictures, served at /images/...
static/slides/       presentation PDFs, served at /slides/...
```

Front matter a page can use: `title`, `date`, `blurb` (grey one-liner in
lists), `math: true` (loads MathJax), `external:` (list links elsewhere),
`slides:` and `code:` (buttons on a single page).

## Commands

```bash
hugo server     # dev server at http://localhost:1313, live-reloads
hugo            # build into public/ (generated, gitignored)
```

## Writing style for site content

Plain and direct. Short sentences. No marketing voice, no exclamation marks,
no "passionate about" or "leveraging". If a draft sounds like a LinkedIn
profile, it's wrong.
