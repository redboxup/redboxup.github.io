# Decisions

Why this site is built the way it is. The point of this file is so that nobody —
agent or human — has to re-open settled questions, or "improves" the site by
undoing a deliberate choice.

Newest last. Add an entry when a real alternative was rejected.

---

## 2026-11-27 — Hugo, replacing al-folio

**Decided:** Hugo, with hand-written layouts and no theme.

**Why:** The site was al-folio v1.x — about 15 Ruby gems, a plugin ecosystem,
Docker config, 20 CI workflows and a style-contract gate, serving three
paragraphs of content. Unmaintainable by someone new to web development, and
most of it was unused. Hugo is a single binary with no dependency chain, and the
reference site this one is modelled on (alexwang.ai) is also Hugo, so the target
look is achievable.

**Rejected:**

- **Stripped-down Jekyll** — would keep native GitHub Pages builds, but also the
  Ruby/bundler toolchain that caused the original problem.
- **Plain hand-written HTML** — nothing to learn, but every post means copying a
  page by hand and there's no automatic index. Wrong for a site with notes.
- **Quarto** — Python-native with presentations built in, genuinely tempting
  given the author's Python background, but a large opaque toolchain with strong
  design opinions that resist a custom minimal look.
- **Astro** — good, but Node plus a component model is more machinery than
  wanted.

**Cost accepted:** GitHub Pages doesn't build Hugo natively, so deployment needs
a workflow file. Written once; see `deploying.md`.

---

## 2026-11-27 — No CSS framework, no theme

**Decided:** One hand-written file, `assets/css/main.css`, with the colour and
type values as custom properties in `:root`.

**Why:** The whole point is that the author can read and change every line. A
framework means learning its abstractions instead of learning CSS, and a theme
means the design is someone else's to change.

**Consequence:** Don't add Tailwind, Bootstrap, or a Hugo theme. If a change
needs styling, it goes in `main.css`. If it seems to need a framework, it
doesn't.

---

## 2026-11-27 — One font, not two

**Decided:** Newsreader for everything, at weights 400 and 600 plus italic.

**Why:** The reference site pairs Cormorant Garamond with Newsreader. One family
is simpler, loads faster, and is arguably cleaner. The accent colour is a deep
teal rather than that site's deep red, so this isn't a clone.

**Reversible:** Add the second family to the font link in `layouts/baseof.html`
and set `--font-heading` in `main.css`. Not a structural decision.

---

## 2026-11-27 — Keep the old site on a branch

**Decided:** The al-folio site is preserved intact on the `al-folio-archive`
branch, on GitHub as well as locally. `main` was cleared and rebuilt.

**Why:** 170 files were deleted in one commit. That's correct and intentional,
not an accident — anything needed is recoverable with
`git show al-folio-archive:path/to/file`.

**Note:** Don't try to merge that branch back. It's a snapshot, not a line of
development.

---

## 2026-11-27 — reveal.js for slides, not React

**Decided:** Presentations will be PDFs for now, and reveal.js loaded from a CDN
when HTML decks are wanted. Not a React-based deck framework.

**Why:** React slides were considered seriously. The *integration* is trivial —
a built deck is static files, dropped in `static/slides/<name>/`, and Hugo copies
it verbatim; the only wrinkle is setting the bundler's `base` path so assets
resolve from a subfolder. The real cost is the toolchain: Node, npm, a bundler,
JSX, and a few hundred transitive dependencies, permanently, as a second build
system in a repo whose entire point is being readable. JS toolchains also rot
faster than documents should.

reveal.js needs no build step at all: one HTML file, slides written as markdown
inside it, library from a CDN. It covers both motives for wanting React —
composing slides from pieces, and running live figures in a talk — because a
reveal.js slide is just HTML, so a `<canvas>` figure drops straight in.

**Rejected:**

- **Spectacle** (React, v10.2.4, actively maintained) — the genuine React
  option. Kept in reserve: if one future deck really needs existing React
  components, it can be added *for that deck only*, in its own folder. Adopting
  it later costs exactly the same as adopting it now, so there's no reason to pay
  early.
- **Slidev** (v53.2.0, very actively maintained) — arguably the best markdown
  deck tool going, but Vue rather than React and still a full Node toolchain.
- **mdx-deck** — unmaintained since January 2023. Most "React slides" tutorials
  still point at it. Avoid.

**Escape hatch:** any deck can `<iframe>` an interactive figure hosted elsewhere
on this site, which decouples the figure from the deck's framework entirely.

---

## 2026-11-27 — Animated explanations: Python first, canvas later

**Decided:** Explanatory animations will be made in Python (Manim or matplotlib
animation) and embedded as video. Hand-written `<canvas>` JavaScript for figures
that genuinely need the reader to interact.

