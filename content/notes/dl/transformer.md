---
title: "Transformer"
blurb: "Attention as the only mixing operation, and what each part of the block is for."
kind: architecture
math: true
confidence: ok
---

## In one line

Every position looks at every other position in one step, through a weighted
average whose weights are computed from the content itself. That makes the path
between any two positions length 1 instead of length $n$, and makes the whole
sequence computable in parallel.

## Notation

| Symbol | Meaning                                              |
| ------ | ---------------------------------------------------- |
| $n$    | sequence length (number of tokens)                   |
| $d$    | model width, the embedding dimension                 |
| $X$    | the input, a matrix in $\mathbb{R}^{n \times d}$      |
| $h$    | number of attention heads                            |
| $d_k$  | width per head, usually $d/h$                        |

Rows are positions, columns are features, throughout.

## What it replaced

An RNN processes a sequence one step at a time, so position $i$ and position
$j$ communicate through $|i-j|$ sequential operations. Two costs follow: the
signal degrades over that distance, and the computation can't be parallelised
across the sequence, because step $i+1$ needs step $i$.

Attention makes the distance between any two positions 1, and all positions
are computed simultaneously. The price is that the cost becomes quadratic in
$n$ rather than linear.

## Self-attention

Project the input three ways:

$$
Q = XW_Q, \qquad K = XW_K, \qquad V = XW_V
$$

with $W_Q, W_K, W_V \in \mathbb{R}^{d \times d_k}$. Then

$$
\mathrm{Attention}(Q,K,V) = \mathrm{softmax}\!\left(\frac{QK^{\top}}{\sqrt{d_k}}\right)V
$$

Read it right to left. $QK^\top$ is an $n \times n$ matrix of dot products:
entry $(i,j)$ is how much position $i$'s query matches position $j$'s key.
Softmax over each row turns that into weights summing to 1. Multiplying by $V$
takes, for each position, that weighted average of all positions' values.

So an attention layer is a **weighted average with data-dependent weights**.
The weights aren't parameters; they're computed from the input at runtime,
which is what distinguishes attention from a fixed mixing matrix.

The three projections split one job three ways: what a position is looking for
($Q$), what it offers as a match ($K$), and what it actually contributes when
matched ($V$). Keeping $K$ and $V$ separate lets a position be found by one
criterion and contribute something unrelated.

### Why $\sqrt{d_k}$

The same variance argument as in [weight initialisation](../initialisation/).
If the entries of $q$ and $k$ are independent with zero mean and unit variance,
their dot product is a sum of $d_k$ such products, so

$$
\operatorname{Var}(q \cdot k) = d_k
$$

With $d_k = 64$ the logits have standard deviation 8 — large enough that
softmax saturates, putting almost all weight on one position and returning
gradients near zero. Dividing by $\sqrt{d_k}$ restores unit variance and keeps
softmax in its responsive range. It is a normalisation, not a tuned constant.

### Masking

The $n \times n$ matrix lets every position see every other, including later
ones. For autoregressive generation that leaks the answer, so before the
softmax you add a mask with $-\infty$ above the diagonal, making those weights
exactly zero. This is the only structural difference between an encoder block
and a decoder block.

## Multi-head attention

One attention operation produces one weighted average, so it can express one
notion of relevance per position. Run $h$ of them in parallel on different
projections instead:

$$
\mathrm{MHA}(X) = \big[\,\mathrm{head}_1 \;\|\; \cdots \;\|\; \mathrm{head}_h\,\big]\,W_O
$$

$$
\mathrm{head}_i = \mathrm{Attention}(XW_Q^{(i)},\, XW_K^{(i)},\, XW_V^{(i)})
$$

with $d_k = d/h$, so the concatenation is back to width $d$ and the total cost
is unchanged — $h$ heads of width $d/h$ cost what one head of width $d$ would.
$W_O$ then mixes the heads' outputs.

Different heads learn different relations: in practice some attend to the
previous token, some to syntactic dependents, some to a specific earlier
mention. One head cannot do several of those at once because the softmax forces
it to commit its weight.

