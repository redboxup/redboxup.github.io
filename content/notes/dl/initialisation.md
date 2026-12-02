---
title: "Weight initialisation"
blurb: "Xavier, He"
kind: concept
math: true
confidence: ok
---

## In one line

A deep network multiplies signals by a weight matrix once per layer, so the
variance of the activations gets multiplied by a per-layer factor once per
layer. Anything other than a factor of exactly 1 becomes exponential in depth.
Xavier and He initialisation are two different ways of forcing that factor to 1
— they differ only in which activation function they assume.

## Why this is not a detail

With a shallow network you can start from almost anything and gradient descent
will sort it out. The reason initialisation became a named topic is that the
failure is *exponential in depth*, so it goes from invisible to fatal over a
fairly small range of layer counts.

Two ways the same problem shows up:

- **Exploding.** Activations grow layer by layer, logits come out enormous,
  the loss is inf or nan on the first step.
- **Vanishing.** Activations shrink layer by layer. By the last layer every
  example produces nearly the same output, gradients are ~0, and the network
  sits there for thousands of steps learning nothing. This one is worse
  because it looks like a bad learning rate or a bad architecture rather than
  a bad constant.

## Setup

One layer, no activation yet, no bias:

$$
z_i = \sum_{j=1}^{n_{\text{in}}} w_{ij} x_j
$$

Assumptions, all of which are only true at initialisation — that is the whole
point of the argument, and also its limitation:

- the $w_{ij}$ are drawn i.i.d., zero mean, variance $\sigma_w^2$
- the inputs $x_j$ are i.i.d., zero mean, variance $\sigma_x^2$
- weights and inputs are independent of each other

Then the variance of one output unit is a sum of $n_{\text{in}}$ independent
zero-mean terms, so the variances add:

$$
\operatorname{Var}(z_i) = \sum_{j} \operatorname{Var}(w_{ij} x_j) =
n_{\text{in}}\, \sigma_w^2\, \sigma_x^2
$$

<details>
<summary>Show why $\operatorname{Var}(wx) = \sigma_w^2 \sigma_x^2$</summary>

For independent zero-mean $w$ and $x$:

$$
\operatorname{Var}(wx) = \mathbb{E}[w^2x^2] - (\mathbb{E}[wx])^2
= \mathbb{E}[w^2]\,\mathbb{E}[x^2] - (\mathbb{E}[w]\,\mathbb{E}[x])^2
$$

The second term is zero because both means are zero, and
$\mathbb{E}[w^2] = \sigma_w^2$, $\mathbb{E}[x^2] = \sigma_x^2$ for the same
reason. So the product term has variance $\sigma_w^2 \sigma_x^2$, and
$n_{\text{in}}$ independent copies of it sum to
$n_{\text{in}} \sigma_w^2 \sigma_x^2$.

</details>

## The exponential

Define the **gain** of a layer as the factor its variance multiplies by:

$$
g = n_{\text{in}}\, \sigma_w^2
$$

Stack $L$ layers with the same width $n$ and the same initialisation, and
assume for the moment an activation that passes the signal through roughly
unchanged (identity, or $\tanh$ near zero, where $\tanh(z) \approx z$). Each
layer applies the same factor, so the factors multiply:

$$
\operatorname{Var}(z^{(L)}) = g^L \cdot \operatorname{Var}(x)
$$

That is the whole motivation in one line. $g$ is a constant you chose, $L$ is
the depth, and the relationship is a power. Put numbers on it for a 50-layer
network:

| gain $g$ | variance after 50 layers      | what you see          |
| -------- | ----------------------------- | --------------------- |
| $1.2$    | $\times\, 9100$               | nan                   |
| $1.05$   | $\times\, 11.5$               | survivable, drifting  |
| $1.0$    | $\times\, 1$                  | what we want          |
| $0.95$   | $\times\, 0.08$               | slow, weak gradients  |
| $0.8$    | $\times\, 1.4 \times 10^{-5}$ | dead                  |

Being 20% off per layer is a factor of $10^4$ by the end. There is no learning
rate that fixes that.

The naive default makes exactly this mistake. Drawing weights from
$\mathcal{N}(0, 1)$ gives $g = n_{\text{in}}$, so a layer of width 256
multiplies the variance by 256 every layer. $\mathcal{N}(0, 0.01)$ — the other
thing people reach for — gives $g = n_{\text{in}} \times 10^{-4}$, which for
width 256 is $0.0256$, i.e. collapse instead of explosion.