**Why:** The author is fluent in Python and new to JavaScript, so Python gets
publishable results immediately with no dependency on an agent. The reference
site's interactive figures turn out to be bespoke vanilla JS on a `<canvas>` —
`/js/rl-walks.js` is 299 lines with no library at all — so there is no framework
to adopt here, and no shortcut either. Each figure is written for one
explanation.

**Consequence:** Don't add a charting or animation library. Interactive figures
are self-contained: one `<canvas>` and one script per figure, touching nothing
else, so a broken figure can't break the site.

---

## 2026-11-27 — An animated mascot: deferred, not rejected

**Decided:** The home page keeps the profile photo. No mascot for now.

**Why:** The reference site (alexwang.ai) has a painted kea that blinks, turns
its head toward the cursor and ruffles its feathers. It is genuinely good and
worth imitating eventually, but the investigation turned up three things that
make *now* the wrong time:

- It is ~700 lines of hand-written GLSL and WebGL for the head alone, plus an
  offline asset pipeline that isn't published anywhere. Realistically 4–8 weeks
  of evenings. There are easier wins on this site first.
- The panda image to hand is wrong for it on the merits, not the effort: its
  eyes are dark pupils inside black patches (~3px on screen, nothing to blink),
  a paw and bamboo stalk cross in front of its muzzle, and because it is
  *biting* the stalk its head cannot turn far without the pose breaking. Fur
  also can't be segmented the way feathers can, so the ruffling technique
  doesn't carry over at all.
- A panda alone in the corner, with no connection to anything else on the page,
  looked arbitrary.

**Rejected:**

- **Shipping the static panda anyway** — built on a branch, looked fine
  technically, but a decorative animal with no reason to be there is worse than
  a photo of the author. Commit `e796f2a`, branch deleted.
- **Copying the kea's assets and attributing them** — the site is
  `© 2026 Alex Wang` with no licence. Attribution prevents plagiarism; it does
  not grant permission. The rig is also hard-coded to that painting's pixel
  coordinates, so it could only ever display his bird, not another animal.

**When it's picked up again:** read `animated-mascot.md` first. It has the
teardown of how the kea works, the measurements, the checklist for choosing an
image that will actually work, and the cheap 2D route that gets most of the
effect for a fraction of the cost. The expensive mistake is choosing the
picture badly, and that happens before any code is written.

---

## 2026-11-29 — Notes: subject-organised revision notes, with a margin sidebar

**Decided:** `content/notes/<subject>/<note>.md`, two levels deep and no
deeper, with a contents list that hangs in the left margin on wide screens.

**The old `notes/` section is gone.** It was one `_index.md` describing "short
things I worked out or got stuck on" and never had a single entry. Two kinds of
note with two meanings of the same word was the worse outcome, so the empty one
was deleted and the name reused. If short one-off pieces are ever wanted, they
belong in `posts/` — a post has no minimum length.

**Consequence, and the trap to remember:** `notes` had to be **removed** from
the `$sections` slice in `layouts/home.html`. That slice is the list of
sections feeding the home-page timeline, and leaving `notes` in it would list
every revision note by date on the front page, burying the posts and talks.
There's a comment on the line saying so. This is the one piece of wiring that
is not obvious from the folder layout.

**Why not nest under `projects/`:** that folder means "things built" and is
still empty and waiting for real projects. Taking it over would just move the
naming problem.

**Why metadata, not folders, for the taxonomy:** SVM, PCA and bias–variance are
different kinds of thing, and the categories genuinely overlap — PCA is
dimensionality reduction *and* an eigendecomposition *and* the linear ancestor
of an autoencoder. Any folder tree forces one parent and makes the others
unexpressible. So the folder carries only the subject, and `kind:` in front
matter says what sort of note it is.

**Why metadata, not folders, for the taxonomy:** SVM, PCA and bias–variance are
different kinds of thing, and the categories genuinely overlap — PCA is
dimensionality reduction *and* an eigendecomposition *and* the linear ancestor
of an autoencoder. Any folder tree forces one parent and makes the others
unexpressible. So the folder carries only the subject, and `kind:` in front
matter says what sort of note it is.

**Rejected:**

- **A separate GitHub Pages site per subject** (the original proposal). Each
  site costs ~600 lines of templates, CSS and deploy workflow, so four subjects
  is ~2,450 lines of infrastructure — four times the current site, in four
  frameworks — to make writing *easier*. It is also the al-folio failure mode
  the site was rebuilt to escape. Decisive argument: the most valuable links in
  the material cross subjects (PCA↔SVD↔autoencoders, backprop↔chain rule),
  and separate sites turn those into absolute URLs that rot silently, with no
  shared tag index and no site-wide search.
