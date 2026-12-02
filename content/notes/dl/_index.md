---
title: "Deep Learning"
blurb: "Architectures, optimisation, and the things that only show up at scale."
weight: 20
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
      - vision-transformer
      - clip
---

Read these in order; each one depends on the one before it. The sidebar is
grouped the same way.

**Foundations.** Not a topic in themselves — these three are what has to be
right before any deep network trains at all, and they are all the same argument
about scale seen from three angles.

[Activation functions](activation-functions/) first, because the nonlinearity
is what makes depth mean anything at all, and because each activation's
derivative is what gradients get multiplied by on the way back.

[Weight initialisation](initialisation/) second. It takes the same per-layer
factor and asks what it does when raised to the power of the depth, which is
where Xavier and He come from — one per activation shape. The same
variance-propagation argument comes back later for normalisation layers and
residual scaling.

[Optimisers](optimisers/) third. The first two are about making the gradient
exist and be well-scaled; this one is about what to do with it once you have
it. One update rule, with a numerator and a denominator that get improved
separately — which is all momentum, RMSprop, Adam and AdamW are.

**Architectures.** Those three are about making any deep network trainable.
These four are specific designs, and they also happen to run in historical
order, each one reusing the last.

[ResNet](resnet/) introduces the identity shortcut, which is what every
architecture after it is built on. [Transformer](transformer/) keeps that
skeleton and replaces the convolution with attention.
[Vision Transformer](vision-transformer/) feeds image patches to that same
encoder unchanged, which is mostly a lesson about inductive bias and how much
data it saves you. [CLIP](clip/) then trains two of these encoders against each
other on web data, and is the odd one out here: its contribution is an
objective, not an architecture.
