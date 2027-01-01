---
title: "LLM101: Tokenisation"
date: 2026-12-25
blurb: "One token to rule them all"
draft: false
# The pages of this post, in reading order, as they appear in the
# sidebar. Each name is a file in this folder without the .md.
# Same format as a notes subject: see docs/adding-content.md.
order:
  - group: Background
    notes:
      - introduction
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
      - heap-implementation
      - experiment-figures
      - experiment-figures-fixed
---
[this is draft will update a bit]
Tokenisation is one of the fundamental building blocks of modern language models, yet the algorithms behind it are often treated as a black box.
In this project, I take a closer look at Byte Pair Encoding (BPE), exploring both its underlying algorithm and the engineering challenges involved in scaling it to large text corpora. 
I implement several variants of BPE training, starting with a straightforward baseline and progressively introducing optimisations such as incremental pair counting, heap-based data structures, and parallel preprocessing.
Beyond implementing the algorithm, I investigate how these design choices affect training time, memory consumption, and overall scalability.
The goal is not just to build a working tokeniser, but to understand what it takes to train one efficiently, from the underlying data structures to the systems-level optimisations that make large-scale tokenisation practical.