- **Different frameworks per subject, for flexibility.** The per-topic needs
  are real but belong at page level, not site level: `math: true` already loads
  MathJax per page, and the same pattern covers diagrams. Four frameworks means
  four sets of conventions and four rot timelines.
- **Quartz** (Obsidian-style digital garden — free backlinks, graph view,
  search). Genuinely delivers what a hand-built graph would cost weeks to do.
  Rejected for now on the same grounds as Astro and Slidev: a Node toolchain.
  Kept in reserve — if backlinks are genuinely missed after 30–40 notes, it is
  worth revisiting, as **one** site with its own decision entry.
- **A graph/backlink view built here.** Needs a JS library, a generated JSON
  index and a build step. The `## Related` links at the bottom of each note get
  most of the value for nothing.
- **Dates on notes.** Deliberately omitted from `notes/single.html`. A
  note on SVMs is reference material; "Mar 2026" beside it is noise.
- **Grouped headings in the sidebar.** Hugo can group by a front-matter field,
  but a note missing that field would silently vanish from the sidebar — a bad
  trap. The sidebar is a flat list ordered by `weight:`; the grouped reading
  order is written by hand in each subject's `_index.md`. Storage and reading
  order stay separate on purpose.

  *(Superseded 2026-12-02: the sidebar is still a flat list, but it is ordered
  by an `order:` list rather than per-note `weight:`. See that entry.)*

**Cost accepted:**

- Two template files plus one partial, and ~150 lines of CSS. No JavaScript:
  the sidebar is a `<details>` element, so the narrow-screen collapse is native
  HTML. One edge case — collapse it on a phone, then widen the window past
  64rem, and the list stays hidden until reload. Not worth JS to fix.
- Taxonomies are still off (`disableKinds` in `hugo.toml` includes `taxonomy`),
  so the `topics:` cross-cutting index discussed alongside this is **not**
  built. Removing that line and adding a tag template is the obvious next step
  if the subject folders start feeling too rigid.

---

## 2026-11-30 — PDF for research talks, reveal.js only for code talks

**Decided:** Image-heavy research talks get a PDF. reveal.js stays, but for
talks that are mostly code and prose. The MARVEL reveal deck was removed and the
talk page now points at the thesis defense PDF.

**Why:** This is a narrowing of the 2026-11-27 reveal.js decision, not a reversal
of it. Writing the MARVEL deck showed where reveal.js stops paying: the talk is
built around seven figures, and in reveal.js each one needs its own layout
fiddling — sizing, placement, how it sits with the text — on every slide, with
no page to lay out against. A deck already exported from a defense presentation
is finished work, renders identically everywhere, and is one file. Weighed
against that, re-authoring it as HTML bought nothing.

The costs this avoids are also real: the deck's figures were 4.3 MB of
uncompressed PNGs, about half the working tree, and the deck carried its own
duplicate copy of the site palette that had to be kept in step with
`assets/css/main.css` by hand.

**Rejected:**

- **Recompressing the PNGs and keeping the deck live** — would have cut the 4.3 MB
  to well under 1 MB, but keeps two slide formats alive for one talk and leaves
  the layout problem that prompted this.
- **Deleting the slide prose along with the deck** — the writing is 28 KB and was
  worth keeping. It is in `archive/marvel-talk-slides/`, which the build ignores.

**Notes:**

- `static/slides/demo-deck/` stays as the reveal.js template, and the reveal
  instructions in `docs/adding-content.md` stand unchanged. Reach for it for a
  code talk.
- Deleting the PNGs frees 4.3 MB in the working tree and in future checkouts,
  but they remain in git history, so the repo itself does not shrink. Not worth
  rewriting history over 4 MB.

---

## 2026-12-02 — Notes sidebar ordered by a list, not by per-note weights

**Decided:** The reading order of the notes in a subject is an `order:` list in
that subject's `_index.md`, naming notes by filename. Notes carry no ordering
field. This replaces the per-note `weight:` in the 2026-11-29 entry. Subjects
on `/notes/` still use `weight:`, because there are five of them at most.

**Why:** The notes are meant to build on each other, so the sequence is content,
not metadata. With `weight:` the sequence existed only as six numbers in six
files — to see the reading order you had to grep for it, and to change it you
edited every file whose position moved. The prose reading order in `_index.md`
and the numbers in the notes were two representations of the same thing, free to
drift apart. One list in the same file as the prose can't drift, and reordering
is moving a line.

**Cost accepted:** ~35 lines in `layouts/partials/notes-aside.html` instead of
one `.ByWeight` call, and adding a note is now two edits rather than one. Both
failure modes are handled rather than silent: an unlisted note sorts to the top
of the sidebar alphabetically, and an `order:` entry with no matching file logs
a build warning naming the subject and the slug.

**Rejected:**

