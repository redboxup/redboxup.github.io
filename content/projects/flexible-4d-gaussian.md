---
title: "Flexible feed-forward 4D Gaussian reconstruction"
date: 2026-10-31
blurb: "One trained model, with the capacity–cost trade-off chosen at inference instead of at training time."
# draft: true
# code: https://github.com/...
---

Feed-forward 4D reconstruction predicts a dynamic scene as a set of Gaussians
in one pass. The usual problem is that the size of the model fixes the
trade-off between quality and cost: if you want a cheaper model you train a
smaller one, and if you want a better one you train again. For something that
has to run on a car or a phone as well as on a server, that means maintaining
several models of the same thing.

This project trains one model whose capacity can be chosen at inference. The
representation is Matryoshka-style and nested: the latent features are
organised coarse-to-fine, so the first slice of them is a complete, usable
scene on its own and each further slice refines it. Truncating the
representation at run time gives you a smaller model without retraining and
without any scene-specific optimisation.

Getting the hierarchy to actually form is the hard part — nothing in ordinary
training pushes the early features to be self-sufficient. I used symmetric
gradient learning so that every nesting level is trained as if it were the
final one, which is what stops the coarse levels from degenerating into
fragments that only make sense alongside the fine ones.

Evaluated on Waymo Open, KITTI and RealEstate10K, covering driving scenes and
indoor video. Reconstruction quality stays competitive with the fixed-size
baselines while inference cost drops.
