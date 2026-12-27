# Adding content

Every page on this site is one markdown file in `content/`. Pick the folder,
create a file, write markdown, push. There is no registration step and no index
to update — Hugo finds the file and lists it automatically.

## Which folder

| Folder              | For                                        | Label shown in lists |
| ------------------- | ------------------------------------------ | -------------------- |
| `content/posts/`    | Long-form writing, explanations            | `essay`              |
| `content/notes/`    | Revision notes, organised by subject       | — see below          |
| `content/projects/` | Things built                               | `project`            |
| `content/talks/`    | Presentations, with slides attached        | `talk`               |

`posts`, `projects` and `talks` appear merged, newest first, on the home page.
Each also has its own index page at `/posts/`, `/projects/`, `/talks/`.

`content/notes/` is deliberately different and is **not** on the home page.
It's reference material organised by subject, not a timeline, so listing it by
date would bury everything else. It's reachable from the nav bar. See
"Adding a note" below.

## Front matter

The block between `---` lines at the top of a file. Only `title` and `date` are
required.

```yaml
---
title: "What attention is actually doing"
date: 2026-11-27
blurb: "The one-line description shown under the title in lists."
math: true # loads MathJax on this page only
draft: true # built locally, excluded from the live site
---
```

Extra keys for specific cases:

| Key         | Effect                                                                 |
| ----------- | ---------------------------------------------------------------------- |
| `slides:`   | Adds a "Slides →" button. Use `/slides/my-deck.pdf`                    |
| `code:`     | Adds a "Code →" button. Use a full GitHub URL                          |
| `external:` | Lists the entry but links somewhere else entirely, e.g. a company blog |

`external:` is for work published elsewhere that you still want on your
timeline. The entry appears in the list and the title links straight out; no
page is created on this site.

## Adding a blog post

1. Create `content/posts/some-slug.md`. The filename becomes the URL, so use
   lowercase words with hyphens — it ends up at `/posts/some-slug/`.
2. Add front matter with `title`, `date` and a `blurb`.
3. Write markdown below it.
4. Check it at <http://localhost:1313> (`hugo server` if not already running).
5. Commit and push. Live in about a minute.

`content/posts/hello.md` is a working example of every feature — math, code
blocks, headings, quotes. Copy it as a starting point, or delete it once real
posts exist.

## A post in several pages

When a post gets too long for one page, make it a folder. It then works like a
notes subject: a landing page, the other pages listed in a sidebar, and
previous / next links at the bottom of each page. The tokenisation post is the
working example.

```
content/posts/llm_engineering_tokenization/
  _index.md               the landing page → /posts/llm_engineering_tokenization/
  text-representation.md  → /posts/llm_engineering_tokenization/text-representation/
  byte-pair-encoding.md
  minimal-bpe.md
  ...
```

`_index.md` takes the place of the single post file. It holds the post's front
matter, its opening text, and the reading order:

```yaml
---
title: "LLM101: Tokenisation"
date: 2026-12-25
blurb: "One tokenisation to rule them all"
order:
  - group: Background
    notes:
      - text-representation
      - byte-pair-encoding
  - group: Scaling BPE
    notes:
      - minimal-bpe
---
```

`order:` is exactly the notes format, the `notes:` key included, and behaves
the same way: a flat list or groups, a page you forget to list appears at the
top of the sidebar, and a name with no matching file prints a build warning.
See "Adding a note" below.

Each page needs only a `title`, plus `math: true` if it has maths. Give it no
`date`: the date is shown once, on the landing page. A `blurb` is optional and
shows under the page's title.

What happens without any further setup:

- The post is listed **once**, as its landing page, on the home page and on
  `/posts/`. Its pages are reached through the sidebar.
- The landing page's "next" link goes to the first page, and the first page's
  "previous" link goes back to the landing page.
- MathJax and the figure scripts load per page, so a page without figures stays
  light.

To turn a long post into one: make a folder with the post's filename (minus
`.md`), move the front matter and the opening into `_index.md`, cut each part
into its own file, and delete the old file. Because the folder has the old
file's name, the post's address doesn't change.

## Adding a talk with slides

1. Put the deck in `static/slides/`. A PDF is fine and needs nothing else:
   `static/slides/attention-talk.pdf` is served at `/slides/attention-talk.pdf`.
2. Create `content/talks/attention-talk.md`:

   ```yaml
   ---
   title: "Attention, from scratch"
   date: 2026-11-27
   blurb: "Talk given at IISc"
   slides: /slides/attention-talk.pdf
   ---
   ```

3. Write a paragraph of context below the front matter — what the talk covered,
   who it was for. The page is worth more than a bare download link.

