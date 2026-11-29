# redboxup.github.io

My personal site: <https://redboxup.github.io>

A deliberately minimal [Hugo](https://gohugo.io/) site — no theme, no CSS
framework, no npm. Eight source files, all of them readable in one sitting.

## Running it locally

Hugo is the only thing you need.

```bash
brew install hugo     # once
hugo server           # http://localhost:1313, live-reloads on save
```

## Publishing

Push to `main`. A GitHub Actions workflow builds and deploys it.

```bash
git add -A && git commit -m "describe the change" && git push
```

## What's where

```
hugo.toml            site title, nav menu, links, markdown settings
content/
  _index.md          home page intro text
  posts/             long-form writing
  notes/             revision notes, in a folder per subject
  projects/          projects
  talks/             presentations
layouts/
  baseof.html        the HTML shell every page sits inside
  home.html          the home page
  list.html          a section index (/posts/, /projects/, /talks/)
  single.html        one post/project/talk
  notes/             the notes section: subject pages and one note
  partials/          snippets shared between templates
assets/css/main.css  the entire visual design
static/images/       pictures, served at /images/...
static/slides/       presentation decks, served at /slides/...
```

`public/` is generated output and is gitignored.

## Docs

- [Adding content](docs/adding-content.md) — posts, notes, projects, talks
- [Deploying](docs/deploying.md) — how it ships, and how to debug it
- [Decisions](docs/decisions.md) — why it's built this way
- [Not built yet](docs/not-built-yet.md) — what's intentionally missing

## History

This replaced an [al-folio](https://github.com/alshedivat/al-folio) install,
which was ~15 Ruby gems and 20 CI workflows for three paragraphs of content. The
old site is preserved intact on the `al-folio-archive` branch.
