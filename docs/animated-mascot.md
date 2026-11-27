# An animated mascot

Research notes. **Nothing here is built.** Investigated 2026-11-27 and
deferred — see the entry in `decisions.md`.

The idea: a painted animal in the corner of the home page that blinks, turns
its head toward the cursor, and ruffles when you point at it. The model is the
kea parrot on <https://alexwang.ai/>, which is the site this one's design is
loosely modelled on.

Read this before starting that work, or before picking an image to use for it.
Most of the cost is in choosing the wrong picture, and that is decided before
any code is written.

---

## 1. What the kea actually does

Four behaviours:

1. Its head turns to follow the cursor, in real 3D.
2. It blinks — the lid is made of the feathers just above the eye, sliding down.
3. Its feathers lift and ruffle, casting shadows on each other.
4. Everything runs on spring physics, so motion settles instead of snapping.

It is drawn at **300px wide**, absolutely positioned, bleeding off the top and
right of the header, with `pointer-events: none` so it never steals clicks.
120px on phones. The whole thing is skipped when
`prefers-reduced-motion: reduce` is set, falling back to a flat painting.

## 2. How it is built

Not CSS, not SVG. **Two WebGL canvases running hand-written GLSL fragment
shaders.**

| File | GLSL | JS harness |
| ---- | ---- | ---------- |
| `kea3d.js` (head) | ~213 lines | ~13.6 KB minified |
| `kea-body.js` (feathers) | ~122 lines | ~18.5 KB minified |

Call it ~700 lines of source for the head and another ~600 for the body.

### The head

The painted head's outline is **inflated into a 3D solid**. A texture
(`head-solid.webp`) stores, per pixel, the signed distance to the outline as a
16-bit value split across the red and blue channels, and the *local thickness*
— the radius of the largest disc inside the outline covering that point — in
green. Each point is given a round cross-section of that radius, squashed in
depth, so the skull becomes a dome and the beak a narrow wedge.

The painting is then projected onto that solid from the viewer's position. At
rest it renders pixel-for-pixel identical to the original painting. When the
head turns, the real brush strokes turn with it. Every screen pixel is
raymarched against the distance field.

Supporting assets, each solving one visible problem:

- `plate.webp` — the painting with the head erased, so nothing hangs behind a
  turned head.
- `neck.webp` — a separately painted neck that takes a *graded share* of the
  rotation (full at the seam, zero 90px below it) so it bends and twists
  instead of tearing. Solved by bisection in the shader.
- `head-fill.webp` — the painting with the paper gaps between brush strokes
  filled, used where a turning surface stretches its own outline and bare white
  paper would otherwise show through.

Key constants are hard-coded painting-pixel coordinates — the neck pivot, the
seam position, the neck texture rectangle. **The rig only works for that exact
painting.**

### The body

147 individually simulated feathers. `body-cells.png` is a label map assigning
every pixel to a feather; `body.json` holds each one's root, axis, length and
width. Feathers lift, shift and cast shadows on each other, and as one lifts,
the edge where it was cut from its neighbours frays into barbs.

## 3. Size is the first constraint

Measured, not estimated. At the sizes these things actually render:

| | kea at 300px | our panda at ~292px |
| --- | --- | --- |
| Whole animal | ~79 px | ~108 px |
| Head | ~47 px | ~43 px |
| One eye | ~6 px, pale ring around it | ~3 px, **dark pupil inside a black patch** |

Two conclusions:

- **Head turning works at this size.** Both heads are mid-40s pixels. This is
  the behaviour that does most of the work on the reference site.
- **Blinking needs a high-contrast eye, not just a big one.** The kea's eye
  reads because it is pale-ringed. A panda's eye is dark-on-dark and nearly
  invisible at rest, so closing a lid over it changes almost nothing.

To measure a candidate image, decode it and find the bounding box of its
opaque, non-paper pixels, then scale by `(display width / image width)`. If the
subject occupies a small part of a large frame, crop the empty area away first
— that is free magnification.

## 4. What transfers to another animal, and what does not

**The feather system does not generalise.** It works because feathers are
discrete, separable, overlapping objects — a bird's plumage genuinely *is* 147
pieces. Fur is a continuous ink wash with nothing to segment. Any furry animal
needs a completely different approach to "ruffling" (a second painted state
cross-faded on hover, or a noise-displacement shimmer), and it will not look
like the kea.

**Head turning generalises** — provided the head is unoccluded and the pose
allows it. Our panda failed both tests: it holds a bamboo shoot to its mouth,
so the paw and stalk cross in front of the muzzle (an extra foreground layer),
and because it is *biting* the stalk, turning its head more than a few degrees
breaks the story.

## 5. Choosing an image — the checklist

This is the part that matters. Judge a candidate on these before anything else:

- [ ] **The subject fills the frame.** Empty margin is wasted resolution.
- [ ] **Transparent or plain background**, so it sits on the paper colour.
- [ ] **Head large relative to the body.** Birds and cats win; bears lose.
- [ ] **Eyes large and high-contrast** — pale ring, or light fur around a dark
      eye. Dark-on-dark cannot blink.
- [ ] **Nothing crosses in front of the head.** No paws, props, branches or
      foliage over the face.
- [ ] **The pose is not locked to a prop.** Nothing held to the mouth, nothing
      being eaten, nothing gripped near the face.
- [ ] **For ruffling: discrete overlapping parts** — feathers, scales, petals,
      leaves. Not fur, not smooth skin.
