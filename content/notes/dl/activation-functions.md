---
title: "Activation functions"
blurb: "Why a nonlinearity is required at all, and what each one trades away."
kind: concept
math: true
confidence: ok
---

## In one line

Without a nonlinearity between layers, a deep network collapses into a single
linear map, so depth buys nothing. The choice of nonlinearity then determines
how gradients behave through depth, which is why the activation and the
initialisation have to be chosen together.

## Why a nonlinearity is required

Take two layers with no activation:

$$
z^{(2)} = W^{(2)}\big(W^{(1)}x + b^{(1)}\big) + b^{(2)}
= \underbrace{W^{(2)}W^{(1)}}_{W'}\,x + \underbrace{W^{(2)}b^{(1)} + b^{(2)}}_{b'}
$$

The composition is $W'x + b'$, a single affine map. The same argument applies
to $L$ layers: the product of $L$ matrices is one matrix. A 100-layer linear
network has exactly the representational power of a 1-layer one, and the only
thing the extra depth changes is the optimisation landscape.

So the nonlinearity is not a tuning choice. It is the thing that makes depth
mean anything.

## What a usable activation needs

| Property                   | Why                                                      |
| -------------------------- | -------------------------------------------------------- |
| Nonlinear                  | otherwise depth collapses, as above                      |
| Cheap to evaluate          | called once per unit per example, forward and backward    |
| Cheap derivative           | backprop needs $f'$ at every unit                        |
| Non-saturating             | a flat region means $f' \approx 0$ and no gradient flows  |
| Roughly zero-centred       | keeps the mean from shifting layer to layer               |
| Monotone                   | not required, but avoids extra minima in the unit's response |

No function satisfies all of these, and the three in common use each give up a
different one.

## Sigmoid

$$
\sigma(z) = \frac{1}{1 + e^{-z}},
\qquad
\sigma'(z) = \sigma(z)\big(1 - \sigma(z)\big)
$$

Range $(0,1)$. The derivative form is convenient — it is expressed in the value
you already computed — but its maximum is $\sigma'(0) = 0.25$, and that is the
problem.

Backprop multiplies one $f'$ per layer, so the gradient reaching layer $l$ from
a depth-$L$ network carries a factor of at most

$$
0.25^{\,L-l}
$$

Ten layers of sigmoid attenuate the gradient by $0.25^{10} \approx 10^{-6}$
*in the best case*, at $z = 0$ where the derivative is largest. Away from zero
it is far worse: at $|z| = 6$ the derivative is about $0.0025$. This is the
original vanishing-gradient problem, and it is a property of the activation
rather than of the data.

Sigmoid also outputs only positive values, so every unit in the next layer
receives an input with mean around $0.5$. That mean shift accumulates with
depth, and no choice of weight variance removes it.

<details>
<summary>Show why the derivative is $\sigma(1-\sigma)$</summary>

Write $\sigma = (1 + e^{-z})^{-1}$. By the chain rule,

$$
\sigma'(z) = -(1 + e^{-z})^{-2} \cdot (-e^{-z})
= \frac{e^{-z}}{(1 + e^{-z})^2}
$$

Split that as $\frac{1}{1+e^{-z}} \cdot \frac{e^{-z}}{1+e^{-z}}$. The first
factor is $\sigma$, and the second is $1 - \sigma$ since
$\frac{e^{-z}}{1+e^{-z}} = 1 - \frac{1}{1+e^{-z}}$.

</details>

**Still correct in one place:** the output layer of a binary classifier, or
per-class in multi-label problems, where you want a number in $(0,1)$ to read
as a probability. The vanishing-gradient argument doesn't apply there because
nothing is stacked behind it, and cross-entropy's derivative cancels the
$\sigma'$ factor exactly.

## tanh

$$
\tanh(z) = \frac{e^{z} - e^{-z}}{e^{z} + e^{-z}},
\qquad
\tanh'(z) = 1 - \tanh^2(z)
$$

Range $(-1,1)$, and it is a rescaled sigmoid:

$$
\tanh(z) = 2\sigma(2z) - 1
$$

So it is the same shape, shifted and stretched to be centred at zero. That
fixes the mean-shift problem and raises the maximum derivative from $0.25$ to
$\tanh'(0) = 1$. Both are real improvements, and tanh strictly dominates
sigmoid for hidden layers.

What it does not fix is saturation. For $|z| \gtrsim 2$ the derivative is
already small, and it decays to zero in both directions. tanh only behaves well
while the pre-activations stay near zero, where $\tanh(z) \approx z$ — which is
exactly the condition [Xavier initialisation](../initialisation/) is designed
to produce.

Still the default inside LSTM and GRU cells, where the bounded range is load-
bearing: it keeps the cell state from drifting without bound over long
sequences.

## ReLU

$$
\text{ReLU}(z) = \max(0, z),
\qquad
\text{ReLU}'(z) = \begin{cases} 1 & z > 0 \\ 0 & z < 0 \end{cases}
$$

The derivative is 1 on the whole positive half-line. Not *approximately* 1 near
the origin — exactly 1, everywhere positive. So the per-layer factor that
attenuated gradients through sigmoid and tanh is simply absent for any unit
that is active, and depth stops costing gradient magnitude. That single
property is the reason networks went from ~10 layers to ~100.

Secondary benefits: it is a comparison and a select, so it is cheaper than an
exponential; and it is exactly zero for half its input range, which makes the
representation sparse.

What it gives up:

