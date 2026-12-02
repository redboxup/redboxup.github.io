---
title: "CLIP"
blurb: "A contrastive objective that puts images and text in one space, and the zero-shot classifier that falls out of it."
kind: architecture
math: true
confidence: ok
---

## In one line

Train an image encoder and a text encoder together so that matched
image–caption pairs land near each other in a shared embedding space and
mismatched ones don't. The space is the product: you can then classify into any
set of categories by writing them as sentences, with no training data for those
categories.

## Notation

| Symbol           | Meaning                                              |
| ---------------- | ---------------------------------------------------- |
| $B$              | batch size                                           |
| $(x_i, t_i)$     | the $i$-th image and its caption                     |
| $f, g$           | image encoder, text encoder                          |
| $u_i, w_i$       | the embeddings of $x_i$ and $t_i$, both in $\mathbb{R}^{d}$ |
| $\tau$           | temperature                                          |

## What it actually is

Worth stating plainly: CLIP's contribution is the **training objective and the
data scale**, not the architecture. The image encoder is a
[ViT](../vision-transformer/) or a [ResNet](../resnet/), the text encoder is a
[transformer](../transformer/), and both are used off the shelf. What's new is
what they're trained to do, and that it was done on 400M image–text pairs
scraped from the web rather than on labelled classes.

The older way to use captions was predictive: generate the caption from the
image. That wastes capacity on getting the exact wording right. Contrastive
training only asks *which caption goes with which image*, which is a far
cheaper target and was ~4× more compute-efficient at the same accuracy.

## The objective

Encode both sides, project to a shared dimension, and $L_2$-normalise so every
embedding lies on the unit sphere:

$$
u_i = \frac{f(x_i)}{\lVert f(x_i) \rVert}, \qquad
w_j = \frac{g(t_j)}{\lVert g(t_j) \rVert}
$$

Normalising means the dot product $u_i \cdot w_j$ *is* the cosine similarity,
in $[-1, 1]$, so similarity has nothing to do with vector magnitude.

For a batch of $B$ pairs, form the $B \times B$ matrix of scaled similarities:

$$
S_{ij} = \frac{u_i \cdot w_j}{\tau}
$$

The $B$ diagonal entries are the true pairs; all $B^2 - B$ off-diagonal entries
are negatives. Now treat each row as a $B$-way classification problem — "which
caption belongs to this image?" — and each column as the same question the
other way round:

$$
\mathcal{L}_{\text{img}} = -\frac{1}{B}\sum_{i=1}^{B}
\log \frac{\exp(S_{ii})}{\sum_{j=1}^{B}\exp(S_{ij})}
$$

$$
\mathcal{L}_{\text{txt}} = -\frac{1}{B}\sum_{j=1}^{B}
\log \frac{\exp(S_{jj})}{\sum_{i=1}^{B}\exp(S_{ij})}
$$

$$
\mathcal{L} = \tfrac{1}{2}\big(\mathcal{L}_{\text{img}} + \mathcal{L}_{\text{txt}}\big)
$$

That is cross-entropy over the rows and over the columns of one matrix, with
the labels being the diagonal. Implementationally it is two
`cross_entropy(logits, arange(B))` calls, which is the whole loss.

Both directions are needed because they're different constraints: rows make
each image pick its caption, columns make each caption pick its image. Using
one alone permits degenerate solutions where several images share one caption's
neighbourhood.

**Temperature.** $\tau$ sets how sharply the softmax discriminates. Small
$\tau$ makes the loss focus hard on the closest negatives; large $\tau$ treats
all negatives alike. CLIP learns it rather than tuning it, parameterised as
$\log(1/\tau)$ so it stays positive, and clipped to stop it collapsing toward
zero.

**Batch size is a hyperparameter of the loss, not just of throughput.** Each
positive is scored against $B-1$ negatives, so $B$ controls how hard the task
is. CLIP used $B = 32{,}768$ across many devices, with the similarity matrix
gathered across them. This is the main reason CLIP is expensive to reproduce.

## Zero-shot classification

The trained text encoder can embed *any* string, which means it can produce a
classifier for categories the model was never trained on. For classes
$c_1, \dots, c_K$:

1. Write each class as a sentence — `"a photo of a {class}"`.
2. Embed all $K$ of them to get $w_1, \dots, w_K$.
3. Embed the image to get $u$.
4. Predict $\arg\max_k \; u \cdot w_k$.

Step 2 is doing something worth noticing: the text embeddings are acting as the
rows of a linear classifier's weight matrix, synthesised from language instead
of fitted to labels. Zero-shot CLIP matched a fully supervised ResNet-50 on
ImageNet without seeing a single ImageNet training image.

**Prompts matter more than seems reasonable.** The bare class name does
noticeably worse than `"a photo of a {}"`, because captions in the training
data are sentences, not nouns. The template also disambiguates — `"a photo of a
crane"` versus `"a photo of a crane, a type of bird"`. Averaging the embeddings
of many templates (prompt ensembling) added ~3.5% on ImageNet. The original
paper has 80 hand-written templates, and that is an awkward amount of manual
engineering for a "zero-shot" method.

## What it doesn't do

**It can't generate.** CLIP scores image–text agreement; it produces neither
images nor captions. Its role in generative systems is as the encoder or the
critic, not the generator.

**Composition is weak.** The embedding behaves partly like a bag of concepts,
so "a red cube on a blue sphere" and "a blue cube on a red sphere" are hard for
it to separate. Attribute binding and spatial relations are the standard
failure modes.

**Counting, OCR-like precision and fine-grained distinctions are poor**, and
zero-shot performance is bad on anything genuinely unlike web images —
specialist medical imagery, satellite data, abstract tasks.

**It inherits the web's biases wholesale.** The training set is uncurated
internet pairs, with no label-cleaning step to catch anything, and audits found
demographic and representational harms. Worth knowing before deploying it to
decide anything about people.

## Questions I should be able to answer

<details>
<summary>Why normalise the embeddings before the dot product?</summary>

So the score is cosine similarity, bounded in $[-1,1]$ and independent of
magnitude. Without it the model can reduce the loss by inflating vector norms
rather than by improving alignment, and the softmax's scale drifts during
training — which is also why temperature is a separate, explicit parameter.

</details>

<details>
<summary>Why both an image→text and a text→image loss?</summary>

They're different constraints. The row-wise loss makes each image choose its
caption from the batch; the column-wise one makes each caption choose its
image. Only one direction leaves slack — several images can crowd near one
caption without penalty — so the symmetric form is what makes the matching
one-to-one.

</details>

<details>
<summary>Why does batch size affect CLIP's quality rather than just its speed?</summary>

The negatives come from within the batch, so $B$ sets the number of distractors
per positive and therefore the difficulty of the discrimination. A small batch
is an easy task with a weak learning signal. This is a property of contrastive
losses generally, not of CLIP specifically.

</details>

<details>
<summary>How is a "zero-shot" classifier not just a classifier?</summary>

Its weights are produced by the text encoder from class *names*, rather than
fitted to labelled examples of those classes. The classification step is an
ordinary linear one; what's zero-shot is that the weight matrix is written in
English at inference time. The caveat is that the prompt wording is a real
design choice, and tuning it is a mild form of supervision.

</details>

## Related

- [Vision Transformer](../vision-transformer/) — the usual image encoder, and
  the other place a large-data threshold decides the result.
- [Transformer](../transformer/) — the text encoder.