For HTML decks (reveal.js) the same thing applies, except the deck is a folder:
`static/slides/attention-talk/index.html`, and `slides:` points at
`/slides/attention-talk/`. Hugo copies everything under `static/` to the site
untouched, so a self-contained deck needs no integration.

### Which format

A PDF if the talk leans on figures, or if a deck already exists — a conference
talk, a defense, a colloquium. reveal.js if the talk is mostly code and prose,
or wants a live figure running in it. Don't re-author an existing deck as HTML;
see `docs/decisions.md`, 2026-11-30.

Either way, keep the PDF's own folder: `static/slides/thesis-defense/` holds
`thesis-defense.pdf` and anything that goes with it, like a handout or a poster.
Compress a PDF before committing it if it's over a few MB — slide exports are
often needlessly large.

## Making a reveal.js deck

`static/slides/demo-deck/` is a working template. It is one HTML file with no
build step: reveal.js loads from a CDN, and the slides are markdown inside a
`<textarea>` in the middle of the file. Open it in a browser and it is a deck.

It has no page in `content/talks/`, so it never appears in a list — it is a
file to copy, not a talk. Open it directly at `/slides/demo-deck/`.

1. Copy the folder: `cp -r static/slides/demo-deck static/slides/my-talk`
2. Open `static/slides/my-talk/index.html` and find the line
   `YOUR SLIDES START HERE`. Everything from there to `YOUR SLIDES END HERE`
   is yours; the rest of the file you can leave alone.
3. Write markdown. `---` on its own line starts the next slide, `--` stacks a
   slide below the current one, and `Note:` begins speaker notes.
4. Add `content/talks/my-talk.md` with `slides: /slides/my-talk/`.

The template demonstrates fragments, code blocks, maths, images and speaker
notes, and the last slide lists the keys for presenting. For a PDF handout,
add `?print-pdf` to the deck's URL and print.

The deck carries its own copy of the site's colours and font in a `<style>`
block, so it matches the site but is not wired to `main.css` — a deck stays
self-contained and keeps working on its own. If you change the palette in
`assets/css/main.css`, change it in the deck too.

## Adding a note

Notes live two folders deep: `content/notes/<subject>/<note>.md`. The
subject folder is the only level of nesting — don't add a third.

```
content/notes/
  _index.md            the text on /notes/
  ml/
    _index.md          the text on /notes/ml/ — put the reading order here
    svm.md             → /notes/ml/svm/
    bias-variance.md
  dl/
  systems/
```

### Adding a note to a subject that exists

Create the file, then add its name to the subject's reading order. Front
matter:

```yaml
---
title: "Support vector machines"
blurb: "The maximum-margin classifier, and why the dual is the useful form."
kind: algorithm # concept | algorithm | architecture | derivation | case-study | reference
math: true
confidence: shaky # shaky | ok | solid — honesty about your own grasp
---
```

A note carries **no ordering field at all**. The sidebar order lives in one
place: the `order:` list in the subject's `_index.md`, which names notes by
filename with the `.md` dropped.

```yaml
# content/notes/dl/_index.md
---
title: "Deep Learning"
weight: 20 # position of the SUBJECT on /notes/ — not of any note
order:
  - activation-functions
  - initialisation
---
```

So adding `svm.md` means two edits: the file, and one line in `order:`. To
reorder the sidebar, move a line. That list is the reading order, and it sits
in the same file as the prose reading order, so the two can't drift apart.

Two things it does for you:

- A note you forget to list still appears, sorted to the **top** of the
  sidebar, alphabetically. Impossible to miss, rather than silently absent.
- A name in `order:` with no matching file prints a build warning —
  `notes: "/notes/dl/" lists "foo" in order: but no such note exists` — which
  is what catches a typo or a note you renamed.

Renaming a note's file therefore means updating its line in `order:`. The
warning will tell you if you forget.

### Sub-groups in the sidebar

Once a subject has a lot of notes, the flat list can be split under headings.
Replace the bare names with `group:` / `notes:` entries:

```yaml
# content/notes/dl/_index.md
order:
  - group: Foundations
    notes:
      - activation-functions
      - initialisation
      - optimisers
  - group: Architectures
    notes:
      - resnet
      - transformer
```

Both shapes work, and they're per subject — `dl/` is grouped, `ml/` and
`systems/` are flat lists and need no change. A flat list is simply treated as
one group with no heading.

Notes are untouched by this: no front matter, no folders, no URL changes. A
note can be moved between groups by moving its line, and the group a note
belongs to is not recorded anywhere except that list.

Three details:

- The prev/next pager walks straight through the groups in order, ignoring the
  headings, so grouping never breaks the sequence.