## The rest of the block

Attention mixes *across* positions and is linear in $V$. Both gaps are filled
by the other half of the block:

$$
\mathrm{FFN}(x) = W_2\,\varphi(W_1 x + b_1) + b_2
$$

applied to each position independently, with $W_1 \in \mathbb{R}^{d \times 4d}$
and $W_2 \in \mathbb{R}^{4d \times d}$, and $\varphi$ = GELU. The $4\times$
expansion is conventional. This is where the nonlinear per-position
computation happens, and where **about two-thirds of the parameters live**.

The full block, in the pre-norm arrangement used by essentially everything
current:

$$
X \leftarrow X + \mathrm{MHA}(\mathrm{LN}(X))
$$

$$
X \leftarrow X + \mathrm{FFN}(\mathrm{LN}(X))
$$

Two [residual](../resnet/) connections and two LayerNorms. The residual
skeleton is ResNet's, for the same reason, and pre-norm (normalising the branch
input rather than the sum) is what makes deep stacks trainable without a
learning-rate warmup — post-norm, as in the original paper, needs one.

## Positions

Attention is **permutation-equivariant**: shuffle the rows of $X$ and the
output rows shuffle identically. Nothing in $QK^\top$ refers to position, so
without help a transformer treats a sentence as a bag of tokens.

So position is injected into the representation. The original paper added fixed
sinusoidal vectors to the embeddings; learned absolute embeddings are the
simplest alternative; current models mostly use **RoPE**, which rotates $Q$ and
$K$ by an angle proportional to position, so that the dot product depends only
on the *relative* offset $i - j$ — which generalises better to lengths not seen
in training.

## Cost

| Component          | Cost                | Dominates when |
| ------------------ | ------------------- | -------------- |
| Attention scores   | $O(n^2 d)$          | $n > d$        |
| FFN                | $O(n d^2)$          | $d > n$        |

The crossover is at $n \approx d$. For a model with $d = 4096$ and a
512-token sequence, the FFN is the expensive part and the quadratic attention
cost is almost irrelevant; at 100k tokens it's the only thing that matters.
This is why long-context work targets attention specifically, and why the
$O(n^2)$ complaint is often misplaced at ordinary sequence lengths. Note also
that FlashAttention removes the $O(n^2)$ *memory* cost without changing the
arithmetic.

## Questions I should be able to answer

<details>
<summary>Why divide by $\sqrt{d_k}$ rather than $d_k$ or nothing?</summary>

The dot product of two $d_k$-dimensional unit-variance vectors has variance
$d_k$, hence standard deviation $\sqrt{d_k}$. Dividing by the standard
deviation is what returns the logits to unit scale. Dividing by $d_k$ would
over-shrink them and flatten the softmax toward a uniform average.

</details>

<details>
<summary>What breaks if you remove the positional information?</summary>

The model becomes permutation-invariant with respect to the input order, so
"dog bites man" and "man bites dog" produce the same set of outputs. Nothing in
attention's arithmetic distinguishes position; the embeddings have to carry it.

</details>

<details>
<summary>Why use $h$ heads of width $d/h$ instead of one head of width $d$?</summary>

Cost is identical, but a single softmax has to allocate one distribution of
attention per position, so it can only express one relation at a time. Splitting
the width buys $h$ independent relations for free. The tradeoff is that each
head has a lower-dimensional subspace to work in, which is why very large $h$
at fixed $d$ eventually hurts.

</details>

<details>
<summary>Where are most of a transformer's parameters?</summary>

The FFN. Per block, attention has $4d^2$ parameters (the $Q$, $K$, $V$ and
output projections) while the FFN has $8d^2$ with the standard $4\times$
expansion. Attention gets the attention, but two-thirds of the weights are in
the per-position MLP.

</details>

## Related

- [ResNet](../resnet/) — where the residual-plus-normalisation skeleton comes
  from.
- [Vision Transformer](../vision-transformer/) — this block applied to image
  patches, unchanged.
- [Activation functions](../activation-functions/) — why the FFN uses GELU.
