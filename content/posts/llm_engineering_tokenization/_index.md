---
title: "LLM101: Tokenisation"
date: 2026-12-25
blurb: "One tokenisation to rule them all"
draft: false
# The pages of this post, in reading order, as they appear in the
# sidebar. Each name is a file in this folder without the .md.
# Same format as a notes subject: see docs/adding-content.md.
order:
  - group: Background
    notes:
      - text-representation
      - byte-pair-encoding
  - group: Scaling BPE
    notes:
      - minimal-bpe
      - frequency-bpe
      - parallel-bpe
      - incremental-bpe
      - optimal-bpe
  - group: Appendix
    notes:
      - experiment-figures
---
## Introduction

I am not going to lie, guys, I don't like tokenisation.

I've always been happy abstracting away the process of tokenisation, and to be very honest, this first topic might just be the make-or-break point for this entire series.
If I can power through my lack of enthusiasm for this topic, there's a pretty good chance I'll see this project through to the very end.

From my general lethargy towards tokenisation, you might think that I don't find the process itself particularly interesting (which you would be right to conclude).
But don't mistake my lack of interest in understanding tokenisation, to imply that process itself is unimportant.

On the contrary, tokenisation is a fundamental part of language modelling, and the way we approach it can have a significant impact on how well our models work.

There has been quite a bit of research into alternative approaches that try to do away with tokenisation altogether. 
But so far (unfortunately), tokenisation remains one of the most important steps in training language models and is still used by all frontier models.
So, like it or not, we're stuck with it for the time being.

Anway, enough talking about how much I dislike it.
Let's first quickly talk about what tokenisation is and why we need to do it!!