- A group whose notes don't exist yet draws nothing — no empty heading — so you
  can write the structure before the notes.
- An unlisted note still goes to the top, above the first heading.

`kind` doesn't change the layout, it just prints a small tag next to the
title. Its real job is telling you which internal shape to expect: an
`algorithm` note has a derivation, a `concept` note doesn't, a `case-study`
follows the six steps. Keeping those shapes consistent is what makes the notes
fast to revise.

`blurb` behaves differently here than elsewhere on the site. In `posts/` and
`talks/` it's the line shown under the title in a list; a note is never listed
with its blurb, because the sidebar is the only list and has no room for one.
So a note's blurb appears on the note's own page and nowhere else. Still worth
writing — it's the one-line summary you read before deciding to open the note.

`confidence` is for your benefit when deciding what to re-read. Nothing in the
templates uses it yet.

### Adding a new subject

Create the folder and an `_index.md` inside it. **The `_index.md` is required**
— without it Hugo doesn't treat the folder as a section and it won't appear.

```yaml
---
title: "Deep Learning"
blurb: "Shown under the subject name on /notes/."
weight: 20 # position on the /notes/ page
order: # the reading order of this subject's notes
  - activation-functions
  - initialisation
---
```

`weight` and `order` do different jobs and are easy to confuse. `weight`
orders the **subjects** on `/notes/` — there are only a handful, so a number
is fine. `order` is the list of **notes within this subject**, which is the one
you'll edit often.

Write the reading order in prose below the front matter. The sidebar is for
jumping between notes; this page is where you say what order to read them in
and why, grouped however makes sense. That's the part worth writing by hand.

### Writing the note

Two conventions worth keeping, both of which exist to make revision fast:

- **Collapse the long derivations.** Put them in a `<details>` block so the
  page reads as a scannable summary, and expands when you want the full thing.
  Leave a blank line after `<summary>` and before `</details>`, or the markdown
  inside won't be processed:

  ```html
  <details>
  <summary>Show the derivation</summary>

  Markdown and $math$ work normally here.

  </details>
  ```

  Every plain `<details>` is drawn as a shaded card, slightly narrower than
  the text, by the `DROPDOWNS` block in `assets/css/main.css`. There is
  nothing to add for it. A `<details>` with a `class` is left out on purpose,
  since those have looks of their own (the post's `analysis` dropdowns, the
  figure tables), so don't give one a class unless you want it drawn
  differently.

- **End with "Questions I should be able to answer."** Three to five
  questions, each with its answer in a `<details>`. This is the highest-value
  part of a note for revision and costs nothing to write.

## Images

Put the file in `static/images/`, reference it with a path from the site root:

```markdown
![A caption](/images/diagram.png)
```

Images in a post are centred and capped to the text column by the CSS. For a
caption, use an HTML `<figure>` — raw HTML is enabled in markdown.

## Maths

Set `math: true` in the page's front matter, then write `$inline$` and
`$$display$$`. MathJax loads only on pages that ask for it, so pages without
maths stay fast.

### The one trap, and it's a nasty one

**Inside a `$$…$$` block, never start a line with `-`, `+` or `*`.**

Those are markdown's bullet-list characters. Markdown gets to the text before
MathJax does, so a line like

```
$$
a = b
- c
$$
```

is read as "a paragraph, then a bulleted list", which splits the equation in
half. Worse, once that happens the rest of the block is treated as ordinary
markdown too, so `\mathbb{E}_D[x]` has its underscores eaten as _italics_ and
the formula comes out mangled in a second, less obvious way.

The fix is to put the operator at the **end of the previous line** instead:

```
$$
a = b -
c
$$
```

LaTeX ignores the line break, so the maths is identical. This applies to every
page on the site, not just the notes section. To check a file before pushing:

```bash
grep -nE '^[-+*][[:space:]]' content/notes/ml/svm.md
```

Prose bullets will show up too — you're looking for lines that are obviously
part of an equation.

### Numbered equations

A plain `$$…$$` block is never numbered. To number one, write it as LaTeX's
`equation` environment, still inside the `$$`:

```
$$
\begin{equation}
\nabla_\theta J(\theta) = \mathbb{E}_\tau[\dots]
\label{eq:pg}
\end{equation}
$$
```

and refer to it in the text with `$\eqref{eq:pg}$`, which prints a clickable
"(1)". This is LaTeX's rule, set by `tags: "ams"` in `layouts/baseof.html`.

- Numbers count from (1) on each page, in the order the equations appear. A
  `\label` only works on its own page.
- `align` numbers every line. Put `\notag` on a line to skip it, or use
  `align*` to number none.
- `\tag{A}` on any equation, numbered or not, prints "(A)" instead.