Setting $g = 1$ gives $\sigma_w^2 = 1/n_{\text{in}}$. That is the answer for a
linear network, and both Xavier and He are corrections to it.

## The backward pass wants something different

The same argument run on gradients gives the mirror-image condition. For the
backward pass the sum is over the *outputs* of the layer, because that is how
many paths a gradient flows back through:

$$
\operatorname{Var}\!\left(\frac{\partial \mathcal{L}}{\partial z^{(l-1)}}\right)
\approx n_{\text{out}}\, \sigma_w^2 \cdot
\operatorname{Var}\!\left(\frac{\partial \mathcal{L}}{\partial z^{(l)}}\right)
$$

So forward stability wants $\sigma_w^2 = 1/n_{\text{in}}$ and backward
stability wants $\sigma_w^2 = 1/n_{\text{out}}$. Unless the layer is square you
cannot have both.

## Xavier (Glorot) initialisation

Glorot and Bengio's answer is to not choose — split the difference by taking
the average of the two denominators:

$$
\sigma_w^2 = \frac{2}{n_{\text{in}} + n_{\text{out}}}
$$

In uniform form, since a uniform distribution on $[-a, a]$ has variance
$a^2/3$:

$$
w \sim \mathcal{U}\!\left[-\sqrt{\frac{6}{n_{\text{in}} + n_{\text{out}}}},\
\sqrt{\frac{6}{n_{\text{in}} + n_{\text{out}}}}\right]
$$

**The activation it assumes.** The derivation above let the signal pass
through the activation unchanged, which is true for $\tanh$ only in the small
region around zero where $\tanh(z) \approx z$. So Xavier is the right answer
for activations that are (i) symmetric about zero and (ii) approximately the
identity near zero: $\tanh$, and to a lesser extent softsign. The $g = 1$
condition is what keeps activations inside that near-linear region, which is
also what keeps $\tanh$'s derivative near 1 and the gradient alive. Explode
and you saturate $\tanh$ and the derivative goes to 0; collapse and everything
is in the linear region and the network is effectively one linear map.

Sigmoid fails condition (i) — it is centred at $0.5$, not 0 — so Xavier
doesn't properly hold for it, and a sigmoid hidden layer has a mean-shift
problem that no choice of $\sigma_w^2$ fixes. That is a separate reason not to
use sigmoid in hidden layers.

## He (Kaiming) initialisation

ReLU breaks the derivation in a specific, quantifiable way: it sets half the
pre-activations to zero. For $z$ symmetric about zero,

$$
\mathbb{E}[\max(0, z)^2] = \tfrac{1}{2}\,\mathbb{E}[z^2]
= \tfrac{1}{2}\operatorname{Var}(z)
$$

— half the mass of the distribution is discarded, and the surviving half
contributes its usual squared magnitude. So a ReLU layer's gain is

$$
g = \tfrac{1}{2}\, n_{\text{in}}\, \sigma_w^2
$$

and $g = 1$ now requires

$$
\sigma_w^2 = \frac{2}{n_{\text{in}}},
\qquad
\sigma_w = \sqrt{\frac{2}{n_{\text{in}}}}
$$

That is He initialisation, and the factor of 2 is exactly the "ReLU throws away
half the signal" factor. Use Xavier with ReLU instead and your gain is about
$\tfrac{1}{2}$ per layer, i.e. the activations halve in variance every layer —
$2^{-30}$ after 30 layers. This is the actual mechanism behind "deep ReLU nets
wouldn't train before 2015".

He's paper also notes that unlike Xavier it does not average the forward and
backward conditions: it picks one ($n_{\text{in}}$, "fan-in", for the forward
pass) and argues the other is fine, because the mismatch is a factor of
$n_{\text{in}}/n_{\text{out}}$ *once*, not compounded per layer. PyTorch
exposes this as the `mode` argument: `fan_in` or `fan_out`.

For leaky ReLU with negative slope $a$ the discarded half is not fully
discarded, and the same calculation gives

$$
\sigma_w^2 = \frac{2}{(1 + a^2)\, n_{\text{in}}}
$$

which reduces to He at $a = 0$ and to the linear $1/n_{\text{in}}$ at $a = 1$.

## Which one, in practice