**Dead units.** If a unit's pre-activation is negative for every example in the
training set, its gradient is zero for every example, so it never updates and
stays dead permanently. Usually caused by too large a learning rate or a large
negative bias. Unlike saturation this is not recoverable.

**Not zero-centred.** Output is non-negative, so the mean shift tanh fixed is
back. In practice normalisation layers absorb this.

**Undefined derivative at $z = 0$.** Mathematically a real gap, practically
irrelevant: frameworks pick $0$ (or $1$) as the subgradient, and hitting
exactly zero in floating point is a measure-zero event.

**It changes the variance of the signal.** Discarding the negative half halves
the activation variance, which is why ReLU needs
[He initialisation](../initialisation/) rather than Xavier — the factor of 2
there is precisely this effect.

## The variants

Each one patches a specific ReLU failure, at some cost.

$$
\text{LeakyReLU}(z) = \max(az, z), \quad a \approx 0.01
$$

Gives the negative half a small slope, so a unit always has some gradient and
cannot die. $a$ is a hyperparameter; **PReLU** learns it per channel instead.

$$
\text{ELU}(z) = \begin{cases} z & z > 0 \\ \alpha(e^{z} - 1) & z \le 0 \end{cases}
$$

Smooth, and saturates to $-\alpha$ rather than 0, so the mean output is nearer
zero. Costs an exponential.

$$
\text{GELU}(z) = z\,\Phi(z),
\qquad
\text{SiLU}(z) = z\,\sigma(z)
$$

Both are smooth, non-monotone (they dip slightly below zero around
$z \approx -1$) and gate the input by a function of its own magnitude. GELU
uses the Gaussian CDF; SiLU, also called Swish, uses the sigmoid and is
cheaper. These are the defaults in transformers — GELU in BERT and GPT-2,
SiLU/SwiGLU variants in most recent models. The gains over ReLU are consistent
but modest; the main argument for them is smoothness, which interacts well with
the large-batch, low-noise training regime.

## Summary

| Function  | Range            | $\max f'$ | Main failure           | Pair with |
| --------- | ---------------- | --------- | ---------------------- | --------- |
| sigmoid   | $(0,1)$          | $0.25$    | vanishing, mean shift  | output only |
| tanh      | $(-1,1)$         | $1$       | saturates              | Xavier    |
| ReLU      | $[0,\infty)$     | $1$       | dead units             | He        |
| LeakyReLU | $(-\infty,\infty)$ | $1$     | extra hyperparameter   | He, slope-corrected |
| ELU       | $(-\alpha,\infty)$ | $1$     | cost of $e^z$          | He        |
| GELU/SiLU | $\approx(-0.28,\infty)$ | $\approx 1.1$ | cost, non-monotone | He        |

Default: ReLU for convolutional and plain feedforward networks, GELU or SiLU in
transformers, tanh inside recurrent cells. Sigmoid in hidden layers is a
mistake; sigmoid on a binary output is correct.

## Output layers are a separate question

The activation on the final layer is chosen by the loss, not by gradient flow:

| Task                      | Output activation | Loss                     |
| ------------------------- | ----------------- | ------------------------ |
| Binary classification     | sigmoid           | binary cross-entropy     |
| Multi-class, one label    | softmax           | categorical cross-entropy |
| Multi-label               | sigmoid per class | binary cross-entropy      |
| Regression, unbounded     | none              | MSE                      |

In practice frameworks fuse the activation into the loss —
`BCEWithLogitsLoss`, `CrossEntropyLoss` — and expect raw logits, because the
fused form is numerically stabler. Applying softmax yourself and then calling
`CrossEntropyLoss` is a common and quiet bug.

## Questions I should be able to answer

<details>
<summary>Why does depth without a nonlinearity buy nothing?</summary>

The composition of affine maps is affine: $W_2(W_1x + b_1) + b_2$ is
$(W_2W_1)x + (W_2b_1 + b_2)$. By induction $L$ layers reduce to one matrix and
one bias vector, so the function class is unchanged no matter the depth.

</details>

<details>
<summary>Give the number that kills sigmoid in deep networks.</summary>

$0.25$ — the maximum of $\sigma'$. Backprop multiplies one derivative per
layer, so ten sigmoid layers attenuate the gradient by at most $0.25^{10}$,
about $10^{-6}$, and typically much more because most units sit away from
$z = 0$.

</details>

<details>
<summary>Why is ReLU's derivative being exactly 1 more important than it being cheap?</summary>

Cheapness is a constant factor on runtime. A derivative of exactly 1 means the
gradient's magnitude is unchanged per layer, so error signals reach early
layers at usable size no matter the depth. The first is an efficiency gain, the
second decides whether training works at all.

</details>

<details>
<summary>What is the difference between a saturated unit and a dead unit?</summary>

Saturation is input-dependent and temporary: a tanh unit at $z = 5$ has a tiny
gradient for *that* example, but another example may put it back near zero.
A dead ReLU unit is negative for every example, so its gradient is zero for
every example and the weights feeding it never change. Nothing in training can
revive it.

</details>

<details>
<summary>Why does the choice of activation change the initialisation?</summary>

Because initialisation is set so the per-layer variance gain is 1, and the
activation is part of that gain. A near-identity activation like tanh near zero
passes variance through, giving $\sigma_w^2 = 1/n_{\text{in}}$ (Xavier, after
averaging with the backward condition). ReLU discards half the variance, so the
required weight variance doubles to $2/n_{\text{in}}$ (He). Same derivation,
one different factor. See [weight initialisation](../initialisation/).

</details>

## Related

- [Weight initialisation](../initialisation/) — the variance argument that
  decides which initialiser each activation needs.
