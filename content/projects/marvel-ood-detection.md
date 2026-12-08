---
title: "MARVEL: out-of-distribution detection on long-tailed data"
date: 2025-12-31
blurb: "Knowing when a classifier is looking at something it was never trained on, when the training set is also badly imbalanced."
# draft: true
code: https://github.com/redboxup/marvel
---

A classifier asked about a class it has never seen will still answer, usually
with confidence. Out-of-distribution detection is the problem of catching
that. It gets harder when the training set is long-tailed, because the rare
classes already look uncertain to the model, so the signal that separates
"rare" from "never seen" is weak in exactly the place you need it.

MARVEL is a margin-aware multi-expert approach to both problems at once:
several experts, each trained to handle a different part of the class
distribution, with margins that account for how imbalanced that part is. The
experts disagree in informative ways on inputs from outside the training
distribution, and that disagreement is what the detector uses.

Benchmarked against the current methods across several datasets, it reduces
FPR95 — the false-positive rate at 95% true-positive rate, the standard
measure here — by 8.45%, 13.02% and 36.90% depending on the setup.

A single headline number hides most of what matters for a method like this, so
the evaluation pipeline also covers statistical significance testing, so an
improvement can be distinguished from noise; confidence calibration, since a
detector that is right on average but badly calibrated is hard to set a
threshold on; risk-coverage analysis, which shows what accuracy you buy by
abstaining on some fraction of inputs; and feature-space visualisation, to see
whether the experts separate the tail classes the way the design assumes.