- [ ] **A clear neck**, so there is somewhere for the head to be cut from.

A perched bird in profile with a clear neck and a visible eye is close to
ideal. That is not a coincidence.

## 6. Routes, cheapest first

**A. 2D head turn.** Cut the head onto its own layer in GIMP, clone-stamp the
body back in behind it, then rotate it with CSS/JS — ±8°, eased with a spring.
No WebGL, no library, no build step. ~60 lines of vanilla JS. *At a 45px head
this is probably indistinguishable from the 3D version; there are not enough
pixels to carry parallax.* **Start here.**

**B. Add a blink** — only if the eye passes the contrast test. Paint a lid
layer, fade it on a random 4–8s timer. ~15 lines.

**C. Hover shimmer.** Either a second, slightly warped painting (GIMP's IWarp
or Smudge) cross-faded on hover, or an SVG `feTurbulence` + `feDisplacementMap`
filter. The filter needs no extra asset but is a per-pixel effect recomputed
every frame — only run it during hover, never idle.

**D. The full 3D rig.** See §7.

Whatever is built: guard it with `prefers-reduced-motion`, and use
`pointer-events: none` so it cannot intercept clicks.

## 7. If the full 3D route is taken

Four skills, very unequal in difficulty *for this author*:

1. **Cutting layers in GIMP** — already known. A day or two.
2. **The offline pipeline** — generating the distance field and thickness map,
   packing 16-bit values into two 8-bit channels. This is
   `scipy.ndimage.distance_transform_edt` and some numpy. Given a background in
   computational sciences and medical image analysis, this is the *easy* part.
   A day. **Note this pipeline is not published anywhere — it has to be
   written from scratch.**
3. **WebGL plumbing** — contexts, shader compilation, textures, uniforms,
   device pixel ratio. Tedious, shallow, well documented. A weekend.
4. **The raymarching shader** — the wall. 213 lines of dense GLSL, and there is
   no debugger: you debug by outputting colours. The ideas (signed distance
   fields, rotation matrices, ray marching) are linear algebra; the dialect is
   the unfamiliar bit. GLSL is a per-pixel kernel, so a CUDA or vectorised-numpy
   mental model transfers.

**Realistic estimate: 4–8 weeks of evenings for the head alone.**

There is a middle option: a height-map parallax offset, or a vertex-displaced
dome mesh with the head texture on it. Both are ordinary texture mapping,
maybe 40 lines of GLSL instead of 213, and at these sizes are very unlikely to
look worse.

**Cost to the repo:** 700+ lines of GLSL would be, by a wide margin, the
largest thing here — several times the size of the actual website, which
`CLAUDE.md` says is about eight source files. That is a defensible trade if the
mascot is the point and the site is the frame around it. It is the wrong trade
if the site should stay easy to change. Decide it deliberately and record it in
`decisions.md`.

## 8. Do not copy the kea

The footer of <https://alexwang.ai/> reads `© 2026 Alex Wang`. There is no
licence file, no public repository, no Creative Commons notice. That means
default copyright: all rights reserved, for both the painting and the ~700
lines of shader code, which are separately protected.

**Attribution is not permission.** Crediting someone is what stops copying
being *plagiarism*; a licence is what stops it being *infringement*. They are
different problems, and attribution only solves the first.

Copying it would also be pointless: the rig is hard-coded to that painting's
pixel coordinates, so it can only ever display his bird.

**The better move is to ask.** The realistic outcomes are: permission to reuse
the *code* with a different painting; or — far more valuable — a look at the
asset pipeline, which is the genuinely hard part that is not published. The
cost of asking is one email.

## 9. The corner-bleed layout

Built and then rolled back (commit `e796f2a`, branch deleted 2026-11-27;
recoverable from `git reflog` for about 90 days). The technique is worth
keeping because it suits *any* corner illustration.

To make a picture look clipped by the top edge of the window rather than merely
cropped, put it in a box that does the clipping:

```css
.mascot {
  position: relative;
  flex: none;
  width: 370px;
  max-width: 50%;
  height: 9rem;          /* the visible band */
  margin-top: -3.5rem;   /* MUST equal body's padding-top */
  margin-bottom: -2rem;  /* see below */
  overflow: hidden;
}
.mascot img {
  position: absolute;
  bottom: 0;             /* pinned low, so surplus spills off the top */
  left: 0;
  width: 100%;
  height: auto;
}
```

Three things are happening:

1. `margin-top` cancels the `padding-top` on `body`, putting the top of the box
   on the top edge of the page. **These two numbers are a matched pair** — if
   one changes the other must too, including inside the phone media query where
   the body padding is smaller.
2. The image is taller than the box and pinned to its bottom, so the surplus
   spills off the top and is cut away.
3. The negative `margin-bottom` makes the box *counted* as shorter than it is
   *drawn*. A flex row is as tall as its tallest item, so without it the box
   stretches the header and pushes the page content down.

Also needed: `flex-wrap: nowrap` on the header, or at a narrow window the
picture wraps onto its own line and is no longer at the top of the page; and
`min-width: 0` on the text block beside it so it yields instead of overflowing.

## 10. Image weight

Git keeps every version of every file forever, so a large image committed once
stays in history even after it is replaced. Resize before the first commit:

```bash
sips -Z 800 static/images/<file>.png    # macOS, in place, keeps transparency
```

The panda went from 4.3 MB to 578 KB this way with no visible difference at the
size it was drawn. Check transparency survived — `sips` can flatten alpha,
which would put a white box around the subject on this site's warm paper.
