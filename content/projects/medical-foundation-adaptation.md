---
title: "Parameter-efficient adaptation for medical foundation models"
date: 2026-06-30
blurb: "Adapting CLIP to multi-label medical classification through prompts, and benchmarking five ways of doing it."
# draft: true
# code: https://github.com/...
---

CLIP-style vision-language models are trained on general web images, and
medical imaging is far enough from that distribution to need adaptation.
Full fine-tuning is the obvious route and usually the wrong one: the datasets
are small, the labels are multi-label rather than single-class, and the
compute is better spent elsewhere. The alternative is to leave the backbone
frozen and adapt through the text side — the prompts.

I built a modular PyTorch framework for this, so that the choice of prompting
strategy is a configuration setting rather than a rewrite. Five strategies are
implemented and benchmarked against each other inside one pipeline: the same
preprocessing, the same training loop, the same evaluation, across three
public datasets. That shared pipeline is most of the value, because it is the
only way the comparison between strategies means anything.

Experiment management is Hydra for configuration and Ray Tune for
hyperparameter search, which gives parallel multi-GPU runs and a record of
exactly which configuration produced which numbers. Reproducing a result
months later is a matter of pointing at the config.
