---
title: "A first post, to show the shape of one"
date: 2026-11-27
blurb: "Delete this once you've written a real one."
math: true
---

This file is `content/posts/hello.md`. It exists so you can see what the parts
of a post do. Delete it whenever you like — nothing depends on it.

Everything above the second `---` is **front matter**: settings for this one
page. `title` and `date` are the only ones you always need. `blurb` is the grey
line that appears under the title in lists. `math: true` loads MathJax, so this
renders: $e^{i\pi} + 1 = 0$, and so does a display equation,

$$ \nabla \cdot \mathbf{E} = \frac{\rho}{\varepsilon_0} $$

## Headings make the structure

Write in plain markdown. A `##` is a section, `*italics*` is _italics_, and a
link looks like [this](https://gohugo.io/).

Code blocks are highlighted:

```python
def attention(q, k, v):
    scores = q @ k.T / q.shape[-1] ** 0.5
    return scores.softmax(-1) @ v
```

> A quote, for when someone said it better.

To add a picture, drop the file in `static/images/` and write
`![caption](/images/your-file.png)`. Videos and interactive figures work the
same way — that's what the raw-HTML setting in `hugo.toml` is for.