| Activation            | Initialisation | $\sigma_w^2$                          |
| --------------------- | -------------- | ------------------------------------- |
| $\tanh$, softsign     | Xavier         | $2/(n_{\text{in}} + n_{\text{out}})$  |
| ReLU                  | He             | $2/n_{\text{in}}$                     |
| Leaky ReLU, slope $a$ | He             | $2/((1+a^2)\,n_{\text{in}})$          |
| SELU                  | LeCun          | $1/n_{\text{in}}$                     |
| Linear, final layer   | Xavier/LeCun   | $1/n_{\text{in}}$                     |

Biases start at zero. They have no fan-in to compensate for, and a nonzero
bias is just a mean shift you'd rather not start with.

In PyTorch the defaults are *not* these — `nn.Linear` uses a uniform
$\pm 1/\sqrt{n_{\text{in}}}$, which is LeCun-like and a bit small for ReLU
stacks. If depth matters, initialise explicitly:

```python
for m in model.modules():
    if isinstance(m, (nn.Linear, nn.Conv2d)):
        nn.init.kaiming_normal_(m.weight, mode="fan_in", nonlinearity="relu")
        if m.bias is not None:
            nn.init.zeros_(m.bias)
```

## What this is not

**It's a statement about step zero only.** Every assumption — independence,
zero mean, the specific variance — is destroyed the moment training updates
the weights. The claim is only that the first forward and backward pass are
well-scaled, which is enough to get gradient descent started. It is not a
guarantee that layer variances stay matched at step 10,000.

**Normalisation layers overlap with it.** BatchNorm and LayerNorm rescale
activations to fixed variance at every forward pass, which is a much stronger
version of what good initialisation buys you once. That is why modern networks
are far less sensitive to the choice than a plain 50-layer MLP is — but
initialisation still matters for the first step, for the layers before the
first norm, and for anything without normalisation.

**Residual networks need an extra correction.** A residual branch *adds* to
the stream rather than replacing it, so variance grows additively with depth
even at perfect per-layer gain. The usual fix is to scale residual branches
down by $1/\sqrt{L}$ or zero-initialise the last layer in each block — both
standard in transformer implementations.

## Questions I should be able to answer

<details>
<summary>Where exactly does the factor of 2 in He initialisation come from?</summary>

From ReLU zeroing half the distribution. If $z$ is symmetric about zero, then
$\mathbb{E}[\max(0,z)^2]$ integrates $z^2$ over only the positive half, giving
$\tfrac{1}{2}\mathbb{E}[z^2]$. The layer gain picks up that $\tfrac{1}{2}$, so
$\sigma_w^2$ has to double to cancel it. Nothing about it is empirical.

</details>

<details>
<summary>Why does Xavier use the average of fan-in and fan-out?</summary>

Because the forward pass and the backward pass impose different conditions —
$\sigma_w^2 = 1/n_{\text{in}}$ keeps activation variance constant,
$\sigma_w^2 = 1/n_{\text{out}}$ keeps gradient variance constant — and a
non-square layer can't satisfy both. $2/(n_{\text{in}} + n_{\text{out}})$ is
the compromise: exactly right when $n_{\text{in}} = n_{\text{out}}$, and
moderately wrong in both directions otherwise.

</details>

<details>
<summary>What actually fails if I use $\mathcal{N}(0,1)$ for a 50-layer width-256 network?</summary>

Gain per layer is $n_{\text{in}}\sigma_w^2 = 256$. Activation variance is
multiplied by $256$ fifty times, so roughly $10^{120}$ — well past float32's
$10^{38}$ limit. The forward pass produces inf, the loss is nan, and nothing
recovers because nan propagates through every subsequent gradient.

</details>

<details>
<summary>If BatchNorm fixes the scale anyway, why bother?</summary>

Because it fixes it *after* the fact. The layers before the first norm are
unprotected, the first forward pass still has to produce finite numbers, and
BatchNorm's own correction is estimated from a minibatch — which is noisy if
the incoming scale is wildly wrong. Also plenty of architectures have no
normalisation at all. Treat normalisation as insurance, not a substitute.

</details>

<details>
<summary>Why can't all the weights just start at zero?</summary>

Every unit in a layer would compute the same thing, receive the same gradient,
and update identically — they stay identical forever, so a width-256 layer has
the effective capacity of one unit. Randomness is doing a second job here
beyond scale: breaking symmetry between units. That is also why the scale can
be small but never zero.

</details>