- **Keeping `weight:` with gaps of 10, or bands of 100 per theme.** Costs
  nothing and works, and was the status quo. Rejected because it leaves the
  sequence scattered across files, which is the actual complaint — the
  renumbering was never the expensive part.
- **`after: <slug>` on each note**, a predecessor chain. The most literal
  "no numbers" answer, but renaming a file breaks the chain silently, a typo
  splits the list into two valid-looking halves, and it needs more template
  code than the list does.
- **Sorting by date.** Notes deliberately don't show dates, and the order
  wanted is pedagogical, not chronological.

**Consequence:** Renaming a note's file means updating its line in `order:`.
The build warning catches it if you forget, so `hugo` output is worth a glance
after a rename.

---

## 2026-12-02 — Sub-groups in the notes sidebar

**Decided:** A subject's `order:` list can nest one level, as `group:` / `notes:`
entries, and the sidebar draws a small heading per group. `dl/` uses it
(Foundations, Architectures); `ml/` and `systems/` stay flat lists.

**Why this is cheap now and wasn't before:** the 2026-11-29 entry rejected
grouped headings because grouping by a per-note front-matter field meant a note
omitting that field would silently vanish from the sidebar. That objection died
with the move to an `order:` list — the group is named in the subject's list, so
there is no field for a note to omit, and the existing "unlisted notes sort to
the top" rule already covers the only failure mode. The structure is in one
file, next to the prose that describes it.

**Deliberately not folders.** `content/notes/dl/architectures/resnet.md` would
change every URL, break the cross-links between notes, and need the depth tests
in `notes/list.html` rewritten, for no gain the list doesn't already give. The
two-level cap in the 2026-11-29 entry stands, and so does its reasoning: a note
is often several categories at once, and a folder forces one parent.

**Cost accepted:** a new partial, `layouts/partials/notes-order.html`, ~90 lines
with its comments. It resolves `order:` into groups of pages and is called by
both the sidebar and the prev/next pager, which previously each computed order
for themselves. ~15 lines of CSS for the heading.

**Bug this fixed on the way:** the pager in `notes/single.html` was still
sorting by `.ByWeight` after the 2026-12-02 ordering change removed every note's
`weight:`, so all weights were tied and prev/next ran in Hugo's default order
rather than the reading order. The two templates now share one source of truth
precisely so they cannot disagree again.

**Consequence:** group names are presentation only. Nothing else reads them, and
the prose reading order in `_index.md` repeats them by hand — if you rename a
group, rename it in both places.

---

## 2026-12-25 — Multi-page posts, built from the notes parts

**Decided:** A post can be a folder. `content/posts/<post>/_index.md` is its
landing page, and every other file in the folder is one page of it, with the
notes sidebar and previous / next links. The tokenisation post was the first,
split into nine pages.

**Why:** That post reached ~700 lines and ~60 figures and was still growing.
The notes section already had every part this needed — the sidebar, the
`order:` list with groups, the pager — so a multi-page post reuses them rather
than adding new ones. No new CSS: the notes styles apply unchanged.

**How a page knows it is part of one:** `list.html` and `single.html` compare
`.CurrentSection` (the folder a page is in) with `.FirstSection` (posts,
projects or talks). They differ only one folder down. So a folder of pages
needs no flag in its front matter.

**The trap, same shape as the notes one:** the home page used to list
`site.RegularPages`. That would list every page of a multi-page post as its own
entry and leave out the landing page, which is a section page, not a regular
one. It now merges each section's `.Pages`, the same list `/posts/` shows, so a
multi-page post appears once. There's a comment on the line in `home.html`.

**Rejected:**

- **`cascade: type: notes` in the post's `_index.md`**, which renders it with
  the notes templates and needs no template changes at all. Rejected because it
  makes a post a note in everything but its address: no date, and any later
  change to notes (a `confidence` badge, say) would land on posts too. It is
  also the kind of trick nobody can understand without being told.
- **A series of separate posts**, one per part. No shared sidebar, nine entries
  on the home page, and no single place that holds the reading order.
- **One long page with a contents list at the top.** Keeps one address, but the
  page stays 700 lines long and loads every figure script and MathJax at once.

**Cost accepted:** about 120 lines of templates, half of them comments, across
`list.html`, `single.html`, `home.html` and a new `partials/notes-pager.html`.
The pager moved out of `notes/single.html` into that partial so notes and posts
share one copy; the notes pages build the same as before. The partials keep
their `notes-` names, and `order:` groups keep the `notes:` key, though posts
now use them too: renaming them would touch every notes subject and change
nothing a reader sees.

**Known gap:** Hugo's built-in RSS feed lists regular pages only. So the feed
shows each page of a multi-page post, undated, and not its landing page. The
notes were already in the feed the same way. See `not-built-yet.md`.