## The tokeniser figure

A box the reader can type into, which splits the text the way GPT-2 does and
colours each token. Used in the tokenisation post. To put one in a page:

```markdown
{{< tokeniser >}}                   <!-- the default sentence -->
{{< tokeniser "your text here" >}}  <!-- your own starting text -->
```

Nothing else is needed — no front matter flag, and no `math: true` equivalent.
`layouts/baseof.html` loads `/js/gpt2-bpe.js` only on pages that use the
shortcode, the same way MathJax loads only where there is maths. Two figures on
one page share a single copy of the script and the data.

If you add another figure that needs a script, load it the same way: an
`{{ if .HasShortcode "name" }}` line in `baseof.html`, not a `<script>` inside
the shortcode. A shortcode can't safely remember whether an earlier copy of it
already added the script: `hugo server` keeps that memory across rebuilds, so
after a template edit the script silently disappears from the page.

**The 456 KB file in `static/data/` is deliberate.** `gpt2-merges.txt` is
GPT-2's list of 50,000 learnt merge rules. It cannot be computed or shrunk —
without it there is no tokeniser — and it is the only way to get the real
splits rather than an approximation. It gzips to about 206 KB and is fetched
once, on that one page. It is not build output and must not be deleted.

The splits are checked against OpenAI's own `tiktoken`, so if you change
`gpt2-bpe.js`, verify the result rather than trusting that it looks plausible:
a tokeniser that is subtly wrong looks completely fine.

To change the figure's appearance, see the `TOKENISER FIGURE` block at the
bottom of `assets/css/main.css`. The five token colours are tints matched to
one lightness; if you add a sixth, match its lightness too.

## The BPE demo

A box that trains byte-pair encoding on one fixed sentence, one merge per press
of "Next merge", with the list of merges learnt growing underneath. Used in the
tokenisation post, just before the tokeniser figure. To put one in a page:

```markdown
{{< bpedemo >}}
```

The sentence is fixed on purpose: readers can't type into it. To change it,
edit `$text` at the top of `layouts/shortcodes/bpedemo.html`. The script,
`static/js/bpe-demo.js`, works out the merges from whatever sentence is there,
so nothing else needs updating. Pick a sentence with repeated words, or there
is little to merge: training stops as soon as no pair appears twice.

It shares the tokeniser's panel, font and colours. Its own styles (the
buttons, the underline on the newest merge, the list) are the `BPE DEMO` block
right after `TOKENISER FIGURE` in `assets/css/main.css`.

**Don't add the class `tok-figure` to the demo's box.** The tokeniser's script
treats every `.tok-figure` on the page as a tokeniser box. With the demo
included, it looks for a merge list the demo doesn't have and stops, which
leaves the GPT-2 box on the same page locked and blank.

## The BPE experiment figures

The charts and explorers from the tokeniser-training experiments. Each has an
ID (1A, 3X, …), the same IDs as on the preview page. To put one in a page:

```markdown
{{< bpefig "3A" >}}
```

Moving a figure to another post, or to an appendix, is moving that one line. A
wrong ID stops the build with a message naming it.

**These figures are made elsewhere.** They are drawn by the plotting code in the
CS336 repo (`scripts/bpe_plots/`, see its `HANDOFF.md`) and copied here by

```bash
.venv/bin/python scripts/plot_bpe_experiments.py ~/bpe_results/bpe_experiments --hugo ~/Desktop/stuff/redboxup.github.io
```

run from that repo. The copy owns these files and overwrites them each time, so
change a figure there, not here:

- `assets/bpe-figures/<ID>.html`: the figures themselves
- `assets/css/bpe-figs.css`: their styles
- `static/js/bpe-figs.js`, `static/js/bpe-explore.js`: hover, and the explorers
- `static/data/bpe/`: the explorers' data

Like the tokeniser, `baseof.html` loads the stylesheet and both scripts once
per page, and only on pages that use a figure.

**The styles are in their own file, not in `main.css`.** That is an exception
to the one-stylesheet rule, for two reasons. The file is generated and is
replaced on every export, so pasting it into `main.css` would mean hand-merging
it after every rerun. And it is ~300 lines that every other page would
otherwise download. It is scoped to the figures and takes the colours and fonts
from `main.css`'s `:root`, so changing a dial there still changes the figures.

## Drafts

`draft: true` keeps a page off the live site. `hugo server` shows drafts by
default, so you can work on something for weeks without publishing it. Remove
the line to publish.

## What not to do

- Don't edit anything in `public/` — it's generated output, wiped on each build.
- Don't add a `layouts/` file for one post. If a post needs something unusual,
  put the HTML inline in the markdown file.
