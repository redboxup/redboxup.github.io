---
title: "Vision Transformer"
blurb: "An image as a sequence of patches, and the data threshold that decision implies."
kind: architecture
math: true
confidence: ok
---

## In one line

Cut the image into fixed patches, project each to a vector, and feed the
resulting sequence to a standard [transformer](../transformer/) encoder with no
other changes. Removing convolution's built-in assumptions makes the model more
general and much hungrier for data.

## Notation

Continuing from the [transformer](../transformer/) note: $d$ is the model
width, and the sequence has length $n$. New here:

| Symbol     | Meaning                                      |
| ---------- | -------------------------------------------- |
| $H, W, C$  | image height, width, channels                |
| $P$        | patch size, so each patch is $P \times P$     |
| $N$        | number of patches, $HW/P^2$                   |

## Turning an image into a sequence

A transformer consumes $n$ vectors of width $d$. An image is a grid of pixels.
Treating each pixel as a token would make $n = HW$ — 50,176 for a $224\times224$
image — and attention is $O(n^2)$, so that is hopeless.

So patch it. Split into non-overlapping $P \times P$ blocks, flatten each to
length $P^2C$, and project with a single learned matrix $E$:

$$
z_i = \mathrm{flatten}(x_i)\,E, \qquad E \in \mathbb{R}^{P^2 C \times d}
$$

At $P = 16$ on a $224\times224$ image, $N = 196$ — a sequence length a
transformer handles comfortably. This is the entire adaptation: "ViT is a
transformer with a different tokeniser" is close to literally true.

**It's a convolution.** Projecting non-overlapping $P\times P$ patches with a
shared matrix is exactly a $P\times P$ convolution with stride $P$, and that is
how it's implemented — `nn.Conv2d(C, d, kernel_size=P, stride=P)`. So ViT is
not quite convolution-free; it has exactly one convolutional layer, used as a
tokeniser, and none thereafter.

Then the standard trimmings: prepend a learned `[CLS]` token whose final
representation is fed to the classifier head, and add learned position
embeddings.

$$
Z_0 = \big[\, z_{\text{cls}} \,;\, z_1 \,;\, \cdots \,;\, z_N \,\big] + E_{\text{pos}}
$$

Position embeddings here are **1D and learned** — the model is told "this is
slot 37", not "this is row 2, column 5". It recovers 2D structure from the data
itself; trained embeddings end up with nearby patches having similar vectors,
as you'd hope.

From here it is the transformer encoder verbatim: pre-norm blocks, multi-head
attention, $4\times$ FFN, residuals.

## What was given up

A convolution hard-codes three assumptions, and they are *good* assumptions
about images:

**Locality.** A $3\times3$ kernel can only look at neighbours, so early layers
are forced to build local features.

**Translation equivariance.** Shared weights mean a feature detected at one
position is detected identically anywhere else. Learned once, available
everywhere.

**Hierarchy.** Stacked small kernels with pooling grow the receptive field
gradually, so the network composes edges into textures into parts into objects.

ViT has none of these past the patch projection. Every head in layer 1 can
attend anywhere in the image, and nothing ties a feature at one patch to the
same feature elsewhere. Those assumptions now have to be *learned from
examples* — and anything learned from examples needs examples.

This is the trade in one sentence: an inductive bias is a constraint that costs
you generality and saves you data.

## The data threshold

The ViT paper's central result is a crossover, not a win:

| Pretraining data        | ViT vs. comparable ResNet |
| ----------------------- | ------------------------- |
| ImageNet-1k (1.3M)      | clearly worse             |
| ImageNet-21k (14M)      | roughly equal             |
| JFT-300M (300M)         | clearly better            |

Below the threshold the CNN's assumptions are doing useful work for free. Above
it, the same assumptions are a ceiling — the data contains better patterns than
locality and equivariance, and only the unconstrained model can use them.

Two consequences:

Training a ViT from scratch on a small dataset is a mistake. Use a pretrained
one, or use a CNN.

The threshold can be lowered by supplying the missing bias another way. **DeiT**
showed heavy augmentation plus distillation from a CNN teacher gets ViT to
competitive ImageNet-1k results with no extra data — you can inject the prior
through the training procedure instead of the architecture. Hybrids like
**Swin** reintroduce locality and hierarchy explicitly (windowed attention,
patch merging between stages) and win at smaller scale.

## Changing resolution

Position embeddings are learned per slot, so a model trained at $224$ with 196
of them has nothing to say about the 576 patches of a $384$ image. The standard
fix is to treat the embeddings as a $14\times14$ grid and **bilinearly
interpolate** it to $24\times24$. It works well, and fine-tuning at higher
resolution than pretraining is a common way to gain accuracy cheaply.

## Questions I should be able to answer

<details>
<summary>Why patches rather than pixels?</summary>

Attention costs $O(n^2)$ in sequence length. Pixel tokens give $n = 50{,}176$
for a $224\times224$ image, so the attention matrix alone would have $2.5$
billion entries per head per layer. $16\times16$ patches cut $n$ to 196, a
factor of 256 in length and ~65,000 in attention cost.

</details>

<details>
<summary>Is a ViT really convolution-free?</summary>

No. The patch projection is a $P\times P$ convolution with stride $P$ and is
usually implemented as one. The honest claim is that it has no convolution
*after* tokenisation, so no locality or equivariance bias is imposed on the
layers that do the actual reasoning.

</details>

<details>
<summary>Why does ViT need more data than a CNN?</summary>

Because it has to learn what a CNN is given. Locality, translation
equivariance and hierarchy are built into a convolution's structure at zero
data cost; in ViT they're hypotheses the model must infer from examples. Fewer
assumptions means a larger effective hypothesis space, which needs more data to
pin down.

</details>

<details>
<summary>What does the position embedding being 1D imply?</summary>

The model isn't told the grid geometry — only an ordering of slots. Any 2D
structure it uses, it inferred from the data, which is why the learned
embeddings end up correlated for spatially adjacent patches. It's also why
changing input resolution needs interpolation: the slot indices no longer mean
what they were trained to mean.

</details>

## Related

- [Transformer](../transformer/) — the encoder this reuses without
  modification.
- [ResNet](../resnet/) — the CNN baseline the comparison is against.
- [CLIP](../clip/) — uses a ViT as its image encoder.
