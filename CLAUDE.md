# CLAUDE.md

Instructions for Claude Code when working in this repository.

## What this is

My personal site: a deliberately minimal Hugo site, hand-written, no theme.
It replaced an al-folio Jekyll install, which was far too much machinery.
The old site is preserved on the `al-folio-archive` branch.

## Hard rules

- **Keep it small.** The whole site is ~8 source files. If a change would add a
  build step, a framework, a theme, an npm package or a Ruby gem, don't —
  propose it first and say what it costs. Twenty lines of plain CSS or vanilla
  JS beats a dependency.
- **No CSS frameworks, no Hugo themes.** All styling goes in
  `assets/css/main.css`, which is one readable file with the colour and type
  dials at the top in `:root`.
- **Explain changes in plain language.** I'm new to web development. When you
  touch a template, say what the file does and why the change works. Don't
  assume I know HTML/CSS/Hugo conventions.
- **Don't refactor what I didn't ask about.** Small reviewable steps.
- **Read `docs/decisions.md` before proposing anything structural.** Several
  obvious-looking suggestions have already been considered and rejected on
  purpose, with reasons.

## Read these when relevant

| Doc                       | When                                                      |
| ------------------------- | --------------------------------------------------------- |
| `docs/adding-content.md`  | Adding a post, note, project or talk; front matter; maths  |
| `docs/deploying.md`       | Anything about publishing, CI, or a failing deploy         |
| `docs/decisions.md`       | Before suggesting a library, framework, theme or rewrite   |
| `docs/not-built-yet.md`   | Before assuming an empty section is a bug                  |
| `docs/animated-mascot.md` | Any illustration in the page corner, or an animated mascot |

## Layout

```
hugo.toml            site config: title, nav menu, links, markdown settings
content/             the pages, as markdown — see docs/adding-content.md
layouts/             baseof, home, list, single, plus notes/ and partials/
                     for the notes section (partials/ also serve multi-page
                     posts — see docs/adding-content.md)
assets/css/main.css  the entire visual design
static/images/       pictures, served at /images/...
static/slides/       presentation decks, served at /slides/...
archive/             writing kept but not published; Hugo never reads it
```

`public/` is generated output. Never edit it, never commit it.

## Commands

```bash
hugo server     # dev server at http://localhost:1313, live-reloads, shows drafts
hugo            # production build into public/
```

Deploy is `git push` to `main`. See `docs/deploying.md`.

## Writing style for site content

Plain and direct. Short sentences. No marketing voice, no exclamation marks,
no "passionate about" or "leveraging". If a draft sounds like a LinkedIn
profile, it's wrong.
